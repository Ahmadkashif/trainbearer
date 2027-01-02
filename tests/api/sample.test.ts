import { randomUUID } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { end, replan } from "@/engine";
import { momentText } from "@/client/words";
import { dayNow, momentIn, momentNow, sampleDay } from "@/product/clock";
import type { Contact, Wedding } from "@/product/shapes";
import { samplePlan } from "@/product/sample";
import { db } from "@/server/db";
import { usage } from "@/server/plans";
import { clearOldSamples } from "@/server/workspace";
import { dayOf, setZone, today } from "@/server/zone";
import { Browser, type Person, signUp } from "./helpers";

let ws: { id: string };
vi.mock("@/server/page", () => ({ pageWorkspace: async () => ws }));
afterEach(() => { vi.useRealTimers(); });
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
// The database writes the time when a workspace was made by its own clock. Here it has to follow the test's.
beforeAll(() => { db().function("test_now", { deterministic: false }, () => new Date().toISOString()); db().exec("create temp trigger made_then after insert on main.workspace begin update workspace set created_at = test_now() where id = new.id; end"); });
const DAYS: Record<number, string[]> = { 2026: ["2026-07-18", "2026-08-08", "2026-08-22"], 2027: ["2027-07-24", "2027-08-14", "2027-08-28"], 2028: ["2028-07-22", "2028-08-12", "2028-08-26"] };

async function sample(zone?: string) {
  const b = new Browser() as Person;
  await b.ok("POST", "/api/sample");
  const { weddings } = (await b.ok("GET", "/api/weddings")) as { weddings: { id: string; name: string; date: string }[] };
  const id = (db().prepare("select workspace_id id from wedding where id = ?").get(weddings[0].id) as { id: string }).id;
  if (zone) setZone({ id }, zone);
  return { b, id, weddings, read: async (k: number) => (await b.ok("GET", `/api/weddings/${weddings[k].id}`)).wedding as Wedding };
}

test("the sample's day is the second Saturday of August that is still to come", () => {
  for (const [from, day] of [["2027-01-01", "2027-08-14"], ["2027-08-13", "2027-08-14"], ["2027-08-14", "2027-08-14"], ["2027-08-15", "2028-08-12"], ["2027-12-31", "2028-08-12"], ["2028-08-13", "2029-08-11"]]) expect(sampleDay(from)).toBe(day);
  for (let y = 2026; y < 2060; y++) { const d = new Date(sampleDay(`${y}-01-01`)); expect([d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDay()]).toEqual([y, 7, 6]); expect(Math.ceil(d.getUTCDate() / 7)).toBe(2); }
});

test("a moment in a zone is the one that its clocks show, also near a clock change", () => {
  for (const [zone, day, minute, utc] of [["America/New_York", "2027-08-14", 965, "2027-08-14T20:05"], ["Asia/Tokyo", "2027-08-14", 965, "2027-08-14T07:05"], ["Pacific/Honolulu", "2027-08-14", 965, "2027-08-15T02:05"], ["America/New_York", "2027-03-14", 240, "2027-03-14T08:00"], ["America/New_York", "2027-03-14", 0, "2027-03-14T05:00"], ["Asia/Kathmandu", "2027-01-01", 0, "2026-12-31T18:15"]] as const)
    expect(momentIn(zone, day, minute).toISOString().slice(0, 16)).toBe(utc);
});

test.each([["2027-01-01T12:00:00Z", 2027], ["2027-07-25T12:00:00Z", 2027], ["2027-08-13T12:00:00Z", 2027], ["2027-08-14T23:30:00Z", 2027], ["2027-08-15T12:00:00Z", 2028], ["2027-12-31T12:00:00Z", 2028]])("opened at %s, every day in the sample belongs to August %i", async (now, year) => {
  at(now);
  const s = await sample(); ws = { id: s.id };
  expect(s.weddings.map((w) => w.date)).toEqual(DAYS[year]);
  const day = DAYS[year][1], clock = momentNow(ws).toISOString();
  expect([dayNow(ws), momentText(clock, "America/New_York").replace(/\s/g, " ")]).toEqual([day, `Aug ${Number(day.slice(8))}, ${year}, 4:05 PM`]);
  // No moment that a visitor can see comes from the real clock.
  const seen = [
    ...(db().prepare("select at from audit where workspace_id = ?").all(s.id) as { at: string }[]).map((x) => x.at),
    ...(db().prepare("select created_at at from revision where workspace_id = ? union all select created_at from message where workspace_id = ?").all(s.id, s.id) as { at: string }[]).map((x) => x.at),
  ];
  for (const k of [0, 1, 2]) for (const x of (await s.read(k)).suppliers) {
    seen.push(...[x.toldAt, x.openedAt, x.answerAt].filter((t) => t !== null));
    expect((await new Browser().get(`/api/shared/${x.link.split("/s/")[1]}`)).status).toBe(200);
  }
  expect(seen.length).toBeGreaterThan(70);
  for (const t of seen) expect(t >= `${year}-06-08` && t < clock).toBe(true);
  // The list of weddings and the limit go by it too.
  const { default: Page } = await import("@/app/app/page"), [next, past] = renderToStaticMarkup(await Page()).split('id="past"');
  expect([/Rosa and Jamie.*Priya and Sam/.test(next), next.includes("Nadia"), past.includes("Nadia and Theo")]).toEqual([true, false, true]);
  expect(usage(s.id).find((u) => u.name === "weddings")!.used).toBe(2);
});

test("the sample's history shows working hours in every zone", async () => {
  for (const zone of ["America/New_York", "America/Los_Angeles", "Asia/Tokyo"]) {
    const b = new Browser();
    const headers = new Headers({ "content-type": "application/json", origin: process.env.APP_URL!, "x-forwarded-for": b.address, "x-time-zone": zone });
    const { POST } = await import("@/app/api/sample/route");
    expect((await POST(new Request(new URL("/api/sample", process.env.APP_URL), { method: "POST", headers, body: "{}" }))).status).toBe(200);
    const { id } = db().prepare("select id from workspace where sample = 1 order by rowid desc limit 1").get() as { id: string };
    ws = { id };
    const { default: Page } = await import("@/app/app/history/page"), html = renderToStaticMarkup(await Page()).replace(/\s/g, " ");
    const times = [...html.matchAll(/<time[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(times.at(-1)).toMatch(/^Jun 14, 2027, 9:00 AM$/);
    expect(times[0]).toMatch(/^Aug 13, 2027, [89]:\d\d AM$/);
    for (const t of times) expect(t).toMatch(/, ([89]|10|11):\d\d AM$|, (12|[1-4]):\d\d PM$/);
  }
});

test("the same vendors give the same answers in ten new samples", async () => {
  const all = [];
  for (let n = 0; n < 10; n++) {
    const s = await sample(), one = [];
    for (const k of [0, 1, 2]) { const w = await s.read(k); one.push([w.name, w.date, w.suppliers.map((x) => [x.name, x.role, x.answer, x.answerNote, x.toldAt, x.openedAt, x.answerAt, x.earlier.length])]); }
    all.push(one);
  }
  for (const one of all) expect(one).toEqual(all[0]);
  const flat = (all[0] as [string, string, [string, string, string | null, string][]][]).map(([, , people]) => people);
  expect(flat[1].filter((x) => !x[2]).map((x) => x[1])).toEqual(["Florist", "Shuttle"]);
  expect(flat[2].filter((x) => !x[2]).map((x) => x[0])).toEqual(["Salt and Thyme", "Tressmoor"]);
  expect(flat[2].filter((x) => x[2] === "cant").map((x) => [x[0], x[3]])).toEqual([["Petra Lane", "I have another job until 5:45 PM. Can speeches start at 6?"]]);
});

test("vendors and changes saved in the same millisecond keep the order in which they were added", async () => {
  const p = await signUp();
  for (let n = 0; n < 5; n++) {
    const { id } = await p.ok("POST", "/api/weddings", { name: "Kim and Lee", date: "2030-06-01", venue: "", facts: "", ...samplePlan() });
    let w = (await p.ok("GET", `/api/weddings/${id}`)).wedding as Wedding;
    for (const label of ["One", "Two", "Three"]) w = (await p.ok("POST", `/api/weddings/${id}/save`, { id: randomUUID(), base: w.version, label, items: null, tell: [w.suppliers[0].id], remind: true })).wedding;
    for (const t of ["supplier", "revision", "message"]) db().prepare(`update ${t} set created_at = '2027-01-01T00:00:00.000Z' where wedding_id = ?`).run(id);
    w = (await p.ok("GET", `/api/weddings/${id}`)).wedding;
    expect(w.suppliers.map((s) => s.name)).toEqual(samplePlan().suppliers.map((s) => s.name));
    expect((await p.ok("GET", `/api/weddings/${id}/revisions`)).revisions.map((r: { label: string }) => r.label)).toEqual(["Three", "Two", "One", "First plan"]);
  }
});

const change = async (b: Person, w: Wedding) => {
  const items = replan({ items: w.items, suppliers: [] }, [{ kind: "late", item: w.items.find((i) => i.title === "Ceremony")!.id, by: 20 }])[0].items;
  return (await b.ok("POST", `/api/weddings/${w.id}/save`, { id: randomUUID(), base: w.version, label: "Late", items, tell: w.suppliers.map((s) => s.id) })).wedding as Wedding;
};
const answer = (s: Contact) => new Browser().ok("POST", `/api/shared/${s.link.split("/s/")[1]}`, { kind: "ok", toldAt: s.toldAt });

test("what a visitor does in the sample happens on the sample's day", async () => {
  at("2027-01-20T09:00:00Z");
  const s = await sample(), zone = "America/New_York";
  at("2027-01-20T09:10:00Z");
  const w = await change(s.b, await s.read(1)), film = w.suppliers.find((x) => x.name === "Plumbline Films")!;
  at("2027-01-20T09:12:00Z"); await answer(film);
  const now = (await s.read(1)).suppliers.find((x) => x.name === "Plumbline Films")!;
  expect([now.toldAt, now.openedAt, now.answerAt].map((t) => momentText(t!, zone).replace(/\s/g, " "))).toEqual(["Aug 14, 2027, 4:15 PM", "Aug 14, 2027, 4:17 PM", "Aug 14, 2027, 4:17 PM"]);
  const lines = (db().prepare("select at from audit where workspace_id = ? order by id").all(s.id) as { at: string }[]).map((l) => l.at);
  expect(lines).toEqual([...lines].sort()); expect(lines.at(-1)!.slice(0, 16)).toBe("2027-08-14T20:17");
  const { revisions } = await s.b.ok("GET", `/api/weddings/${w.id}/revisions`); expect(revisions[0].at.slice(0, 16)).toBe("2027-08-14T20:15");
  // Used again, the plan is the one from before the day changed it.
  const { id } = await s.b.ok("POST", `/api/weddings/${w.id}/copy`, { name: "Again", date: "2027-09-04" });
  expect(((await s.b.ok("GET", `/api/weddings/${id}`)).wedding as Wedding).items.find((i) => i.title === "Ceremony")!.start).toBe(960);
  const ics = await (await s.b.get(`/api/weddings/${w.id}/sheet?as=ics`)).text(); expect(ics).toContain("DTSTAMP:20270814T201700Z");
  // Almost a day later it is still that afternoon.
  at("2027-01-21T08:59:00Z"); expect(momentText(momentNow({ id: s.id }), zone).replace(/\s/g, " ")).toBe("Aug 14, 2027, 6:02 PM");
});

test("a sample is deleted a real day after it was opened, whatever its own clock says", async () => {
  at("2027-08-14T22:00:00Z"); const s = await sample(), there = () => !!db().prepare("select 1 from workspace where id = ?").get(s.id);
  at("2027-08-15T21:59:00Z"); await clearOldSamples(); expect([there(), dayNow({ id: s.id })]).toEqual([true, "2027-08-14"]);
  at("2027-08-15T22:01:00Z"); await clearOldSamples(); expect(there()).toBe(false);
});

test("a real workspace never goes by the sample's clock", async () => {
  at("2027-01-20T15:00:00Z");
  const p = await signUp();
  expect([dayNow({ id: p.ws }), momentNow({ id: p.ws }).toISOString()]).toEqual([today({ id: p.ws }), "2027-01-20T15:00:00.000Z"]);
  const { id } = await p.ok("POST", "/api/weddings", { name: "Kim and Lee", date: "2027-01-20", venue: "", facts: "", ...samplePlan() });
  const w = await change(p, (await p.ok("GET", `/api/weddings/${id}`)).wedding); await answer(w.suppliers[0]);
  for (const t of ["revision", "message"]) expect(db().prepare(`select distinct created_at at from ${t} where workspace_id = ?`).all(p.ws)).toEqual([{ at: "2027-01-20T15:00:00.000Z" }]);
  expect(db().prepare("select distinct at from audit where workspace_id = ? and action like 'times.%' or workspace_id = ? and action like 'plan.%'").all(p.ws, p.ws)).toEqual([{ at: "2027-01-20T15:00:00.000Z" }]);
  const s = (await p.ok("GET", `/api/weddings/${id}`)).wedding.suppliers[0] as Contact; expect([s.toldAt, s.openedAt, s.answerAt]).toEqual(Array(3).fill("2027-01-20T15:00:00.000Z"));
});

test("a copy starts from the plan as it was when the day began in the workspace's zone", async () => {
  at("2027-01-20T02:00:00Z"); const p = await signUp(); setZone({ id: p.ws }, "America/Los_Angeles");
  // The evening before in Los Angeles, already the day itself in UTC.
  const { id } = await p.ok("POST", "/api/weddings", { name: "Kim and Lee", date: "2027-01-20", venue: "", facts: "", ...samplePlan() });
  at("2027-01-20T05:00:00Z"); await change(p, (await p.ok("GET", `/api/weddings/${id}`)).wedding);
  const copy = async () => ((await p.ok("GET", `/api/weddings/${(await p.ok("POST", `/api/weddings/${id}/copy`, { name: "Again", date: "2027-05-01" })).id}`)).wedding as Wedding).items.find((i) => i.title === "Ceremony")!.start;
  expect(await copy()).toBe(980);
});

/** Sunset by NOAA's formula, in minutes after midnight in New York. It is right to about a minute. */
function sunset(day: string): number {
  const d = Date.parse(day), g = ((2 * Math.PI) / 365) * ((d - Date.parse(`${day.slice(0, 4)}-01-01`)) / 86400_000 + 0.75), lat = (40.71 * Math.PI) / 180;
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const tilt = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const half = (Math.acos(Math.cos((90.833 * Math.PI) / 180) / (Math.cos(lat) * Math.cos(tilt)) - Math.tan(lat) * Math.tan(tilt)) * 180) / Math.PI;
  const t = new Date(d + (720 - 4 * (-74.01 - half) - eq) * 60_000), local = momentText(t, "America/New_York").match(/(\d+):(\d+)\s(AM|PM)/)!;
  return (Number(local[1]) % 12) * 60 + Number(local[2]) + (local[3] === "PM" ? 720 : 0);
}
test("no outdoor part of the sample is after sunset, and the sunset photos hold the sunset", async () => {
  const outside = ["Orchard", "Lake", "Terrace", "Deck", "Pier", "Rose walk", "Lawn"], inside = ["Bridal suite", "Barn", "Loft", "Boat room", "Hall", "Garden room", "Greenhouse", "Long room"];
  const s = await sample();
  expect(sunset("2027-08-14")).toBe(19 * 60 + 56);
  for (const k of [0, 1, 2]) {
    const w = await s.read(k);
    for (const year of [2026, 2027, 2028, 2029, 2030, 2031, 2032]) {
      const gone = sunset(new Date(Date.parse(sampleDay(`${year}-01-01`)) + (k - 1) * (k ? 14 : 21) * 86400_000).toISOString().slice(0, 10));
      for (const i of w.items) {
        // The front gate has lights: buses leave from there at night.
        if (!i.place || i.place === "Front gate") continue;
        expect([...outside, ...inside], i.title).toContain(i.place);
        if (i.title === "Sunset photos") expect(i.start < gone && end(i) >= gone, `${year}`).toBe(true);
        else if (outside.includes(i.place)) expect(end(i), `${i.title} in ${year}`).toBeLessThan(gone);
      }
    }
  }
});
test("dayOf and the sample agree on the day in far zones", async () => {
  const s = await sample();
  for (const zone of ["Pacific/Honolulu", "Asia/Tokyo", "Pacific/Auckland"]) { setZone({ id: s.id }, zone); expect(dayOf({ id: s.id }, momentNow({ id: s.id }))).toBe(dayNow({ id: s.id })); }
});
