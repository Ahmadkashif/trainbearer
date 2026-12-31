import { active, end, order, PlanError } from "./replan.ts";
import type { Day } from "./types.ts";

export interface Problem {
  /** "stop": the plan can't be used like this. "look": it can, but the planner should know. */
  level: "stop" | "look";
  text: string;
  items: string[];
}

/** Finds mistakes in a plan while there is still time to fix them. */
export function check(day: Day, contact: (supplier: string) => boolean = () => true): Problem[] {
  const out: Problem[] = [];
  const items = day.items.filter(active);
  const byId = new Map(day.items.map((i) => [i.id, i]));
  for (const i of items) {
    if (!(i.length >= 0) || !(i.shortest >= 0) || i.shortest > i.length) out.push({ level: "stop", text: `${i.title}: the shortest time can't be more than the planned time`, items: [i.id] });
    if (i.links.some((l) => !byId.has(l.id))) out.push({ level: "stop", text: `${i.title} waits for something that was deleted`, items: [i.id] });
    if (i.endBy !== undefined && end(i) > i.endBy) out.push({ level: "look", text: `${i.title} is planned to end ${end(i) - i.endBy} minutes after its limit`, items: [i.id] });
    for (const l of i.links) {
      const o = byId.get(l.id);
      if (o && active(o) && l.kind === "after" && end(o) > i.start) out.push({ level: "look", text: `${i.title} starts before ${o.title} has ended`, items: [i.id, o.id] });
    }
  }
  try {
    order(day.items);
  } catch (e) {
    if (!(e instanceof PlanError)) throw e;
    out.push({ level: "stop", text: e.message, items: [] });
  }
  for (const s of day.suppliers) {
    const own = items.filter((i) => i.suppliers.includes(s.id)).sort((a, b) => a.start - b.start);
    if (own.length && !contact(s.id)) out.push({ level: "look", text: `${s.name} has no phone number or email, so they can't be told about changes`, items: [] });
    const last = Math.max(...own.map(end));
    if (s.bookedUntil !== undefined && last > s.bookedUntil) out.push({ level: "look", text: `${s.name} is needed ${last - s.bookedUntil} minutes past their booked hours`, items: [] });
    own.forEach((a, k) => {
      const b = own.slice(k + 1).find((x) => x.start < end(a) && a.place && x.place && a.place !== x.place);
      if (b) out.push({ level: "look", text: `${s.name} is in two places at once: ${a.title} and ${b.title}`, items: [a.id, b.id] });
    });
  }
  return out;
}
