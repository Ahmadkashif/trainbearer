import { active, end, order, PlanError, type Item } from "../engine/index.ts";

export interface Clash {
  item: string;
  title: string;
  /** In plain words, for the planner. */
  why: string;
}

const PARTS: [string, (i: Item) => unknown, (to: Item, from: Item) => Item][] = [
  ["time", (i) => [i.start, i.length, i.state ?? "planned"], (to, f) => ({ ...to, start: f.start, length: f.length, state: f.state })],
  ["name", (i) => i.title, (to, f) => ({ ...to, title: f.title })],
  ["place", (i) => i.place ?? "", (to, f) => ({ ...to, place: f.place })],
  ["suppliers", (i) => [...i.suppliers].sort(), (to, f) => ({ ...to, suppliers: f.suppliers })],
  ["what it waits for", (i) => i.links.map((l) => [l.id, l.kind, l.gap ?? 0]).sort(), (to, f) => ({ ...to, links: f.links })],
  ["limits", (i) => [!!i.fixed, i.endBy ?? null, !!i.optional, i.shortest, i.ease], (to, f) => ({ ...to, fixed: f.fixed, endBy: f.endBy, optional: f.optional, shortest: f.shortest, ease: f.ease })],
];
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sameItem = (a: Item, b: Item) => PARTS.every(([, get]) => equal(get(a), get(b)));
export const samePlan = (a: Item[], b: Item[]) => a.length === b.length && a.every((i) => { const o = b.find((x) => x.id === i.id); return !!o && sameItem(i, o); });

/** Links and limits that a plan does not keep. */
function faults(items: Item[]): Map<string, Item> {
  const out = new Map<string, Item>();
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const i of items.filter(active)) {
    if (i.endBy !== undefined && end(i) > i.endBy) out.set(`${i.id} endBy`, i);
    for (const l of i.links) {
      const o = byId.get(l.id);
      if (o && active(o) && l.kind === "after" && end(o) + (l.gap ?? 0) > i.start) out.set(`${i.id} after ${l.id}`, i);
    }
  }
  return out;
}

/**
 * Two people changed the same plan. Keeps both changes where they don't touch each other.
 * Anything that needs a person to decide comes back as a clash.
 */
export function merge(base: Item[], mine: Item[], theirs: Item[]): { items: Item[]; clashes: Clash[] } {
  const clashes: Clash[] = [];
  const find = (x: Item[], id: string) => x.find((i) => i.id === id);
  const items: Item[] = [];
  for (const id of new Set([...theirs, ...mine].map((i) => i.id))) {
    const [b, m, t] = [find(base, id), find(mine, id), find(theirs, id)];
    if (m && t) {
      let out = t;
      for (const [name, get, take] of PARTS) {
        const [x, y] = [get(m), get(t)];
        if (equal(x, y) || (b && equal(x, get(b)))) continue;
        if (!b || !equal(y, get(b))) clashes.push({ item: id, title: t.title, why: `You both changed the ${name} of ${t.title}` });
        out = take(out, m);
      }
      items.push(out);
    } else {
      const left = (m ?? t)!;
      // In one plan only: new there, or deleted in the other.
      if (!b) items.push(left);
      else if (!sameItem(left, b)) {
        clashes.push({ item: id, title: left.title, why: `One of you deleted ${left.title} and the other changed it` });
        items.push(left);
      }
    }
  }
  const known = new Set(items.map((i) => i.id));
  const out = items.map((i) => (i.links.every((l) => known.has(l.id)) ? i : { ...i, links: i.links.filter((l) => known.has(l.id)) }));
  try {
    order(out);
  } catch (e) {
    if (!(e instanceof PlanError)) throw e;
    clashes.push({ item: "", title: "", why: e.message });
  }
  // Two sound changes can still make a plan that doesn't fit, such as a later dinner and an earlier speech.
  const [a, c] = [faults(mine), faults(theirs)];
  for (const [key, i] of faults(out)) if (!a.has(key) && !c.has(key)) clashes.push({ item: i.id, title: i.title, why: `Together, your changes leave no room for ${i.title}` });
  return { items: out, clashes };
}
