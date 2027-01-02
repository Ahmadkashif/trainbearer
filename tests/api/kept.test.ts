import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { beforeEach, expect, test } from "vitest";
import type { Item } from "@/engine";
import { samplePlan } from "@/product/sample";
import type { Contact, SupplierView, Wedding } from "@/product/shapes";
import { db, migrate } from "@/server/db";
import { Browser, join, type Person, signUp } from "./helpers";

let owner: Person, member: Person, w: Wedding;
const get = async (p: Person, id = w.id) => (await p.ok<{ wedding: Wedding }>("GET", `/api/weddings/${id}`)).wedding;
const make = async (name = "Kim and Lee") => get(owner, (await owner.ok("POST", "/api/weddings", { name, date: "2030-06-01", ...samplePlan() })).id);
const save = async (more: object, p = member) => { const now = await get(p); return (await p.ok<{ wedding: Wedding }>("POST", `/api/weddings/${w.id}/save`, { id: randomUUID(), base: now.version, label: "Test", items: null, ...more })).wedding; };
const film = (x: Wedding) => x.suppliers.find((s) => s.role === "Videographer")!;
const url = (s: Contact) => `/api/shared/${s.link.split("/s/")[1]}`;
const answer = async (kind: "ok" | "cant", note = "") => { const b = new Browser(), at = url(film(w)), v = await b.ok<{ view?: SupplierView } & SupplierView>("GET", at); await b.ok("POST", at, { kind, note, toldAt: (v.view ?? v).toldAt }); };
const later = (items: Item[], by: number) => items.map((i) => (i.title === "Ceremony" ? { ...i, start: i.start + by } : i));
const there = (table: "wedding" | "supplier", id: string) => db().prepare(`select 1 from ${table} where id = ?`).get(id) !== undefined;
async function refused(at: string, words: string) {
  const res = await member.call("DELETE", at);
  expect(res.status).toBe(403);
  expect(await res.json()).toMatchObject({ error: expect.stringContaining(words), code: "owner_only" });
}
beforeEach(async () => { owner = await signUp("Studio"); member = await join(owner); w = await make(); });

test("before times are sent, a member deletes a vendor and a wedding", async () => {
  const seen = await get(member);
  expect([seen.keep, film(seen).keep, film(seen).kept, film(seen).earlier]).toEqual([null, null, false, []]);
  await member.ok("DELETE", `/api/suppliers/${film(w).id}`);
  await member.ok("DELETE", `/api/weddings/${w.id}`);
  expect([there("supplier", film(w).id), there("wedding", w.id)]).toEqual([false, false]);
});

test("once times are sent, only an owner deletes that vendor and the wedding", async () => {
  const sent = await save({ tell: [film(w).id] }), name = owner.email.split("@")[0], other = sent.suppliers.find((s) => s.role !== "Videographer")!;
  expect(film(sent).keep).toBe(`Times were sent to ${film(w).name}, so their record is kept. Only an owner can delete it. Ask ${name}.`);
  expect(sent.keep).toBe(`Times were sent to vendors of this wedding, so it is kept. Only an owner can delete it. Ask ${name}.`);
  await refused(`/api/suppliers/${film(w).id}`, film(sent).keep!);
  await refused(`/api/weddings/${w.id}`, sent.keep!);
  expect([there("supplier", film(w).id), there("wedding", w.id)]).toEqual([true, true]);
  // A supplier who was sent nothing can still go.
  expect(other.keep).toBeNull();
  await member.ok("DELETE", `/api/suppliers/${other.id}`);
  const mine = await get(owner);
  expect([mine.keep, film(mine).keep, film(mine).kept]).toEqual([null, null, true]);
  await owner.ok("DELETE", `/api/suppliers/${film(w).id}`);
  // The wedding stays kept when that supplier is gone.
  await refused(`/api/weddings/${w.id}`, "so it is kept");
  await owner.ok("DELETE", `/api/weddings/${w.id}`);
  expect([there("wedding", w.id), db().prepare("select count(*) n from earlier").get()]).toEqual([false, { n: 0 }]);
});

test("times texted from the planner's phone, and an answer, count too", async () => {
  const s = film(w), times = w.items.filter((i) => i.suppliers.includes(s.id));
  expect(film(await save({ texted: { [s.id]: times } })).keep).toContain("so their record is kept");
  w = await make("Ana and Bo");
  await new Browser().ok("POST", url(film(w)), { kind: "ok", toldAt: null });
  await refused(`/api/suppliers/${film(w).id}`, "so their record is kept");
  await refused(`/api/weddings/${w.id}`, "so it is kept");
});

test("new times and a second answer keep the earlier ones", async () => {
  await save({ tell: [film(w).id] });
  await answer("cant", "We leave at 5:15");
  await answer("cant", "We leave at 5:15");
  await answer("ok");
  const first = film(await get(member));
  expect(first.earlier).toMatchObject([{ answer: "cant", answerNote: "We leave at 5:15", by: member.email.split("@")[0], toldAt: first.toldAt, times: first.told }]);
  // A reminder sends nothing new, so nothing becomes earlier.
  expect(film(await save({ tell: [film(w).id], remind: true })).earlier).toHaveLength(1);
  const now = film(await save({ items: later(w.items, 5), tell: [film(w).id] }, owner));
  expect([now.answer, now.earlier.map((e) => [e.answer, e.answerNote])]).toEqual([null, [["ok", ""], ["cant", "We leave at 5:15"]]]);
  expect([now.earlier[0].times, now.earlier[0].answerAt]).toEqual([first.told, first.answerAt]);
  expect(film(await save({ items: later(w.items, 10), tell: [film(w).id] })).earlier[0]).toMatchObject({ answer: null, answerAt: null, times: now.told });
  // The supplier's own page shows only the last times.
  expect(JSON.stringify(await new Browser().ok("GET", url(film(w))))).not.toContain("5:15");
});

test("the marks and the earlier answers can't be changed", async () => {
  await save({ tell: [film(w).id] });
  await answer("cant", "No");
  await answer("ok");
  for (const sql of ["update supplier set kept_at = null where id = @s", "update wedding set kept_at = null where id = @w"]) expect(() => db().prepare(sql).run({ s: film(w).id, w: w.id })).toThrow("never changed");
  expect(() => db().prepare("update earlier set answer = 'ok'").run()).toThrow("never changed");
});

test("a copied wedding starts without the mark", async () => {
  await save({ tell: [film(w).id] });
  const { id } = await member.ok("POST", `/api/weddings/${w.id}/copy`, { name: "Next", date: "2031-06-01" });
  await member.ok("DELETE", `/api/weddings/${id}`);
});

test("weddings from before this version get the mark", async () => {
  const old = w, quiet = await make("Never sent");
  await save({ tell: [film(w).id] });
  const dir = mkdtempSync(path(tmpdir(), "kept-")), file = path(dir, "a.db");
  try {
    db().prepare("vacuum into ?").run(file);
    const d = new Database(file);
    d.exec(["supplier_kept_new", "supplier_kept", "wedding_kept", "supplier_stays_kept", "wedding_stays_kept", "supplier_earlier", "earlier_stays"].map((t) => `drop trigger ${t};`).join(""));
    d.exec("drop table earlier; alter table supplier drop column kept_at; alter table wedding drop column kept_at");
    d.prepare("delete from migrations where name = '0101_kept.sql'").run();
    migrate(d);
    const mark = (t: string, id: string) => (d.prepare(`select kept_at from ${t} where id = ?`).get(id) as { kept_at: string | null }).kept_at;
    expect([mark("supplier", film(old).id), mark("wedding", old.id), mark("wedding", quiet.id)]).toEqual([film(await get(owner, old.id)).toldAt, film(await get(owner, old.id)).toldAt, null]);
    d.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
