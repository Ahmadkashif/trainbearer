import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { active, notes, order, PlanError, show, type Item } from "../engine/index.ts";
import { samePlan } from "../sync/merge.ts";
import { db } from "../server/db.ts";
import { sendMail } from "../server/email.ts";
import { Oops } from "../server/errors.ts";
import { limit } from "../server/limit.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Visit } from "../server/share.ts";
import { zoneOf } from "../server/zone.ts";
import { addDays, momentIn, momentNow } from "./clock.ts";
import { assertFree, keptFrom } from "./kept.ts";
import { firstLink, linkOf, moveEnd, newLink, switchOff } from "./links.ts";
import type { Contact, Facts, NewWedding, SaveShape, SupplierShape, SupplierView, Wedding } from "./shapes.ts";
import { sendText, textsOn } from "./text.ts";

type Row = { id: string; workspace_id: string; name: string; date: string; venue: string; facts: string; clock: "12" | "24"; version: number; items: string; changed_by: string; kept_at: string | null };
export type SupplierRow = {
  id: string; workspace_id: string; wedding_id: string; name: string; role: string; phone: string; email: string; booked_until: number | null;
  told: string; told_before: string; told_at: string | null; opened_at: string | null;
  answer: "ok" | "cant" | null; answer_note: string; answer_at: string | null; kept_at: string | null;
};
type EarlierRow = Pick<SupplierRow, "told_at" | "answer" | "answer_note" | "answer_at"> & { supplier_id: string; times: string; told_by: string };
type MessageRow = { id: string; supplier_id: string; channel: NonNullable<Contact["message"]>["channel"]; status: NonNullable<Contact["message"]>["status"]; text: string; created_at: string };
/** The parts of a kit workspace that this file needs. */
export type Who = { id: string; role?: string; userId: string | null; name: string; userName: string; sample: boolean; data: Scoped; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };

const now = (ws: { id: string }) => momentNow(ws).toISOString();
/** "2027-01-03" for "2027-01-04". */
export const dayBefore = (day: string) => addDays(day, -1);
const mine = (items: Item[], s: string) => items.filter((i) => i.suppliers.includes(s));

function assertPlan(items: Item[]) {
  if (new Set(items.map((i) => i.id)).size !== items.length) throw new Oops(400, "Two parts of the day have the same id.");
  if (items.some((i) => i.shortest > i.length)) throw new Oops(400, "The shortest time can't be more than the planned time.");
  try { order(items); } catch (e) { throw e instanceof PlanError ? new Oops(400, `${e.message}.`) : e; }
}
/** Drops names of suppliers and links to items that are not in this wedding. */
function tidy(items: Item[], suppliers: Set<string>): Item[] {
  const ids = new Set(items.map((i) => i.id));
  return items.map((i) => ({ ...i, suppliers: i.suppliers.filter((s) => suppliers.has(s)), links: i.links.filter((l) => ids.has(l.id)) }));
}

export function addSupplier(ws: Who, wedding: { id: string; date: string }, s: z.output<typeof SupplierShape>): SupplierRow {
  const row = ws.data.insert<SupplierRow>("supplier", { wedding_id: wedding.id, name: s.name, role: s.role, phone: s.phone, email: s.email, booked_until: s.bookedUntil ?? null});
  firstLink(ws, row.id, wedding.date);
  return row;
}

export function createWedding(ws: Who, given: z.output<typeof NewWedding>): string {
  assertPlan(given.items);
  return db().transaction(() => {
    const id = randomUUID();
    ws.data.insert("wedding", { id, name: given.name, date: given.date, venue: given.venue, facts: given.facts, clock: given.clock, items: [], changed_by: ws.userName });
    const ids = new Map(given.suppliers.map((s) => [s.id, addSupplier(ws, { id, date: given.date }, s).id]));
    const items = tidy(given.items.map((i) => ({ ...i, suppliers: i.suppliers.flatMap((s) => ids.get(s) ?? []) })), new Set(ids.values()));
    ws.data.update("wedding", id, { items });
    ws.data.insert("revision", { wedding_id: id, version: 1, label: "First plan", user_name: ws.userName, items, created_at: now(ws) });
    return id;
  })();
}

const suppliersOf = (data: Scoped, id: string) => data.list<SupplierRow>("supplier", { where: { wedding_id: id }, added: true });

export function readWedding(ws: Who, id: string): Wedding {
  const w = ws.data.get<Row>("wedding", id, "That wedding");
  const last = new Map<string, MessageRow>();
  for (const m of db().prepare("select * from message where workspace_id = ? and wedding_id = ? order by rowid").all(w.workspace_id, id) as MessageRow[]) last.set(m.supplier_id, m);
  const two = db().prepare("select label, items from revision where workspace_id = ? and wedding_id = ? and items is not null order by version desc limit 2").all(w.workspace_id, id) as { label: string; items: string }[];
  const before = db().prepare("select * from earlier where workspace_id = ? and wedding_id = ? order by rowid desc").all(w.workspace_id, id) as EarlierRow[];
  return {
    id, name: w.name, date: w.date, venue: w.venue, facts: w.facts, clock: w.clock, version: w.version, by: w.changed_by,
    items: JSON.parse(w.items),
    previous: two[1] ? { label: two[0].label, items: JSON.parse(two[1].items) } : null,
    sample: ws.sample,
    zone: zoneOf(ws).zone,
    texts: textsOn() && !ws.sample,
    keep: keptFrom(ws, w),
    suppliers: suppliersOf(ws.data, id).map((s) => {
      const link = linkOf(ws, s.id);
      const m = last.get(s.id);
      return {
        id: s.id, name: s.name, role: s.role, phone: s.phone, email: s.email, bookedUntil: s.booked_until ?? undefined,
        told: JSON.parse(s.told), toldAt: s.told_at, openedAt: s.opened_at, answer: s.answer, answerNote: s.answer_note, answerAt: s.answer_at,
        link: link ?? "", linkOff: !link,
        kept: !!s.kept_at, keep: keptFrom(ws, s, s.name),
        earlier: before.filter((e) => e.supplier_id === s.id).map((e) => ({ times: JSON.parse(e.times), toldAt: e.told_at, by: e.told_by, answer: e.answer, answerNote: e.answer_note, answerAt: e.answer_at })),
        message: m ? { channel: m.channel, status: m.status, text: m.text, at: m.created_at } : null,
      };
    }),
  };
}

export type WeddingLine = { id: string; name: string; date: string; venue: string; parts: number; suppliers: number; ok: number; cant: number };
export const listWeddings = (workspaceId: string) =>
  db().prepare(`select w.id, w.name, w.date, w.venue, json_array_length(w.items) as parts,
      (select count(*) from supplier s where s.wedding_id = w.id) as suppliers,
      (select count(*) from supplier s where s.wedding_id = w.id and s.answer = 'ok') as ok,
      (select count(*) from supplier s where s.wedding_id = w.id and s.answer = 'cant') as cant
    from wedding w where w.workspace_id = ? order by w.date, w.name`).all(workspaceId) as WeddingLine[];

type Save = z.output<typeof SaveShape>;

/** Saves one change and sends its messages. The same change sent twice is done once. */
export async function saveChange(ws: Who, id: string, op: Save): Promise<{ ok: boolean; wedding: Wedding }> {
  const out: { message: string; send: () => Promise<string> }[] = [];
  const ok = db().transaction(() => {
    const w = ws.data.get<Row>("wedding", id, "That wedding");
    if (ws.data.find("revision", op.id)) return true;
    const suppliers = suppliersOf(ws.data, id);
    const old = JSON.parse(w.items) as Item[];
    let items = op.items ? tidy(op.items, new Set(suppliers.map((s) => s.id))) : old;
    const changed = !samePlan(items, old);
    if (changed) {
      if (op.base !== w.version) return false;
      assertPlan(items);
      ws.data.update("wedding", id, { items, version: w.version + 1, changed_by: ws.userName });
      ws.record("plan.changed", `${w.name}: ${op.label}`);
    } else items = old;
    ws.data.insert("revision", { id: op.id, wedding_id: id, version: changed ? w.version + 1 : w.version, label: op.label, user_name: ws.userName, items: changed ? items : null, created_at: now(ws) });

    for (const s of suppliers) {
      const texted = op.texted[s.id];
      if (texted) {
        // The same times by a second route must not wipe an answer that already came.
        if (!samePlan(mine(texted, s.id), JSON.parse(s.told))) ws.data.update("supplier", s.id, { told: mine(texted, s.id), told_before: s.told, told_at: now(ws), told_by: ws.userName, answer: null, answer_note: "", answer_at: null, opened_at: null });
        ws.data.insert("message", { wedding_id: id, supplier_id: s.id, channel: "phone", status: "opened", text: "Text opened on the planner's phone", created_at: now(ws) });
      }
    }
    for (const s of suppliers.filter((s) => op.tell.includes(s.id))) {
      const told = op.texted[s.id] ?? (JSON.parse(s.told) as Item[]);
      const link = linkOf(ws, s.id);
      const [note] = notes({ event: w.name, suppliers: [{ id: s.id, name: s.name, role: s.role }], told: () => told, items, clock: w.clock, link: link ? () => link : undefined });
      if (!note && !op.remind) continue;
      const text = note?.text ?? `${w.name}: please confirm your times${link ? `: ${link}` : "."}`;
      if (note) ws.data.update("supplier", s.id, { told: mine(items, s.id), told_before: told, told_at: now(ws), told_by: ws.userName, answer: null, answer_note: "", answer_at: null, opened_at: null });
      const add = (channel: string, status: string) => (ws.data.insert("message", { wedding_id: id, supplier_id: s.id, channel, status, text, created_at: now(ws) }) as { id: string }).id;
      if (ws.sample) { add(s.email ? "email" : "phone", "sample"); continue; }
      const day = mine(items, s.id).filter(active).sort((a, b) => a.start - b.start).map((i) => `${show(i.start, w.clock)}  ${i.title}${i.place ? `, ${i.place}` : ""}`);
      const body = `Hello ${s.name},\n\n${text}\n\nAll your times:\n${day.join("\n")}\n\nThe link always shows the last times that ${ws.name} sent you.`;
      if (textsOn() && s.phone) out.push({ message: add("text", "todo"), send: () => sendText(s.phone, text) });
      else if (!s.email) add(s.phone ? "phone" : "none", "todo");
      if (s.email) out.push({ message: add("email", "todo"), send: () => sendMail({ to: s.email, subject: `${w.name}: ${told.length ? "new times" : "your times"}`, text: body }) });
    }
    if (out.length) {
      // People must be able to trust who writes to them. This also keeps a stolen account from sending much.
      limit(`tell:${ws.id}`, 40, 60);
      for (const _ of out) limit(`messages:${ws.id}`, 600, 86400);
    }
    return true;
  }).immediate();
  await Promise.all(out.map(async (m) => { ws.data.update("message", m.message, { status: await m.send() }); }));
  return { ok, wedding: readWedding(ws, id) };
}

export function changeFacts(ws: Who, id: string, given: Partial<z.output<typeof Facts>>) {
  const old = ws.data.get<Row>("wedding", id, "That wedding");
  const w = ws.data.update<Row>("wedding", id, given, "That wedding");
  const pick = (r: Row) => ({ name: r.name, date: r.date, venue: r.venue, facts: r.facts, clock: r.clock });
  if (w.date !== old.date) for (const s of suppliersOf(ws.data, id)) moveEnd(ws, s.id, w.date);
  ws.record("wedding.changed", w.name, pick(old), pick(w));
}

export function removeWedding(ws: Who, id: string) {
  db().transaction(() => {
    const w = ws.data.get<Row>("wedding", id, "That wedding");
    assertFree(ws, w);
    ws.data.remove("wedding", id);
    ws.record("wedding.deleted", w.name);
  })();
}

export function removeSupplier(ws: Who, id: string) {
  db().transaction(() => {
    const s = ws.data.get<SupplierRow>("supplier", id, "That vendor");
    assertFree(ws, s, s.name);
    ws.data.remove("supplier", id);
    const w = ws.data.get<Row>("wedding", s.wedding_id);
    const old = JSON.parse(w.items) as Item[];
    ws.record("supplier.deleted", `${w.name}: ${s.name}`);
    if (!mine(old, id).length) return;
    const items = old.map((i) => ({ ...i, suppliers: i.suppliers.filter((x) => x !== id) }));
    ws.data.update("wedding", w.id, { items, version: w.version + 1, changed_by: ws.userName });
    ws.data.insert("revision", { wedding_id: w.id, version: w.version + 1, label: `Removed ${s.name}`, user_name: ws.userName, items, created_at: now(ws) });
  })();
}

/** A new link. The old one stops working at once. With `off`, there is no working link until a new one is made. */
export function changeLink(ws: Who, id: string, off: boolean) {
  const s = ws.data.get<SupplierRow>("supplier", id, "That vendor");
  if (off) switchOff(ws, id);
  else newLink(ws, id, ws.data.get<Row>("wedding", s.wedding_id).date);
  ws.data.update("supplier", id, { opened_at: null });
}

export function copyWedding(ws: Who, id: string, name: string, date: string): string {
  const w = readWedding(ws, id);
  const made = createWedding(ws, {
    name, date, venue: w.venue, facts: w.facts, clock: w.clock,
    suppliers: w.suppliers.map((s) => ({ id: s.id, name: s.name, role: s.role, phone: s.phone, email: s.email, bookedUntil: s.bookedUntil })),
    // Start from the plan as it was before the day changed it.
    items: (JSON.parse((db().prepare("select items from revision where workspace_id = ? and wedding_id = ? and items is not null and created_at < ? order by version desc limit 1").get(ws.id, id, momentIn(w.zone, w.date, 0).toISOString()) as { items: string } | undefined)?.items ?? JSON.stringify(w.items)) as Item[]).map(({ state: _, ...i }) => i),
  });
  ws.record("wedding.copied", `${w.name} to ${name}`);
  return made;
}

// The supplier's side. There is no account here: the link is the only key. The kit checks it and gives the one record.

export type SupplierVisit = Visit<SupplierRow>;

export function supplierView({ row: s, workspaceId, workspaceName }: SupplierVisit): SupplierView {
  const w = db().prepare("select w.*, k.sample from wedding w join workspace k on k.id = w.workspace_id where w.id = ? and w.workspace_id = ?").get(s.wedding_id, workspaceId) as Row & { sample: number };
  return {
    wedding: { name: w.name, date: w.date, venue: w.venue, facts: w.facts, clock: w.clock, planner: workspaceName },
    name: s.name, items: JSON.parse(s.told), before: JSON.parse(s.told_before), toldAt: s.told_at, answer: s.answer, answerNote: s.answer_note, sample: !!w.sample,
  };
}

/** `toldAt` says which times the supplier was looking at. An answer to older times does not count for newer ones. */
export function supplierAnswers(visit: SupplierVisit, a: { kind: "opened" | "ok" | "cant"; toldAt: string | null; note: string }): SupplierView {
  const s = visit.row;
  if (a.toldAt !== s.told_at) throw new Oops(409, "The times changed while you were reading. Please look at the new ones.", "newer");
  const opened_at = s.opened_at ?? now({ id: visit.workspaceId });
  if (a.kind === "opened") return supplierView({ ...visit, row: visit.update({ opened_at }) });
  const row = visit.update({ answer: a.kind, answer_note: a.note, answer_at: now({ id: visit.workspaceId }), opened_at });
  const { name } = db().prepare("select name from wedding where id = ? and workspace_id = ?").get(s.wedding_id, visit.workspaceId) as { name: string };
  visit.record(s.name, a.kind === "ok" ? "times.confirmed" : "times.refused", name, null, a.note || null);
  return supplierView({ ...visit, row });
}
