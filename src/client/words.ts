import { active, end, notes, show, type Clock, type Item, type Option, type Trouble } from "../engine";
import type { Contact, Wedding } from "../product/shapes";

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const span = (m: number) => (m < 60 ? plural(m, "minute") : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : plural(m / 60, "hour"));

/** Suppliers whose times differ from the ones they were last given. */
export const untold = (w: Wedding, items: Item[], suppliers = w.suppliers) =>
  notes({ event: w.name, suppliers, told: (s) => w.suppliers.find((x) => x.id === s)!.told, items, clock: w.clock, link: (s) => { const c = w.suppliers.find((x) => x.id === s)!; return c.linkOff ? "" : c.link; } });

export type Standing = { tone: "ok" | "bad" | "wait" | "none"; text: string };
/** Where a supplier stands, without claiming more than we know. */
export function standing(s: Contact, opts: { pending?: boolean; stale?: boolean } = {}): Standing {
  if (opts.pending) return { tone: "wait", text: "Waiting for signal" };
  if (s.answer === "cant") return { tone: "bad", text: s.answerNote ? `Can't: ${s.answerNote}` : "Can't make it" };
  if (opts.stale) return { tone: "bad", text: "Not told yet" };
  if (s.answer === "ok") return { tone: "ok", text: "Confirmed" };
  if (s.openedAt) return { tone: "wait", text: "Opened, no answer" };
  if (!s.toldAt) return { tone: "none", text: "Not told yet" };
  const m = s.message;
  if (!m) return { tone: "wait", text: "Told, not opened" };
  if (m.status === "failed") return { tone: "bad", text: m.channel === "email" ? "Email failed" : "Text failed" };
  if (m.status === "todo") return m.channel === "phone" ? { tone: "bad", text: "Text not sent yet" } : m.channel === "none" ? { tone: "bad", text: "No contact details" } : { tone: "wait", text: "Sending" };
  if (m.status === "opened") return { tone: "wait", text: "Texted from your phone" };
  if (m.status === "saved") return { tone: "bad", text: "Email is off, not sent" };
  if (m.status === "sample") return { tone: "wait", text: "Sample, nothing sent" };
  return { tone: "wait", text: m.channel === "email" ? "Emailed, not opened" : "Texted, not opened" };
}

/** "Sunset photos start", "Dinner starts". */
export const verb = (title: string, one: string) => `${title} ${/[^s]s$/.test(title) ? one : `${one}s`}`;

export function trouble(t: Trouble, clock: Clock, w: Wedding): string {
  if (t.kind === "fixed") return `${verb(t.title, "start")} ${span(t.by)} late (planned ${show(t.at, clock)})`;
  if (t.kind === "endBy") return `${verb(t.title, "end")} ${span(t.by)} after its limit of ${show(t.at, clock)}`;
  return `${w.suppliers.find((s) => s.id === t.supplier)?.name ?? "A supplier"} stays ${span(t.by)} past their booked hours`;
}
export function kept(o: Option, clock: Clock, items: Item[]): string[] {
  const out: string[] = [];
  for (const t of o.saved) {
    if (t.kind === "fixed") out.push(`${verb(t.title, "stay")} at ${show(t.at, clock)}`);
  }
  const ends = o.saved.filter((t) => t.kind === "endBy");
  if (ends.length) out.push(`The day still ends by ${show(Math.max(...ends.map((t) => t.at)), clock)}`);
  if (!out.length && !o.broken.length && items.some((i) => i.endBy)) out.push("No limit is missed");
  return out;
}
/** Minutes after midnight on the wedding day, by the clock on the wall. Past midnight it goes on counting. */
export function minutesNow(date: string, d = new Date()): number {
  const days = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.parse(date)) / 86400_000);
  return days * 1440 + d.getHours() * 60 + d.getMinutes();
}
export const dayText = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date));

/** The part that a delay most likely means: what runs now and has the most waiting for it. */
export function likely(items: Item[], now: number): Item | null {
  const open = items.filter((i) => active(i) && i.state !== "done").sort((a, b) => a.start - b.start);
  const waits = (id: string, seen = new Set<string>()): number => { for (const i of items) if (!seen.has(i.id) && i.links.some((l) => l.id === id)) { seen.add(i.id); waits(i.id, seen); } return seen.size; };
  const running = open.filter((i) => i.start <= now && end(i) > now).sort((a, b) => waits(b.id) - waits(a.id));
  return running[0] ?? open.find((i) => i.start > now) ?? null;
}
