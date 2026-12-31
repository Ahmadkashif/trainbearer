import { active, changes } from "./replan.ts";
import { show, type Clock } from "./time.ts";
import type { Change, Item, Supplier } from "./types.ts";

export interface Note {
  supplier: string;
  changes: Change[];
  text: string;
}

const mine = (items: Item[], s: string) => items.filter((i) => i.suppliers.includes(s));

function line(c: Change, clock: Clock): string {
  if (!c.to) return `${c.title} is off.`;
  const t = (x: number) => show(x, clock);
  if (c.from.start === c.to.start) return `${c.title} now ends ${t(c.to.end)} (was ${t(c.from.end)}).`;
  const was = `${c.title} now ${t(c.to.start)} (was ${t(c.from.start)})`;
  const shorter = c.from.end - c.from.start - (c.to.end - c.to.start);
  return shorter > 0 ? `${was}, ends ${t(c.to.end)}.` : `${was}.`;
}

/**
 * One message for each supplier whose own times differ from the last ones they were told.
 * `told` is what each supplier last got, which can be older than the planner's last plan.
 */
export function notes(opts: { event: string; suppliers: Supplier[]; told: (supplier: string) => Item[]; items: Item[]; link?: (supplier: string) => string; clock?: Clock }): Note[] {
  const clock = opts.clock ?? "12";
  const out: Note[] = [];
  for (const s of opts.suppliers) {
    const before = mine(opts.told(s.id), s.id).filter(active);
    const after = mine(opts.items, s.id).filter((i) => i.state !== "done");
    const old = new Set(before.map((i) => i.id));
    const diff = changes(before.filter((i) => opts.items.find((x) => x.id === i.id)?.state !== "done"), after);
    const added = after.filter((i) => active(i) && !old.has(i.id));
    if (!diff.length && !added.length) continue;
    const first = !before.length;
    const parts = [...diff.map((c) => line(c, clock)), ...added.map((i) => `${first ? "" : "New: "}${i.title} ${show(i.start, clock)}.`)];
    // Three lines fit in a text message. The live page has the rest.
    const shown = parts.length > 4 ? [...parts.slice(0, 3), `And ${parts.length - 3} more.`] : parts;
    const url = opts.link?.(s.id);
    out.push({ supplier: s.id, changes: diff, text: [`${opts.event}: ${first ? "your times" : "new times for you"}.`, ...shown, url ? `Please confirm: ${url}` : ""].filter(Boolean).join(" ") });
  }
  return out;
}

const digits = (phone: string) => phone.replace(/(?!^\+)\D/g, "");

/** Opens the phone's own message app with the text filled in, so it works with no account and no data signal. */
export const smsLink = (phone: string, text: string) => `sms:${digits(phone)}?&body=${encodeURIComponent(text)}`;
export const whatsappLink = (phone: string, text: string) => `https://wa.me/${digits(phone).replace("+", "")}?text=${encodeURIComponent(text)}`;
