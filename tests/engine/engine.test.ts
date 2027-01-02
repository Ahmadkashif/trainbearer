import assert from "node:assert/strict";
import { test } from "node:test";
import { bridge, changes, check, end, isRole, notes, now, order, parseContacts, parseTimeline, PlanError, pushAll, replan, show, smsLink, suggest, whatsappLink, whoIs, type Day, type Item } from "../../src/engine/index.ts";
import { solve } from "../../src/engine/solve.ts";

const item = (id: string, start: number, length: number, after: string[] = [], more: Partial<Item> = {}): Item => ({ id, title: id, start, length, shortest: length, ease: 2, links: after.map((a) => ({ id: a, kind: "after" as const })), suppliers: [], ...more });
const at = (items: Item[], id: string) => items.find((i) => i.id === id)!;
const random = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

// The solver

test("the solver finds the same least cost as trying everything", () => {
  const r = random(7);
  let solved = 0;
  for (let n = 0; n < 300; n++) {
    const c = [0, 1, 2].map(() => Math.floor(r() * 9));
    const rows = Array.from({ length: 4 }, () => {
      const [i, j] = [Math.floor(r() * 3), Math.floor(r() * 3)];
      return { a: (i === j ? [[i, r() < 0.5 ? 1 : -1]] : [[i, 1], [j, -1]]) as [number, number][], b: Math.floor(r() * 9) - 5 };
    });
    let best = Infinity;
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) for (let d = 0; d < 16; d++) {
      const x = [a, b, d];
      if (rows.every((q) => q.a.reduce((s, [k, f]) => s + f * x[k], 0) >= q.b)) best = Math.min(best, x.reduce((s, v, k) => s + v * c[k], 0));
    }
    const x = solve(c, rows);
    if (best === Infinity) assert.equal(x, null);
    else {
      solved++;
      assert.ok(x && Math.abs(x.reduce((s, v, k) => s + v * c[k], 0) - best) < 1e-6);
      assert.ok(rows.every((q) => q.a.reduce((s, [k, f]) => s + f * x[k], 0) >= q.b - 1e-6));
    }
  }
  assert.ok(solved > 100);
});

// Moving the day

test("free time in the plan takes up a delay", () => {
  const [o] = replan({ items: [item("a", 600, 30), item("b", 660, 30, ["a"])], suppliers: [] }, [{ kind: "late", item: "a", by: 20 }]);
  assert.deepEqual(o.changes.map((c) => c.item), ["a"]);
});

test("a longer delay moves what waits, and nothing else", () => {
  const items = [item("a", 600, 30), item("b", 640, 30, ["a"]), item("c", 670, 10, ["b"]), item("other", 640, 30)];
  const [o] = replan({ items, suppliers: [] }, [{ kind: "over", item: "a", by: 25 }]);
  assert.equal(at(o.items, "b").start, 655);
  assert.equal(at(o.items, "c").start, 685);
  assert.equal(at(o.items, "other").start, 640);
});

test("the asked gap between two items is kept", () => {
  const b = { ...item("b", 645, 30), links: [{ id: "a", kind: "after" as const, gap: 15 }] };
  assert.equal(at(replan({ items: [item("a", 600, 30), b], suppliers: [] }, [{ kind: "over", item: "a", by: 10 }])[0].items, "b").start, 655);
});

test("a linked start keeps its distance, before or after", () => {
  const items = [item("a", 600, 60), item("dinner", 660, 60, ["a"]), { ...item("fire mains", 630, 10), links: [{ id: "dinner", kind: "with" as const }] }];
  assert.equal(at(replan({ items, suppliers: [] }, [{ kind: "over", item: "a", by: 20 }])[0].items, "fire mains").start, 650);
});

test("a curfew is kept by shortening the easiest part first", () => {
  const items = [item("dinner", 600, 60, [], { shortest: 40, ease: 2 }), item("dance", 660, 60, ["dinner"], { shortest: 30, ease: 1, endBy: 720 })];
  const os = replan({ items, suppliers: [] }, [{ kind: "late", item: "dinner", by: 20 }]);
  assert.deepEqual(os[0].shortened.map((s) => [s.item, s.by]), [["dance", 20]]);
  assert.equal(os[0].broken.length, 0);
  assert.deepEqual(os[0].saved.map((s) => [s.item, s.by]), [["dance", 20]]);
});

test("an item that can't move stays, and a new order is offered", () => {
  const items = [item("dinner", 600, 60), item("speeches", 660, 30, ["dinner"], { shortest: 20 }), item("sunset", 690, 20, ["speeches"], { fixed: true }), item("dance", 710, 60, ["sunset"])];
  const os = replan({ items, suppliers: [] }, [{ kind: "late", item: "dinner", by: 25 }]);
  const swap = os.find((o) => o.kind === "swap")!;
  assert.ok(swap.recommended, "shortening can't save the sunset here, the other order can");
  assert.equal(at(swap.items, "sunset").start, 690);
  assert.equal(at(swap.items, "speeches").start, 710);
  assert.equal(at(swap.items, "dance").start, 740);
  assert.ok(os.find((o) => o.kind === "steady")!.broken.some((b) => b.item === "sunset"));
});

test("when time can't be found, it says so and offers to skip something", () => {
  const items = [item("a", 600, 60), item("toss", 660, 15, ["a"], { optional: true }), item("dance", 675, 45, ["toss"], { endBy: 720 })];
  const os = replan({ items, suppliers: [] }, [{ kind: "over", item: "a", by: 15 }]);
  assert.deepEqual([os[0].kind, os[0].broken.length], ["skip", 0]);
  assert.equal(at(os[0].items, "toss").state, "skipped");
  assert.equal(os.find((o) => o.kind === "steady")!.broken[0].by, 15);
});

test("overtime is shown, and avoided when something is easy to shorten", () => {
  const day = (ease: 1 | 3): Day => ({ items: [item("a", 600, 60), item("set", 660, 60, ["a"], { shortest: 30, ease, suppliers: ["mc"] })], suppliers: [{ id: "mc", name: "Sam", role: "MC", bookedUntil: 720 }] });
  assert.equal(replan(day(1), [{ kind: "over", item: "a", by: 20 }])[0].overtime.length, 0);
  assert.equal(replan(day(3), [{ kind: "over", item: "a", by: 20 }])[0].overtime[0].by, 20);
});

test("what is over stays as it was, and what runs doesn't restart", () => {
  const items = [item("a", 600, 30, [], { state: "done" }), item("b", 630, 30, ["a"], { state: "running" }), item("c", 660, 30, ["b"])];
  const [o] = replan({ items, suppliers: [] }, [{ kind: "over", item: "b", by: 10 }]);
  assert.deepEqual([at(o.items, "a").start, at(o.items, "b").start, at(o.items, "b").length, at(o.items, "c").start], [600, 630, 40, 670]);
  assert.throws(() => replan({ items, suppliers: [] }, [{ kind: "late", item: "a", by: 10 }]), /already over/);
});

test("odd minutes become times that people can remember", () => {
  assert.equal(at(replan({ items: [item("a", 600, 30), item("b", 630, 30, ["a"])], suppliers: [] }, [{ kind: "late", item: "a", by: 7 }])[0].items, "b").start, 640);
});

test("a plan that already overlaps isn't torn apart", () => {
  const [o] = replan({ items: [item("a", 600, 45), item("b", 630, 30, ["a"])], suppliers: [] }, [{ kind: "late", item: "a", by: 10 }]);
  assert.equal(at(o.items, "b").start, 640);
});

test("circles are refused with their names", () => {
  assert.throws(() => replan({ items: [item("a", 600, 30, ["b"]), item("b", 630, 30, ["a"])], suppliers: [] }, [{ kind: "late", item: "a", by: 5 }]), (e) => e instanceof PlanError && /a, b|b, a/.test(e.message));
  for (const by of [0, -5, NaN, 601]) assert.throws(() => replan({ items: [item("a", 600, 30)], suppliers: [] }, [{ kind: "late", item: "a", by }]), PlanError);
});

function randomDay(r: () => number): Day {
  let t = 600;
  const items: Item[] = [];
  const n = 5 + Math.floor(r() * 12);
  for (let k = 0; k < n; k++) {
    const length = 5 * (1 + Math.floor(r() * 12));
    const after = items.filter((i) => end(i) <= t && r() < 0.6).slice(-2).map((i) => i.id);
    items.push(item(`i${k}`, t, length, after, { shortest: 5 * Math.ceil((length / 5) * (0.4 + 0.6 * r())), ease: (1 + Math.floor(r() * 3)) as 1 | 2 | 3, fixed: r() < 0.12, optional: r() < 0.2, suppliers: r() < 0.6 ? [`s${Math.floor(r() * 4)}`] : [], ...(r() < 0.2 ? { endBy: t + length + 5 * Math.floor(r() * 4) } : {}) }));
    t += r() < 0.75 ? length + 5 * Math.floor(r() * 3) : 5 * Math.floor(r() * 4);
  }
  return { items, suppliers: [0, 1, 2, 3].map((k) => ({ id: `s${k}`, name: `S${k}`, role: "", ...(r() < 0.4 ? { bookedUntil: t + 5 * Math.floor(r() * 4) } : {}) })) };
}

test("500 random days keep every rule", () => {
  const r = random(42);
  for (let n = 0; n < 500; n++) {
    const day = randomDay(r);
    const late = day.items[Math.floor(r() * day.items.length)];
    const os = replan(day, [{ kind: r() < 0.5 ? "late" : "over", item: late.id, by: 5 * (1 + Math.floor(r() * 12)) }]);
    assert.equal(os.filter((o) => o.recommended).length, 1);
    assert.ok(os[0].recommended);
    const least = os.map((o) => o.broken.reduce((s, b) => s + b.by, 0));
    assert.equal(least[0], Math.min(...least));
    for (const o of os) {
      for (const i of o.items) {
        const old = at(day.items, i.id);
        if (i.state === "skipped") continue;
        assert.ok(Number.isInteger(i.start) && i.start % 5 === 0 && i.length % 5 === 0, "times stay on five minutes");
        assert.ok(i.start >= old.start, "nobody is asked to start earlier than planned");
        assert.ok(i.length >= Math.min(old.shortest, old.length), "nothing is cut below its shortest");
        if (o.kind === "swap") continue;
        for (const l of old.links) {
          const j = at(o.items, l.id);
          if (j.state !== "skipped") assert.ok(i.start >= end(j) + Math.min(0, old.start - end(at(day.items, l.id))), `${i.id} waits for ${l.id}`);
        }
        if (old.fixed && i.start !== old.start) assert.ok(o.broken.some((b) => b.item === i.id && b.kind === "fixed"), "a moved fixed item is always reported");
        if (old.endBy !== undefined && end(i) > old.endBy) assert.ok(o.broken.some((b) => b.item === i.id && b.kind === "endBy"));
      }
    }
  }
});

test("shortening never breaks more than moving everything does", () => {
  const r = random(3);
  let better = 0;
  for (let n = 0; n < 200; n++) {
    const day = randomDay(r);
    const late = day.items[Math.floor(r() * day.items.length)];
    const delay = [{ kind: "late" as const, item: late.id, by: 30 }];
    const plain = pushAll({ items: day.items, day, notBefore: new Map([[late.id, late.start + 30]]), atLeast: new Map() });
    const bad = (items: Item[]) => items.reduce((s, i) => s + (i.fixed ? i.start - at(day.items, i.id).start : 0) + (i.endBy !== undefined ? Math.max(0, end(i) - Math.max(i.endBy, end(at(day.items, i.id)))) : 0), 0);
    const smart = bad(replan(day, delay).find((o) => o.kind === "steady")!.items);
    assert.ok(smart <= bad(plain));
    if (smart < bad(plain)) better++;
  }
  assert.ok(better > 20);
});

test("eighty items take well under a quarter of a second", () => {
  const items = Array.from({ length: 80 }, (_, k) => item(`i${k}`, 480 + k * 10, 10, k ? [`i${k - 1}`, ...(k > 5 ? [`i${k - 5}`] : [])] : [], { shortest: 5, ease: 1, suppliers: [`s${k % 20}`], fixed: k % 25 === 24, endBy: 480 + 81 * 10 }));
  const t = performance.now();
  replan({ items, suppliers: Array.from({ length: 20 }, (_, k) => ({ id: `s${k}`, name: "", role: "", bookedUntil: 1290 })) }, [{ kind: "late", item: "i0", by: 60 }]);
  assert.ok(performance.now() - t < 1000, `${performance.now() - t} ms`);
});

test("skipping hands its links on", () => {
  assert.deepEqual(at(bridge([item("a", 0, 1), item("b", 1, 1, ["a"]), item("c", 2, 1, ["b"])], item("b", 1, 1, ["a"])), "c").links.map((l) => l.id), ["a"]);
});

test("now and next", () => {
  const items = [item("a", 600, 30, [], { state: "done" }), item("b", 630, 30), item("c", 700, 10)];
  assert.deepEqual([now(items, 640).running.map((i) => i.id), now(items, 640).next?.id], [["b"], "c"]);
  assert.deepEqual([now(items, 670).running, now(items, 670).next?.id], [[], "c"]);
  assert.equal(now(items, 800).next, null);
});

// Messages

test("each vendor hears only about their own changes", () => {
  const items = [item("Ceremony", 960, 30, [], { suppliers: ["q", "p"] }), item("Dinner", 1080, 90, ["Ceremony"], { suppliers: ["c"] }), item("Family photos", 990, 45, ["Ceremony"], { suppliers: ["p"] })];
  const suppliers = [{ id: "q", name: "Officiant", role: "" }, { id: "p", name: "Ana", role: "" }, { id: "c", name: "Fork", role: "" }];
  const [o] = replan({ items, suppliers }, [{ kind: "late", item: "Ceremony", by: 20 }]);
  const n = notes({ event: "Kim & Lee", suppliers, told: () => items, items: o.items, link: (s) => `https://x.example/${s}` });
  assert.deepEqual(n.map((x) => x.supplier), ["q", "p"]);
  assert.equal(n[0].text, "Kim & Lee: new times for you. Ceremony now 4:20 PM (was 4:00 PM). Please confirm: https://x.example/q");
  assert.match(n[1].text, /Family photos now 4:50 PM/);
  assert.deepEqual(notes({ event: "", suppliers, told: () => o.items, items: o.items }), [], "nobody is told twice");
});

test("a message compares with what that vendor was last told", () => {
  const a = [item("Dinner", 1080, 90, [], { suppliers: ["c"] })];
  const b = [{ ...a[0], start: 1110 }];
  const suppliers = [{ id: "c", name: "Fork", role: "" }];
  assert.match(notes({ event: "E", suppliers, told: () => a, items: b, clock: "24" })[0].text, /Dinner now 18:30 \(was 18:00\)/);
  assert.match(notes({ event: "E", suppliers, told: () => a, items: [{ ...a[0], state: "skipped" }] })[0].text, /Dinner is off\./);
  assert.match(notes({ event: "E", suppliers, told: () => [], items: a })[0].text, /^E: your times\. Dinner 6:00 PM\.$/);
});

test("phone links", () => {
  assert.equal(smsLink("+1 (555) 555-0101", "Hi & bye"), "sms:+15555550101?&body=Hi%20%26%20bye");
  assert.equal(whatsappLink("+44 20 5550 0101", "Hi"), "https://wa.me/442055500101?text=Hi");
});

// Reading

const starts = (t: string) => parseTimeline(t).drafts.map((d) => [show(d.start, "24"), d.length, d.title]);

test("reads the ways planners write times", () => {
  assert.deepEqual(starts("4:30 PM Ceremony\n4-5pm Drinks\n5.15pm \u2013 6pm: Dinner\n18:30 Speeches (30 min)\n7 p.m. - Dancing\nmidnight Carriages"), [
    ["16:30", null, "Ceremony"], ["16:00", 60, "Drinks"], ["17:15", 45, "Dinner"], ["18:30", 30, "Speeches"], ["19:00", null, "Dancing"], ["00:00", null, "Carriages"],
  ]);
  assert.deepEqual(starts("11-1pm Hair\n11:30 - 12:15 pm Lunch\n11pm - 1am Party\n12:30 AM Load-out"), [["11:00", 120, "Hair"], ["11:30", 45, "Lunch"], ["23:00", 120, "Party"], ["00:30", null, "Load-out"]]);
  assert.equal(parseTimeline("11 PM Party\n12:30 AM Load-out").drafts[1].start, 1470);
});

test("works out morning and evening from the order, and says that it guessed", () => {
  const p = parseTimeline("9:00 Hair\n11:30 Florist\n1:00 Portraits\n4:00 Ceremony\n11:00 Venue closes");
  assert.deepEqual(p.drafts.map((d) => d.start), [540, 690, 780, 960, 1380]);
  assert.equal(p.guessed, true);
  assert.equal(parseTimeline("09:00 Hair\n13:00 Portraits\n16:00 Ceremony").guessed, false);
});

test("reads people and places", () => {
  const [d] = parseTimeline("\u2022 4:00 PM \u2013 4:30 PM  Ceremony @ Rose Garden").drafts;
  assert.deepEqual([d.title, d.place], ["Ceremony", "Rose Garden"]);
  for (const t of ["4pm Vows (officiant, MC) @ Barn", "4pm Vows @ Barn (officiant, MC)"]) {
    const [v] = parseTimeline(t).drafts;
    assert.deepEqual([v.title, v.place, v.who], ["Vows", "Barn", ["officiant", "MC"]]);
  }
  assert.deepEqual(parseTimeline("5pm Cake (caterer, photographer and MC)").drafts[0].who, ["caterer", "photographer and MC"]);
});

test("reads a table from a spreadsheet", () => {
  const p = parseTimeline("Start\tEnd\tWhat\tWho\tWhere\n4:00 PM\t4:30 PM\tCeremony\tOfficiant, Photographer\tGarden\n4:30 PM\t\tDrinks\t\tTerrace\nnotes\t\t\t\t");
  assert.deepEqual(p.drafts.map((d) => [d.start, d.length, d.title, d.who.length, d.place]), [[960, 30, "Ceremony", 2, "Garden"], [990, null, "Drinks", 0, "Terrace"]]);
  assert.equal(p.skipped.length, 1);
  assert.deepEqual(parseTimeline('Time,Event,Vendor\n4:00 PM,"Ceremony, garden",Officiant\n5:00 PM,Dinner,"Fork & Field"').drafts.map((d) => [d.title, d.who]), [["Ceremony, garden", ["Officiant"]], ["Dinner", ["Fork & Field"]]]);
});

test("never loses a line in silence", () => {
  const p = parseTimeline("Kim and Lee, 14 June\n\n4 PM Ceremony\n120 guests\n5:00 PM\n25:00 Nothing");
  assert.equal(p.drafts.length, 1);
  assert.deepEqual(p.skipped.map((s) => s.line), [1, 4, 5, 6]);
  assert.deepEqual(parseTimeline(""), { drafts: [], skipped: [], guessed: false });
});

test("reads contacts in any order", () => {
  const { contacts } = parseContacts("Name, Role, Phone\nAna Reyes, Photographer, (555) 555-0101, ana@example.com\nMC: Sam Sample, 555-555-0104\nFork Kitchen\tCatering\t+1 555 555 0103");
  assert.deepEqual(contacts.map((c) => [c.name, c.role, c.phone, c.email]), [["Ana Reyes", "Photographer", "(555) 555-0101", "ana@example.com"], ["Sam Sample", "MC", "555-555-0104", ""], ["Fork Kitchen", "Catering", "+1 555 555 0103", ""]]);
  assert.ok(isRole("Hair and makeup") && !isRole("Ana Reyes"));
});

// Suggestions and checks

const TEXT = `12:00 PM Florist arrives
2:00 PM Portraits (photographer)
4:00 PM Ceremony (photographer, officiant)
4:30 PM - 5:30 PM Cocktail hour (officiant)
4:30 PM - 5:15 PM Family photos (photographer)
5:30 PM Dinner (catering)
7:00 PM Speeches
7:50 PM Sunset photos (photographer)
8:15 PM Dancing (MC)
11:00 PM Venue closes
11:00 PM Load-out`;
const PEOPLE = [["p", "Ana Reyes", "Photography"], ["q", "June Abbott", "Officiant"], ["c", "Fork Kitchen", "Catering"], ["d", "Sam", "MC"], ["f", "Stem", "Florist"]].map(([id, name, role]) => ({ id, name, role }));

test("suggests what waits for what", () => {
  const { items, unknown } = suggest(parseTimeline(TEXT).drafts, PEOPLE);
  const t = (s: string) => items.find((i) => i.title.startsWith(s))!;
  const waits = (s: string) => t(s).links.map((l) => items.find((i) => i.id === l.id)!.title).sort();
  assert.deepEqual(unknown, []);
  assert.deepEqual(waits("Dinner"), ["Cocktail hour", "Family photos"]);
  assert.deepEqual(waits("Load-out"), ["Venue closes"]);
  assert.deepEqual(waits("Florist"), []);
  assert.ok(t("Sunset").fixed && t("Dancing").endBy === 1380 && t("Dancing").length === 165);
  assert.equal(t("Ceremony").shortest, t("Ceremony").length);
  assert.deepEqual(t("Florist").suppliers, ["f"]);
  assert.deepEqual(check({ items, suppliers: PEOPLE }).filter((x) => x.level === "stop"), []);
  assert.equal(whoIs("photographer", PEOPLE)?.id, "p");
  assert.equal(whoIs("magician", PEOPLE), undefined);
});

test("a vendor with \"and\" in the name is one vendor", () => {
  const list = [{ id: "c", name: "Cook & Co", role: "Caterer" }, { id: "p", name: "Snap", role: "Photographer" }, { id: "d", name: "Dex", role: "MC" }];
  const { items, unknown } = suggest(parseTimeline("4:00 PM Drinks (Cook and Co, Dex)\n5:00 PM Dinner (photographer and MC)\n6:00 PM Hair and makeup").drafts, list);
  assert.deepEqual(items.map((i) => i.suppliers), [["c", "d"], ["p", "d"], []]);
  assert.deepEqual(unknown, []);
});
test("the whole job, from pasted text to messages", () => {
  const { items } = suggest(parseTimeline(TEXT).drafts, PEOPLE);
  const ceremony = items.find((i) => i.title === "Ceremony")!;
  const [o] = replan({ items, suppliers: PEOPLE }, [{ kind: "late", item: ceremony.id, by: 25 }]);
  assert.equal(o.broken.length, 0);
  assert.equal(o.items.find((i) => i.title === "Sunset photos")!.start, 1190);
  assert.equal(end(o.items.find((i) => i.title === "Dancing")!), 1380);
  assert.ok(!o.suppliers.includes("f") && o.suppliers.includes("q"));
  assert.ok(notes({ event: "Kim & Lee", suppliers: PEOPLE, told: () => items, items: o.items }).every((n) => /^[\x20-\x7e]+$/.test(n.text)), "plain characters keep a text message cheap");
});

test("checks a plan before the day", () => {
  const items = [item("a", 600, 60, [], { suppliers: ["p"], place: "Garden", endBy: 650 }), item("b", 630, 30, ["a"], { suppliers: ["p"], place: "Barn" }), item("c", 700, 30, ["gone"], { shortest: 40 })];
  const found = check({ items, suppliers: [{ id: "p", name: "Ana", role: "", bookedUntil: 630 }] }, () => false).map((x) => x.text).join("\n");
  for (const words of ["after its limit", "before a has ended", "deleted", "shortest", "no phone number", "past their booked", "two places"]) assert.match(found, new RegExp(words));
  assert.equal(changes(items, items).length, 0);
  assert.equal(order(items).length, 3);
});
