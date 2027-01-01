import { db } from "../server/db.ts";
import type { Scoped } from "../server/scoped.ts";
import { today as todayIn } from "../server/zone.ts";
import { notes, parseTimeline, replan, suggest, type Item } from "../engine/index.ts";
import { SAMPLE_FACTS, SAMPLE_NAME, samplePlan } from "./sample.ts";
import { createWedding } from "./weddings.ts";

type Plan = ReturnType<typeof samplePlan>;
type Given = Plan["suppliers"][number];
type Answer = { told: number; opened?: number; answer?: "ok" | "cant"; note?: string };
const PLANNER = "Sample planner";

const supplier = (name: string, role: string, n: number, email: string): Given => ({ id: name, name, role, phone: `555-01${n}`, email: `${email}@example.com`, bookedUntil: null });
const plan = (timeline: string, suppliers: Given[]): Plan => ({ suppliers, items: suggest(parseTimeline(timeline).drafts, suppliers.map(({ id, name, role }) => ({ id, name, role }))).items });

/** Three weeks ago. The ceremony began late. */
const PAST = plan(`11:00 AM - 1:30 PM Hair and make-up (hair) @ Loft
1:30 PM Florist arrives, set-up (florist) @ Deck
2:30 PM - 3:15 PM Portraits (photographer) @ Pier
4:00 PM - 4:30 PM Ceremony (photographer, venue) @ Deck
4:30 PM - 5:30 PM Cocktail hour (caterer) @ Boat room
4:30 PM - 5:15 PM Family photos (photographer) @ Pier
5:30 PM Guests seated (venue, caterer) @ Hall
5:45 PM - 7:15 PM Dinner (caterer) @ Hall
7:15 PM - 7:45 PM Speeches (toastmaster, photographer) @ Hall
8:00 PM Lantern walk (toastmaster, photographer) @ Hall
8:10 PM - 10:30 PM Evening party (toastmaster) @ Hall
10:30 PM Venue closes (toastmaster, venue)`, [
  supplier("Lena Voss", "Photographer", 11, "lena"), supplier("Harbour Table", "Caterer", 12, "harbour"), supplier("Marlo Quinn", "Toastmaster", 13, "marlo"),
  supplier("Moss and Vine", "Florist", 14, "moss"), supplier("Pin Curl", "Hair and make-up", 15, "pincurl"), supplier("The Boathouse", "Venue", 16, "boathouse"),
]);
/** In two weeks. Suppliers are still answering. */
const NEXT = plan(`9:30 AM - 12:30 PM Hair and make-up (hair) @ Garden room
11:00 AM Florist arrives, set-up (florist) @ Glasshouse
12:30 PM - 1:15 PM Portraits (photographer) @ Rose walk
2:00 PM - 2:40 PM Ceremony (photographer, officiant, venue) @ Glasshouse
2:40 PM - 3:40 PM Cocktail hour (caterer) @ Lawn
2:40 PM - 3:25 PM Family photos (photographer) @ Rose walk
3:45 PM Guests seated (venue, caterer) @ Long room
4:00 PM - 5:30 PM Dinner (caterer) @ Long room
5:30 PM - 6:00 PM Speeches (toastmaster, photographer) @ Long room
6:15 PM Lantern walk (toastmaster, photographer) @ Long room
6:30 PM - 9:30 PM Evening party (toastmaster) @ Long room
9:30 PM Venue closes (toastmaster, venue)`, [
  supplier("Arlo Finch", "Photographer", 21, "arlo"), supplier("Salt and Thyme", "Caterer", 22, "salt"), supplier("Petra Lane", "Toastmaster", 23, "petra"),
  supplier("Wild Stems", "Florist", 24, "wild"), supplier("Gloss House", "Hair and make-up", 25, "gloss"), supplier("June Abbott", "Officiant", 26, "june"), supplier("The Glasshouse", "Venue", 27, "glasshouse"),
]);

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every name is made up. */
export function seedSample({ id: workspace, data }: { id: string; data: Scoped }) {
  const started = Date.now();
  const first = Date.parse(todayIn({ id: workspace })), day = (n: number) => new Date(first + n * 86400_000).toISOString().slice(0, 10);
  // Nothing may seem to have happened later than now, whatever the hour.
  const at = (n: number, hour: number, minute = 0) => new Date(Math.min(started - 60_000, Date.parse(`${day(n)}T00:00:00Z`) + (hour * 60 + minute) * 60_000)).toISOString();
  const log: { at: string; user: string; action: string; subject: string }[] = [];
  const ws = { id: workspace, name: "Sample", userId: null, userName: PLANNER, sample: true, data, record: () => {} };

  const add = (made: Plan, about: { name: string; date: string; venue: string; facts: string }, when: string) => {
    const id = createWedding(ws, { ...about, clock: "12", ...made });
    db().prepare("update revision set created_at = ? where workspace_id = ? and wedding_id = ?").run(when, workspace, id);
    log.push({ at: when, user: PLANNER, action: "wedding.added", subject: about.name });
    const people = data.list<{ id: string; name: string; role: string }>("supplier", { where: { wedding_id: id } });
    return { id, people, items: JSON.parse(data.get<{ items: string }>("wedding", id).items) as Item[] };
  };
  const mine = (items: Item[], s: string) => items.filter((i) => i.suppliers.includes(s));
  const tell = (wedding: string, name: string, s: { id: string; name: string }, items: Item[], before: Item[], a: Answer, clock: (minute: number) => string) => {
    data.update("supplier", s.id, {
      told: mine(items, s.id), told_before: mine(before, s.id), told_at: clock(a.told), told_by: PLANNER,
      opened_at: a.opened === undefined ? null : clock(a.opened), answer: a.answer ?? null, answer_note: a.note ?? "", answer_at: a.answer ? clock(a.opened! + 1) : null,
    });
    if (a.answer) log.push({ at: clock(a.opened! + 1), user: s.name, action: a.answer === "ok" ? "times.confirmed" : "times.refused", subject: name });
  };

  // The past one: planned, confirmed, then 20 minutes late.
  const past = { name: "Nadia and Theo", date: day(-21), venue: "The Boathouse", facts: "The Boathouse, 4 Sample Quay. Load in from the pier side. The hall closes at 10:30 PM." };
  const old = add(PAST, past, at(-60, 10));
  for (const [k, s] of old.people.entries()) tell(old.id, past.name, s, old.items, [], { told: 0, opened: 20 + k * 35, answer: "ok" }, (m) => at(-35, 9, m));
  const [best] = replan({ items: old.items, suppliers: old.people.map((s) => ({ id: s.id, name: s.name, role: s.role })) }, [{ kind: "late", item: old.items.find((i) => i.title === "Ceremony")!.id, by: 20 }]);
  const label = `Ceremony starts 20 minutes late. ${best.title}`;
  const late = (m: number) => at(-21, 16, 6 + m);
  data.update("wedding", old.id, { items: best.items, version: 2 });
  data.insert("revision", { wedding_id: old.id, version: 2, label, user_name: PLANNER, items: best.items, created_at: late(0) });
  log.push({ at: late(0), user: PLANNER, action: "plan.changed", subject: `${past.name}: ${label}` });
  const told = notes({ event: past.name, suppliers: old.people, told: (id) => mine(old.items, id), items: best.items });
  for (const [k, n] of told.entries()) {
    tell(old.id, past.name, old.people.find((s) => s.id === n.supplier)!, best.items, old.items, { told: 0, opened: 1 + k * 2, answer: "ok" }, late);
    data.insert("message", { wedding_id: old.id, supplier_id: n.supplier, channel: "email", status: "sample", text: n.text, created_at: late(0) });
  }

  // The coming one: some have not answered, and one can't make it.
  const next = { name: "Priya and Sam", date: day(16), venue: "The Glasshouse", facts: "The Glasshouse, 9 Sample Road. Vans use the north gate. No candles inside." };
  const soon = add(NEXT, next, at(-12, 14));
  const answers: Answer[] = [
    { told: 0, opened: 12, answer: "ok" }, { told: 0, opened: 95 }, { told: 0, opened: 40, answer: "cant", note: "I have another job until 5:45 PM. Can speeches start at 6?" },
    { told: 0, opened: 61, answer: "ok" }, { told: 0 }, { told: 0, opened: 130, answer: "ok" }, { told: 0, opened: 8, answer: "ok" },
  ];
  for (const [k, s] of soon.people.entries()) tell(soon.id, next.name, s, soon.items, [], answers[k], (m) => at(-4, 11, m));

  // Today's: the morning's messages are out, and most suppliers have answered.
  const today = add(samplePlan(), { name: SAMPLE_NAME, date: day(0), venue: "Orchard Barn", facts: SAMPLE_FACTS }, at(-40, 15));
  for (const [k, s] of today.people.entries()) tell(today.id, SAMPLE_NAME, s, today.items, [], { told: 0, ...(k === 4 ? {} : { opened: 20 + k * 4 }), ...(k === 4 || k === 6 ? {} : { answer: "ok" as const }) }, (m) => at(-1, 8, m));

  db().prepare("update audit set at = ? where workspace_id = ? and action = 'workspace.created'").run(at(-61, 9), workspace);
  const line = db().prepare("insert into audit (workspace_id, user_name, action, subject, at) values (?, ?, ?, ?, ?)");
  for (const l of log.sort((a, b) => a.at.localeCompare(b.at))) line.run(workspace, l.user, l.action, l.subject, l.at);
}
