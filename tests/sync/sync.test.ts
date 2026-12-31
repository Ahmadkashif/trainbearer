import assert from "node:assert/strict";
import { test } from "node:test";
import { end, replan, type Item } from "../../src/engine/index.ts";
import { add, arrived, canRedo, current, flush, merge, samePlan, settle, start, type Doc, type Op, type Reply, type State } from "../../src/sync/index.ts";

const item = (id: string, at: number, length: number, after: string[] = [], more: Partial<Item> = {}): Item => ({ id, title: id, start: at, length, shortest: length, ease: 2, links: after.map((a) => ({ id: a, kind: "after" as const })), suppliers: [id], ...more });
const DAY = [item("Ceremony", 960, 30), item("Drinks", 990, 60, ["Ceremony"], { shortest: 30, ease: 1 }), item("Dinner", 1050, 90, ["Drinks"]), item("Florist", 900, 30), item("Shuttle", 1380, 30)];
const edit = (items: Item[], id: string, more: Partial<Item>) => items.map((i) => (i.id === id ? { ...i, ...more } : i));
let n = 0;
const newId = () => `op${n++}`;

/** Does what the real server must do: each change once, and only on the version it was made on. */
class Server {
  doc: Doc = { version: 1, items: DAY };
  applied = new Set<string>();
  told: string[] = [];
  /** "before": the request is lost. "after": the work is done but the answer is lost. */
  drop: () => "before" | "after" | null = () => null;
  send = async (base: number, op: Op): Promise<Reply> => {
    const drop = this.drop();
    if (drop === "before") throw new Error("offline");
    const reply = this.handle(base, op);
    if (drop === "after") throw new Error("offline");
    return structuredClone(reply);
  };
  handle(base: number, op: Op): Reply {
    if (this.applied.has(op.id)) return { ok: true, doc: this.doc };
    if (!samePlan(op.before, op.items)) {
      if (base !== this.doc.version) return { ok: false, doc: this.doc };
      this.doc = { version: this.doc.version + 1, items: op.items };
    }
    this.applied.add(op.id);
    this.told.push(...op.tell.map((s) => `${op.id} ${s}`));
    return { ok: true, doc: this.doc };
  }
}
class Phone {
  state: State;
  server: Server;
  constructor(server: Server) { this.server = server; this.state = start(server.doc); }
  change(label: string, items: Item[], more: Partial<Op> = {}) { this.state = add(this.state, { id: newId(), label, items, ...more }); }
  sync() { return flush(() => this.state, (f) => { this.state = JSON.parse(JSON.stringify(f(this.state))); }, this.server.send, newId); }
}

test("a change made offline waits, shows at once and is saved when the signal is back", async () => {
  const server = new Server();
  const p = new Phone(server);
  server.drop = () => "before";
  p.change("Florist moved", edit(DAY, "Florist", { start: 905 }), { tell: ["Florist"] });
  p.change("Florist moved again", edit(current(p.state), "Florist", { start: 910 }));
  assert.equal(await p.sync(), "waiting");
  assert.equal(current(p.state).find((i) => i.id === "Florist")!.start, 910);
  server.drop = () => null;
  assert.equal(await p.sync(), "done");
  assert.deepEqual([server.doc.version, server.doc.items.find((i) => i.id === "Florist")!.start, server.told.length], [3, 910, 1]);
  assert.equal(p.state.queue.length, 0);
});

test("a lost answer does not tell a supplier twice", async () => {
  const server = new Server();
  const p = new Phone(server);
  let first = true;
  server.drop = () => (first ? ((first = false), "after") : null);
  p.change("x", edit(DAY, "Dinner", { start: 1060 }), { tell: ["Dinner"] });
  assert.equal(await p.sync(), "waiting");
  assert.equal(await p.sync(), "done");
  assert.deepEqual([server.told.length, server.doc.version], [1, 2]);
});

test("changes that don't touch each other are both kept", async () => {
  const server = new Server();
  const [a, b] = [new Phone(server), new Phone(server)];
  a.change("a", edit(DAY, "Florist", { place: "Barn" }));
  b.change("b", edit(DAY, "Shuttle", { start: 1395 }), { tell: ["Shuttle"] });
  await a.sync();
  assert.equal(await b.sync(), "done");
  assert.deepEqual([server.doc.items.find((i) => i.id === "Florist")!.place, server.doc.items.find((i) => i.id === "Shuttle")!.start], ["Barn", 1395]);
  assert.equal(server.told.length, 1);
  a.state = arrived(a.state, server.doc);
  assert.ok(samePlan(current(a.state), current(b.state)));
});

test("different parts of one item are both kept", () => {
  const m = merge(DAY, edit(DAY, "Dinner", { title: "Supper" }), edit(DAY, "Dinner", { suppliers: ["Dinner", "Bar"] }));
  assert.deepEqual([m.clashes, m.items.find((i) => i.id === "Dinner")!.title, m.items.find((i) => i.id === "Dinner")!.suppliers.length], [[], "Supper", 2]);
});

test("the same time changed by two people is a question, and nothing is sent until it is answered", async () => {
  const server = new Server();
  const [a, b] = [new Phone(server), new Phone(server)];
  const late = (by: number) => ({ kind: "late" as const, item: "Ceremony", by });
  const plan = (by: number) => replan({ items: DAY, suppliers: [] }, [late(by)])[0].items;
  a.change("10 late", plan(10), { delay: late(10) });
  b.change("30 late", plan(30), { delay: late(30), tell: ["Ceremony"] });
  await a.sync();
  assert.equal(await b.sync(), "clash");
  assert.match(b.state.clash!.clashes[0].why, /both changed the time of Ceremony/);
  assert.equal(server.told.length, 0);
  assert.equal(await b.sync(), "clash");

  const answer = async (choice: "mine" | "theirs" | "again") => {
    const s = new Server();
    s.doc = structuredClone(server.doc);
    const p = new Phone(s);
    p.state = settle(b.state, choice, newId);
    assert.equal(await p.sync(), "done");
    return s;
  };
  const start_ = (s: Server) => s.doc.items.find((i) => i.id === "Ceremony")!.start;
  assert.equal(start_(await answer("mine")), 990);
  assert.equal(start_(await answer("theirs")), 970);
  assert.ok(canRedo(b.state));
  assert.equal(start_(await answer("again")), 1000, "30 more minutes on top of the other plan");
  assert.equal((await answer("theirs")).told.length, 0);
});

test("two changes that are fine alone but don't fit together are a question", () => {
  const base = edit(DAY, "Drinks", { start: 1000, length: 50 });
  const m = merge(base, edit(base, "Ceremony", { length: 40 }), edit(base, "Drinks", { start: 990 }));
  assert.deepEqual(m.clashes.map((c) => c.why), ["Together, your changes leave no room for Drinks"]);
});

test("deleting and changing the same item is a question, deleting an untouched one is not", () => {
  const less = DAY.filter((i) => i.id !== "Drinks").map((i) => ({ ...i, links: i.links.filter((l) => l.id !== "Drinks") }));
  assert.equal(merge(DAY, less, edit(DAY, "Drinks", { title: "Bar" })).clashes.length, 1);
  const m = merge(DAY, less, edit(DAY, "Shuttle", { start: 1400 }));
  assert.deepEqual([m.clashes, m.items.length], [[], 4]);
  assert.ok(m.items.every((i) => i.links.every((l) => l.id !== "Drinks")));
});

test("links that would make a circle are a question", () => {
  const link = (id: string, to: string) => edit(DAY, id, { links: [{ id: to, kind: "after" }] });
  assert.ok(merge(DAY, link("Florist", "Shuttle"), link("Shuttle", "Florist")).clashes.some((c) => /circle/.test(c.why)));
});

test("a text that already went out is remembered, whatever is chosen", async () => {
  const server = new Server();
  const [a, b] = [new Phone(server), new Phone(server)];
  a.change("a", edit(DAY, "Dinner", { start: 1055 }));
  const mine = edit(DAY, "Dinner", { start: 1070 });
  b.change("b", mine, { texted: { Dinner: [mine[2]] } });
  await a.sync();
  assert.equal(await b.sync(), "clash");
  const s = settle(b.state, "theirs", newId);
  assert.equal(s.queue[0].texted.Dinner[0].start, 1070);
  assert.ok(samePlan(current(s), server.doc.items));
});

test("three phones with bad signal end on the same plan, and every supplier is told once for each change", async () => {
  let seed = 11;
  const r = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let clashes = 0;
  for (let round = 0; round < 60; round++) {
    const server = new Server();
    const phones = [0, 1, 2].map(() => new Phone(server));
    server.drop = () => (r() < 0.25 ? "before" : r() < 0.25 ? "after" : null);
    for (let k = 0; k < 30; k++) {
      const p = phones[Math.floor(r() * 3)];
      if (p.state.clash) { clashes++; p.state = settle(p.state, (["mine", "theirs", "again"] as const)[Math.floor(r() * 3)], newId); }
      const items = current(p.state);
      const i = items[Math.floor(r() * items.length)];
      if (r() < 0.6) p.change("late", r() < 0.5 ? edit(items, i.id, { place: `P${k}` }) : replan({ items, suppliers: [] }, [{ kind: "over", item: i.id, by: 5 }])[0].items, { tell: [i.id] });
      if (r() < 0.6) await p.sync();
      else p.state = arrived(p.state, structuredClone(server.doc));
    }
    server.drop = () => null;
    for (let k = 0; k < 9; k++) for (const p of phones) { if (p.state.clash) p.state = settle(p.state, "mine", newId); await p.sync(); }
    for (const p of phones) { p.state = arrived(p.state, server.doc); assert.equal(p.state.queue.length, 0); assert.ok(samePlan(current(p.state), server.doc.items)); }
    assert.equal(new Set(server.told).size, server.told.length);
    assert.ok(server.doc.items.every((i) => end(i) > i.start));
  }
  assert.ok(clashes > 20, `${clashes} questions were asked and answered`);
});
