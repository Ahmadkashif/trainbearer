import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { beforeEach, expect, test } from "vitest";
import { parseTimeline, replan, suggest, type Item } from "@/engine";
import { momentNow } from "@/product/clock";
import type { Contact, SupplierView, Wedding } from "@/product/shapes";
import { SAMPLE_TIMELINE, samplePlan } from "@/product/sample";
import { db } from "@/server/db";
import { Browser, join, lastMail, type Person, signUp } from "./helpers";

const date = "2030-06-01";
async function make(p: Person): Promise<Wedding> {
  const { id } = await p.ok("POST", "/api/weddings", { name: "Kim and Lee", date, venue: "Quillmere Barn", facts: "Park behind the barn", ...samplePlan() });
  return get(p, id);
}
const get = async (p: Person, id: string) => (await p.ok<{ wedding: Wedding }>("GET", `/api/weddings/${id}`)).wedding;
const save = (p: Person, w: Wedding, more: object) => p.ok<{ ok: boolean; wedding: Wedding }>("POST", `/api/weddings/${w.id}/save`, { id: randomUUID(), base: w.version, label: "Test", items: null, ...more });
const role = (w: Wedding, r: string) => w.suppliers.find((s) => s.role === r)!;
const late = (items: Item[], title: string, by: number) => replan({ items, suppliers: [] }, [{ kind: "late", item: items.find((i) => i.title === title)!.id, by }])[0].items;
const open = (s: Contact) => `/api/shared/${s.link.split("/s/")[1]}`;
const mails = () => (db().prepare("select count(*) n from outbox").get() as { n: number }).n;
const workspaceOf = (wedding: string) => (db().prepare("select workspace_id from wedding where id = ?").get(wedding) as { workspace_id: string }).workspace_id;

let p: Person;
beforeEach(async () => { p = await signUp("Planner"); });

test("a wedding comes back as it was saved, with its vendors linked", async () => {
  const w = await make(p);
  expect([w.items.length, w.suppliers.length, w.version, w.previous]).toEqual([20, 8, 1, null]);
  const ceremony = w.items.find((i) => i.title === "Ceremony")!;
  expect(ceremony.suppliers.map((s) => w.suppliers.find((x) => x.id === s)!.role).sort()).toEqual(["Photographer", "Venue", "Videographer"]);
  expect((await p.ok("GET", "/api/weddings")).weddings).toHaveLength(1);
});

test("tells only the vendors whose times changed, and each of them once", async () => {
  let w = await make(p);
  ({ wedding: w } = await save(p, w, { tell: w.suppliers.map((s) => s.id) }));
  expect(w.suppliers.every((s) => s.toldAt && s.message?.status === "saved")).toBe(true);
  const n = mails();
  const op = { id: randomUUID(), base: w.version, label: "Ceremony 25 minutes late", items: late(w.items, "Ceremony", 25), tell: w.suppliers.map((s) => s.id) };
  const a = await p.ok("POST", `/api/weddings/${w.id}/save`, op);
  const b = await p.ok("POST", `/api/weddings/${w.id}/save`, op);
  expect([a.ok, b.ok, a.wedding.version, b.wedding.version]).toEqual([true, true, 2, 2]);
  const told = a.wedding.suppliers.filter((s: Contact, i: number) => s.toldAt !== w.suppliers[i].toldAt).map((s: Contact) => s.role).sort();
  expect(told).toEqual(["Caterer", "MC", "Photographer", "Venue", "Videographer"]);
  expect(mails() - n).toBe(5);
  const mail = lastMail("films@example.com")!;
  expect(mail.subject).toBe("Kim and Lee: new times");
  expect(mail.body).toMatch(/Ceremony now 4:25 PM \(was 4:00 PM\)/);
  expect(mail.body).toContain(role(w, "Videographer").link);
  expect(mail.body).not.toMatch(/Dinner|Speeches/);
});

test("a change made on an old plan is refused and changes nothing", async () => {
  const w = await make(p);
  await save(p, w, { items: late(w.items, "Dinner", 10) });
  const n = mails();
  const again = await save(p, w, { items: late(w.items, "Dinner", 30), tell: w.suppliers.map((s) => s.id) });
  expect([again.ok, again.wedding.version]).toEqual([false, 2]);
  expect(again.wedding.items.find((i) => i.title === "Dinner")!.start).toBe(1075);
  expect(mails()).toBe(n);
  expect(again.wedding.previous!.items.find((i) => i.title === "Dinner")!.start).toBe(1065);
});

test("bad plans are refused in plain words", async () => {
  const w = await make(p);
  const loop = w.items.map((i, k) => (k < 2 ? { ...i, links: [{ id: w.items[1 - k].id, kind: "after" }] } : i));
  for (const [items, words] of [[loop, /circle/], [[{ ...w.items[0], shortest: 999 }], /shortest/], [[{ ...w.items[0], start: -5 }], /start/], [[w.items[0], w.items[0]], /same id/]] as const) {
    const res = await p.post(`/api/weddings/${w.id}/save`, { id: randomUUID(), base: 1, label: "x", items });
    expect([res.status, (await res.json()).error]).toEqual([400, expect.stringMatching(words)]);
  }
  expect((await get(p, w.id)).version).toBe(1);
});

test("a vendor opens the link with no account, sees only their own times, and answers", async () => {
  let w = await make(p);
  ({ wedding: w } = await save(p, w, { tell: [role(w, "MC").id] }));
  const mc = role(w, "MC");
  const guest = new Browser();
  const view = await guest.ok<SupplierView>("GET", open(mc));
  expect(view.items.map((i) => i.title)).toEqual(expect.arrayContaining(["Speeches", "Reception party", "Venue closes"]));
  expect(JSON.stringify(view)).not.toMatch(/Dinner|Hair|555-01|@example\.com/);
  expect(view.wedding.facts).toBe("Park behind the barn");
  await guest.ok("POST", open(mc), { kind: "opened", toldAt: view.toldAt });
  expect(role(await get(p, w.id), "MC").openedAt).toBeTruthy();
  await guest.ok("POST", open(mc), { kind: "cant", toldAt: view.toldAt, note: "Need until 7:30" });
  expect(role(await get(p, w.id), "MC")).toMatchObject({ answer: "cant", answerNote: "Need until 7:30" });
  expect(db().prepare("select user_name, after from audit where workspace_id = ? and action = 'times.refused'").get(p.ws)).toEqual({ user_name: "Dex Rowan (by link)", after: "Need until 7:30" });

  // New times ask for a new answer, and an answer to the old ones does not count.
  ({ wedding: w } = await save(p, w, { items: late(w.items, "Speeches", 10), tell: [mc.id] }));
  expect(role(w, "MC")).toMatchObject({ answer: null, openedAt: null });
  expect((await guest.post(open(mc), { kind: "ok", toldAt: view.toldAt })).status).toBe(409);
});

test("a vendor sees a new plan only once the planner has told them", async () => {
  let w = await make(p);
  ({ wedding: w } = await save(p, w, { tell: [role(w, "Caterer").id] }));
  await save(p, w, { items: late(w.items, "Dinner", 20) });
  const view = await new Browser().ok<SupplierView>("GET", open(role(w, "Caterer")));
  expect(view.items.find((i) => i.title === "Dinner")!.start).toBe(1065);
});

test("links: wrong, replaced, switched off and too old ones don't open", async () => {
  const w = await make(p);
  const mc = role(w, "MC");
  const guest = new Browser();
  expect((await guest.get("/api/shared/AAAAAAAAAAAAAAAAAAAAAA")).status).toBe(404);
  expect((await guest.get(`/api/shared/${mc.id}`)).status).toBe(404);
  const two = role((await p.ok("POST", `/api/suppliers/${mc.id}/link`)).wedding, "MC");
  expect(two.link).not.toBe(mc.link);
  expect([(await guest.get(open(mc))).status, (await guest.get(open(two))).status]).toEqual([404, 200]);
  const off = role((await p.ok("DELETE", `/api/suppliers/${mc.id}/link`)).wedding, "MC");
  expect([off.linkOff, off.link, (await guest.get(open(two))).status]).toEqual([true, "", 404]);
  const three = role((await p.ok("POST", `/api/suppliers/${mc.id}/link`)).wedding, "MC");
  const ends = () => (db().prepare("select expires_at from share where record_id = ?").get(mc.id) as { expires_at: string }).expires_at.slice(0, 10);
  expect(ends()).toBe("2030-07-01");
  // The end moves with the date: 30 days after the wedding.
  await p.ok("PATCH", `/api/weddings/${w.id}`, { name: "Later", date: "2030-08-01" });
  expect([ends(), (await guest.get(open(three))).status]).toEqual(["2030-08-31", 200]);
  db().prepare("update share set expires_at = '2020-01-01' where record_id = ?").run(mc.id);
  expect((await guest.get(open(three))).status).toBe(404);
  for (const t of ["supplier", "share", "audit"]) expect(JSON.stringify(db().prepare(`select * from ${t}`).all())).not.toContain(three.link.split("/s/")[1]);
});

test("someone who guesses links is slowed down", async () => {
  const guest = new Browser();
  let last = 0;
  for (let i = 0; i < 125; i++) last = (await guest.get(`/api/shared/${String(i).padStart(22, "a")}`)).status;
  expect(last).toBe(429);
});

test("texts sent from the planner's phone are remembered with their times", async () => {
  let w = await make(p);
  const mc = role(w, "MC");
  const items = late(w.items, "Speeches", 15);
  const n = mails();
  ({ wedding: w } = await save(p, w, { items, texted: { [mc.id]: items }, tell: [mc.id] }));
  expect(role(w, "MC").told.find((i) => i.title === "Speeches")!.start).toBe(1170);
  expect(role(w, "MC").message).toMatchObject({ channel: "phone", status: "opened" });
  expect(mails()).toBe(n);
});

test("a reminder goes out even when nothing changed", async () => {
  let w = await make(p);
  ({ wedding: w } = await save(p, w, { tell: [role(w, "Florist").id] }));
  await save(p, w, { tell: [role(w, "Florist").id], remind: true });
  expect(lastMail("stem@example.com")!.body).toContain("please confirm your times");
});

test("adding, changing and deleting a vendor keeps the plan sound", async () => {
  let w = await make(p);
  const made = await p.ok("POST", `/api/weddings/${w.id}/suppliers`, { name: "Bar Two", role: "Bar" });
  expect(made.wedding.suppliers).toHaveLength(9);
  expect((await p.post(`/api/weddings/${w.id}/suppliers`, { name: "X", email: "nope" })).status).toBe(400);
  await p.ok("PATCH", `/api/suppliers/${made.id}`, { name: "Bar Three", bookedUntil: 1380 });
  w = (await p.ok("DELETE", `/api/suppliers/${role(w, "MC").id}`)).wedding;
  expect(w.suppliers.map((s) => s.name)).toContain("Bar Three");
  expect([w.version, w.items.some((i) => i.suppliers.includes(role(made.wedding, "MC").id))]).toEqual([2, false]);
});

test("a copy starts clean", async () => {
  const w = await make(p);
  await save(p, w, { tell: w.suppliers.map((s) => s.id) });
  const { id } = await p.ok("POST", `/api/weddings/${w.id}/copy`, { name: "Next one", date: "2030-07-01" });
  const c = await get(p, id);
  expect([c.items.length, c.suppliers.length, c.suppliers.every((s) => !s.toldAt), c.suppliers[0].link === w.suppliers[0].link]).toEqual([20, 8, true, false]);
});

test("run sheets as PDF, spreadsheet and calendar, for all or for one vendor", async () => {
  const w = await make(p);
  const pdf = Buffer.from(await (await p.get(`/api/weddings/${w.id}/sheet`)).arrayBuffer());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  const table = await (await p.get(`/api/weddings/${w.id}/sheet?as=csv`)).text();
  expect(table).toContain("4:00 PM,4:30 PM,30,Ceremony");
  expect(parseTimeline(table).drafts).toHaveLength(20);
  const mc = await (await p.get(`/api/weddings/${w.id}/sheet?as=ics&supplier=${role(w, "MC").id}`)).text();
  expect(mc).toContain("DTSTART:20300601T191500");
  expect(mc).not.toContain("Dinner");
  expect(mc.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
  await save(p, w, { items: [{ ...w.items[0], title: "お茶" }] });
  const res = await p.get(`/api/weddings/${w.id}/sheet`);
  expect([res.status, (await res.json()).error]).toEqual([422, expect.stringContaining("Print")]);
});

test("a colleague works on the same wedding, and the history shows both names", async () => {
  const boss = await signUp("Studio");
  const w = await make(boss);
  const guest = await join(boss);
  const got = await save(guest, w, { label: "Dinner 10 minutes late", items: late(w.items, "Dinner", 10) });
  expect(got.wedding.by).toBe(guest.email.split("@")[0]);
  const { revisions } = await boss.ok("GET", `/api/weddings/${w.id}/revisions`);
  expect(revisions.map((r: { label: string }) => r.label)).toEqual(["Dinner 10 minutes late", "First plan"]);
});

test("the sample has a wedding on its own day and never sends anything", async () => {
  const s = new Browser() as Person;
  await s.ok("POST", "/api/sample");
  const { weddings } = await s.ok("GET", "/api/weddings");
  expect(weddings.map((x: { name: string; ok: number; cant: number }) => [x.name, x.ok, x.cant])).toEqual([["Nadia and Theo", 6, 0], ["Rosa and Jamie", 6, 0], ["Priya and Sam", 4, 1]]);
  const lines = db().prepare("select at, action from audit where workspace_id = (select workspace_id from wedding where id = ?) order by id").all(weddings[0].id) as { at: string; action: string }[];
  expect(lines.length).toBeGreaterThan(20);
  expect(lines.map((l) => l.at)).toEqual(lines.map((l) => l.at).sort());
  expect(lines.at(-1)!.at < momentNow({ id: workspaceOf(weddings[0].id) }).toISOString()).toBe(true);
  const past = await get(s, weddings[0].id);
  expect(past.previous!.label).toMatch(/^Ceremony starts 20 minutes late/);
  const w = await get(s, weddings[1].id);
  expect(w.sample).toBe(true);
  const n = mails();
  const done = await save(s, w, { items: late(w.items, "Ceremony", 25), tell: w.suppliers.map((x) => x.id) });
  expect(role(done.wedding, "Videographer").message!.status).toBe("sample");
  expect(mails()).toBe(n);
});

test("with the owner's keys, texts go through the texting service", async () => {
  const got: URLSearchParams[] = [];
  const server = createServer(async (req, res) => { let b = ""; for await (const c of req) b += c; got.push(new URLSearchParams(b)); res.writeHead(201).end("{}"); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  Object.assign(process.env, { TWILIO_ACCOUNT_SID: "test", TWILIO_AUTH_TOKEN: "test", TWILIO_FROM: "+15550100", TWILIO_API: `http://127.0.0.1:${(server.address() as { port: number }).port}` });
  try {
    const q = await signUp("Texts");
    const w = await make(q);
    const { wedding } = await save(q, w, { tell: [role(w, "MC").id] });
    expect(got[0].get("To")).toBe("5550104");
    expect(got[0].get("Body")).toMatch(/^Kim and Lee: your times\./);
    expect(wedding.suppliers.find((s) => s.role === "MC")!.message!.status).toMatch(/sent|saved/);
  } finally {
    for (const k of ["SID", "TOKEN"]) delete process.env[`TWILIO_ACCOUNT_${k}`];
    delete process.env.TWILIO_AUTH_TOKEN;
    server.close();
  }
});

test("the sample timeline is read without a lost line", () => {
  const read = parseTimeline(SAMPLE_TIMELINE);
  expect([read.skipped, read.drafts.length, read.guessed]).toEqual([[], 20, false]);
  expect(suggest(read.drafts, []).items).toHaveLength(20);
});
