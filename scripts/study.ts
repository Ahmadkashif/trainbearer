/** Compares the re-plan with simply moving the rest of the day, on published sample timelines. */
import { writeFileSync } from "node:fs";
import { end, parseTimeline, pushAll, replan, suggest, type Item } from "../src/engine/index.ts";
import { TIMELINES } from "./timelines.ts";

const ROLES = ["hair", "photographer", "transport", "musicians", "venue", "officiant", "caterer", "dj", "florist"];
const suppliers = ROLES.map((r) => ({ id: r, name: r, role: r }));
const total = { cases: 0, shiftBroke: 0, planBroke: 0, bufferBroke: 0, bufferOver: 0, bufferTold: 0, bufferMoved: 0, shiftOver: 0, planOver: 0, shiftTold: 0, planTold: 0, shiftMoved: 0, planMoved: 0, cut: 0, ms: 0 };
const each = [];

for (const t of TIMELINES) {
  const read = parseTimeline(t.text);
  if (read.skipped.length) throw new Error(JSON.stringify(read.skipped));
  const { items, unknown } = suggest(read.drafts, suppliers);
  if (unknown.length) throw new Error(unknown.join());
  const row = { name: t.name, from: t.from, items: items.length, cases: 0, shiftBroke: 0, planBroke: 0, shiftTold: 0, planTold: 0 };
  const closes = items.find((i) => i.title === "Venue closes")!.start;
  for (const late of items) {
    // Anything the couple or guests take part in can run late. Arrivals and the closing time are left out.
    if (!/hair|look|photos|ceremony|dinner|speeches|cocktail/i.test(late.title)) continue;
    for (const by of [10, 20, 30, 45]) {
      const t0 = performance.now();
      const plan = replan({ items, suppliers }, [{ kind: "over", item: late.id, by }])[0].items;
      total.ms = Math.max(total.ms, performance.now() - t0);
      // The simple way: this ends later, and everything after it moves by the same amount. The closing time and the clear-up can't.
      const shift = items.map((i): Item => (i === late ? { ...i, length: i.length + by } : i.start >= end(late) && i.start < closes ? { ...i, start: i.start + by } : i));
      // The better simple way: use up free time and respect what waits for what, but shorten nothing.
      const buffer = pushAll({ items, day: { items, suppliers }, notBefore: new Map(), atLeast: new Map([[late.id, late.length + by]]) });
      const over = (x: Item[]) => Math.max(0, ...x.filter((i) => i.start < closes || i.state === "skipped").filter((i) => i.state !== "skipped").map((i) => end(i) - closes));
      const told = (x: Item[]) => new Set(x.filter((i, k) => i.start !== items[k].start || i.length !== items[k].length).flatMap((i) => i.suppliers)).size;
      const moved = (x: Item[]) => x.filter((i, k) => i.start !== items[k].start || i.length !== items[k].length).length;
      total.cases++;
      row.cases++;
      const [a, b] = [over(shift), over(plan)];
      const c = over(buffer);
      if (c) total.bufferBroke++;
      total.bufferOver += c;
      total.bufferTold += told(buffer);
      total.bufferMoved += moved(buffer);
      total.shiftOver += a;
      total.planOver += b;
      if (a) { total.shiftBroke++; row.shiftBroke++; }
      if (b) { total.planBroke++; row.planBroke++; }
      total.shiftTold += told(shift);
      total.planTold += told(plan);
      row.shiftTold += told(shift);
      row.planTold += told(plan);
      total.shiftMoved += moved(shift);
      total.planMoved += moved(plan);
      total.cut += plan.reduce((s, i, k) => s + (i.state === "skipped" ? items[k].length : Math.max(0, items[k].length - i.length)), 0);
    }
  }
  each.push(row);
}
console.log(total, each);
writeFileSync(new URL("../src/engine/study.json", import.meta.url), JSON.stringify({ date: "2026-12-31", total, each }, null, 1));
