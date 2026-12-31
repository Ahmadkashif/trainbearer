import { solve, type Row } from "./solve.ts";
import type { Change, Day, Delay, Item, Link, Minutes, Option, Trouble } from "./types.ts";

const STEP = 5;
/** What a minute costs. Breaking a limit is far worse than anything else. */
const COST = { limit: 10000, overtime: 20, cut: { 1: 1, 2: 4, 3: 40 } as const, late: 0.001, lateCatchUp: 0.9 };

export const end = (i: Item) => i.start + i.length;
export const active = (i: Item) => i.state !== "skipped";
const open = (i: Item) => i.state !== "done" && i.state !== "skipped";
const roundUp = (x: number) => Math.ceil(x / STEP - 1e-9) * STEP;

export class PlanError extends Error {}

/** Items in an order where everything comes after what it is linked to. Throws when links go in a circle. */
export function order(items: Item[]): Item[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const seen = new Map<string, 1 | 2>();
  const out: Item[] = [];
  const visit = (i: Item, path: Item[]) => {
    if (seen.get(i.id) === 2) return;
    if (seen.get(i.id) === 1) {
      const loop = path.slice(path.findIndex((p) => p.id === i.id)).map((p) => p.title);
      throw new PlanError(`These wait for each other in a circle: ${loop.join(", ")}`);
    }
    seen.set(i.id, 1);
    for (const l of i.links) {
      const other = byId.get(l.id);
      if (other) visit(other, [...path, i]);
    }
    seen.set(i.id, 2);
    out.push(i);
  };
  items.forEach((i) => visit(i, []));
  return out;
}

interface Problem {
  items: Item[];
  day: Day;
  /** Earliest start and least length that the delay forces. */
  notBefore: Map<string, Minutes>;
  atLeast: Map<string, number>;
}

/** The room between two linked items: what was asked for, or less when the plan itself has less. */
function gap(link: Link, from: Item, to: Item) {
  return Math.min(link.gap ?? 0, to.start - end(from));
}

function limits(p: Problem, items: Item[]): Trouble[] {
  const before = new Map(p.items.map((i) => [i.id, i]));
  const out: Trouble[] = [];
  for (const i of items) {
    if (!open(i)) continue;
    const old = before.get(i.id)!;
    if (i.fixed && i.start > old.start) out.push({ item: i.id, title: i.title, kind: "fixed", at: old.start, by: i.start - old.start });
    if (i.endBy !== undefined && end(i) > Math.max(i.endBy, end(old))) out.push({ item: i.id, title: i.title, kind: "endBy", at: i.endBy, by: end(i) - i.endBy });
    for (const s of i.suppliers) {
      const until = p.day.suppliers.find((x) => x.id === s)?.bookedUntil;
      if (until !== undefined && end(i) > Math.max(until, end(old))) out.push({ item: i.id, title: i.title, kind: "overtime", supplier: s, at: until, by: end(i) - until });
    }
  }
  // One line for each supplier: the longest overtime.
  return out.filter((t) => t.kind !== "overtime" || !out.some((o) => o !== t && o.kind === "overtime" && o.supplier === t.supplier && (o.by > t.by || (o.by === t.by && out.indexOf(o) < out.indexOf(t)))));
}

/** Moves everything that is linked, shortens nothing. This is what a planner does in their head. */
export function pushAll(p: Problem): Item[] {
  const done = new Map<string, Item>();
  const old = new Map(p.items.map((i) => [i.id, i]));
  for (const i of order(p.items)) {
    if (!open(i)) {
      done.set(i.id, i);
      continue;
    }
    let start = Math.max(i.start, p.notBefore.get(i.id) ?? i.start);
    for (const l of i.links) {
      const o = old.get(l.id);
      const now = done.get(l.id);
      if (!o || !now || !active(o)) continue;
      start = Math.max(start, l.kind === "with" ? now.start + (i.start - o.start) : end(now) + gap(l, o, i));
    }
    done.set(i.id, { ...i, start, length: Math.max(i.length, p.atLeast.get(i.id) ?? 0) });
  }
  return p.items.map((i) => done.get(i.id)!);
}

/** The cheapest new timeline, by linear programming. Exact, and whole minutes stay whole minutes. */
function best(p: Problem, lateCost: number): { items: Item[]; cost: number } {
  const free = p.items.filter(open);
  const at = new Map(free.map((i, k) => [i.id, k]));
  const old = new Map(p.items.map((i) => [i.id, i]));
  const costs: number[] = [];
  const rows: Row[] = [];
  const add = (c: number) => costs.push(c) - 1;
  // For each item: how much later it starts, and how much shorter it is.
  free.forEach((i) => add(i.fixed ? COST.limit : i.state === "running" ? COST.limit * 10 : lateCost));
  const full = (i: Item) => Math.max(i.length, p.atLeast.get(i.id) ?? 0);
  const cut = free.map((i) => {
    const k = add(COST.cut[i.ease]);
    rows.push({ a: [[k, -1]], b: -Math.max(0, full(i) - Math.max(i.shortest, p.atLeast.get(i.id) ?? 0)) });
    return k;
  });
  free.forEach((i, k) => {
    const nb = p.notBefore.get(i.id);
    if (nb !== undefined && nb > i.start) rows.push({ a: [[k, 1]], b: nb - i.start });
    for (const l of i.links) {
      const o = old.get(l.id);
      if (!o || !active(o)) continue;
      const j = at.get(o.id);
      if (l.kind === "with") {
        if (j === undefined) continue;
        rows.push({ a: [[k, 1], [j, -1]], b: 0 });
        if (!nb && !i.fixed && i.state !== "running") rows.push({ a: [[k, -1], [j, 1]], b: 0 });
        continue;
      }
      const need = (j === undefined ? end(o) : o.start + full(o)) + gap(l, o, i) - i.start;
      rows.push(j === undefined ? { a: [[k, 1]], b: need } : { a: [[k, 1], [j, -1], [cut[j], 1]], b: need });
    }
    const until = (limit: Minutes, cost: number) => {
      const over = add(cost);
      rows.push({ a: [[k, -1], [cut[k], 1], [over, 1]], b: i.start + full(i) - Math.max(limit, end(i)) });
    };
    if (i.endBy !== undefined) until(i.endBy, COST.limit);
    for (const s of i.suppliers) {
      const b = p.day.suppliers.find((x) => x.id === s)?.bookedUntil;
      if (b !== undefined) until(b, COST.overtime);
    }
  });
  let x = solve(costs, rows);
  if (!x) throw new PlanError("The plan contradicts itself");
  x = x.map((v) => Math.round(v));
  const items = p.items.map((i) => {
    const k = at.get(i.id);
    return k === undefined ? i : { ...i, start: i.start + x[k], length: full(i) - x[cut[k]] };
  });
  return { items, cost: x.reduce((s, v, k) => s + v * costs[k], 0) };
}

export function changes(before: Item[], after: Item[]): Change[] {
  const now = new Map(after.map((i) => [i.id, i]));
  return before
    .filter(active)
    .map((i) => {
      const n = now.get(i.id);
      return { item: i.id, title: i.title, from: { start: i.start, end: end(i) }, to: n && active(n) ? { start: n.start, end: end(n) } : null };
    })
    .filter((c) => !c.to || c.to.start !== c.from.start || c.to.end !== c.from.end)
    .sort((a, b) => (a.to ?? a.from).start - (b.to ?? b.from).start);
}

function problem(day: Day, delays: Delay[]): Problem {
  const p: Problem = { items: day.items, day, notBefore: new Map(), atLeast: new Map() };
  for (const d of delays) {
    const i = day.items.find((x) => x.id === d.item);
    if (!i) throw new PlanError("That part of the day no longer exists");
    if (!open(i)) throw new PlanError(`${i.title} is already over`);
    if (!Number.isFinite(d.by) || d.by <= 0 || d.by > 600) throw new PlanError("A delay must be between 1 minute and 10 hours");
    const to = d.kind === "late" ? i.start + d.by : end(i) + d.by;
    // Suppliers are told round times, unless the plan itself uses odd ones.
    const round = d.kind === "late" ? (i.start % STEP === 0 ? roundUp(to) : to) : end(i) % STEP === 0 ? roundUp(to) : to;
    if (d.kind === "late") p.notBefore.set(i.id, Math.max(round, p.notBefore.get(i.id) ?? 0));
    else p.atLeast.set(i.id, Math.max(round - i.start, p.atLeast.get(i.id) ?? 0));
  }
  return p;
}

const span = (n: number) => `${n} ${n === 1 ? "minute" : "minutes"}`;
const list = (x: string[]) => (x.length < 2 ? (x[0] ?? "") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);

function describe(p: Problem, kind: Option["kind"], items: Item[], pushed: Trouble[], what?: string): Option {
  const late = new Set([...p.atLeast.keys()]);
  const old = new Map(p.items.map((i) => [i.id, i]));
  const all = limits(p, items);
  const list_ = changes(p.items, items);
  const shortened = items.filter((i) => open(i) && !late.has(i.id) && i.length < old.get(i.id)!.length).map((i) => ({ item: i.id, title: i.title, by: old.get(i.id)!.length - i.length }));
  const broken = all.filter((t) => t.kind !== "overtime");
  const same = (a: Trouble, b: Trouble) => a.item === b.item && a.kind === b.kind && a.supplier === b.supplier;
  const hit = new Set(list_.map((c) => c.item));
  const told = new Set(items.filter((i) => hit.has(i.id)).flatMap((i) => i.suppliers));
  const cut = shortened.reduce((s, x) => s + x.by, 0);
  const title =
    what ??
    (kind === "catchup"
      ? `Win back ${span(cut)} by shortening ${list(shortened.map((s) => s.title))}`
      : cut
        ? `Shorten ${list(shortened.map((s) => s.title))} by ${span(cut)}${shortened.length > 1 ? " in all" : ""}`
        : list_.length
          ? "Move what follows, shorten nothing"
          : "The free time in the plan takes it up");
  return {
    id: kind,
    kind,
    title,
    items,
    changes: list_,
    shortened,
    broken,
    overtime: all.filter((t) => t.kind === "overtime"),
    saved: pushed.filter((t) => !all.some((x) => same(x, t))),
    suppliers: p.day.suppliers.filter((s) => told.has(s.id)).map((s) => s.id),
    finish: Math.max(0, ...items.filter(active).map(end)),
    recommended: false,
  };
}

/** Puts `later` after `first`, where the plan had it the other way round. */
function swapped(items: Item[], first: Item, later: Item): Item[] {
  const f = first.links.find((l) => l.id === later.id)!;
  return items.map((i) => {
    if (i.id === first.id) return { ...i, links: [...i.links.filter((l) => l !== f), ...later.links.filter((l) => l.kind === "after" && !i.links.some((x) => x.id === l.id))] };
    if (i.id === later.id) return { ...i, links: [...i.links, { id: first.id, kind: "after" as const, gap: 0 }] };
    if (i.links.some((l) => l.id === first.id && l.kind === "after") && !i.links.some((l) => l.id === later.id)) return { ...i, links: [...i.links, { id: later.id, kind: "after" as const, gap: 0 }] };
    return i;
  });
}

const shape = (items: Item[]) => items.map((i) => `${i.id}:${i.start}:${i.length}:${i.state}`).join("|");
const badness = (o: Option) => o.broken.reduce((s, t) => s + t.by, 0);

/** The ways to go on with the day after a delay, the recommended one first. */
export function replan(day: Day, delays: Delay[]): Option[] {
  order(day.items);
  const p = problem(day, delays);
  const pushed = limits(p, pushAll(p));
  const steady = best(p, COST.late);
  const out = [describe(p, "steady", steady.items, pushed)];
  const quick = best(p, COST.lateCatchUp);
  out.push(describe(p, "catchup", quick.items, pushed));

  // Would a different order spare something? Only ask around items that can't move.
  const strained = out[0].broken.length > 0 || out[0].shortened.length > 0;
  if (strained) {
    let top: { o: Option; cost: number } | null = null;
    for (const first of p.items) {
      if (!open(first) || !first.fixed || first.state === "running") continue;
      for (const l of first.links) {
        const later = p.items.find((i) => i.id === l.id);
        if (l.kind !== "after" || !later || later.state || later.fixed || p.atLeast.has(later.id)) continue;
        const items = swapped(p.items, first, later);
        const q: Problem = { ...p, items: items.map((i) => (i.id === later.id ? { ...i } : i)) };
        // The later one can't start before the fixed one has ended.
        q.notBefore = new Map(p.notBefore).set(later.id, Math.max(p.notBefore.get(later.id) ?? 0, end(first)));
        let r;
        try {
          order(items);
          r = best(q, COST.late);
        } catch {
          continue;
        }
        if (r.cost < steady.cost - 5 && (!top || r.cost < top.cost)) {
          const o = describe({ ...q, items: p.items }, "swap", r.items, pushed, `Do ${later.title} after ${first.title}`);
          top = { o, cost: r.cost };
        }
      }
    }
    if (top) out.push(top.o);
  }
  if (Math.min(...out.map(badness)) > 0 || out[0].shortened.some((s) => day.items.find((i) => i.id === s.item)!.ease === 3)) {
    let top: Option | null = null;
    for (const gone of p.items) {
      if (!gone.optional || !open(gone) || gone.state === "running" || p.atLeast.has(gone.id)) continue;
      const items = bridge(p.items, gone);
      const nb = new Map(p.notBefore);
      nb.delete(gone.id);
      const o = describe(p, "skip", best({ ...p, items, notBefore: nb }, COST.late).items, pushed, `Skip ${gone.title}`);
      if (badness(o) < badness(out[0]) && (!top || badness(o) < badness(top))) top = o;
    }
    if (top) out.push(top);
  }

  const seen = new Set<string>();
  const kept = out.filter((o) => !seen.has(shape(o.items)) && seen.add(shape(o.items)));
  const least = Math.min(...kept.map(badness));
  const pick = kept.find((o) => badness(o) === least)!;
  return kept.map((o) => ({ ...o, recommended: o === pick })).sort((a, b) => Number(b.recommended) - Number(a.recommended));
}

/** Leaves an item out, and lets what waited for it wait for what it waited for. */
export function bridge(items: Item[], gone: Item): Item[] {
  return items.map((i) => {
    if (i.id === gone.id) return { ...i, state: "skipped" as const };
    if (!i.links.some((l) => l.id === gone.id)) return i;
    const rest = i.links.filter((l) => l.id !== gone.id);
    return { ...i, links: [...rest, ...gone.links.filter((l) => l.kind === "after" && !rest.some((r) => r.id === l.id))] };
  });
}

/** What is going on, and what comes next, for the big card on the planner's phone. */
export function now(items: Item[], time: Minutes): { running: Item[]; next: Item | null } {
  const live = items.filter(open).sort((a, b) => a.start - b.start || a.length - b.length);
  const running = live.filter((i) => i.state === "running" || (i.start <= time && end(i) > time));
  return { running, next: live.find((i) => !running.includes(i) && i.start > time) ?? null };
}
