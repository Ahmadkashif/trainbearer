import { isRole, type Draft } from "./parse.ts";
import type { Item, Link, Supplier } from "./types.ts";

type Stream = "main" | "setup" | "strike" | "limit";

interface Kind {
  match: RegExp;
  stream?: Stream;
  /** Share of its length that it can be cut to. */
  least?: number;
  ease?: 1 | 2 | 3;
  fixed?: boolean;
  optional?: boolean;
  usual?: number;
}

/** First match wins. These are starting points that the planner sees and changes, not rules. */
const KINDS: Kind[] = [
  { match: /\b(music off|curfew|music ends?|band ends?|dj ends?|venue closes?|last (song|dance)|carriages|sound off)\b/i, stream: "limit", usual: 0, least: 1, ease: 3 },
  { match: /\b(strike|load[- ]?out|pack[- ]?down|breakdown|clean[- ]?up|collection|tear[- ]?down)\b/i, stream: "strike", usual: 60, least: 1, ease: 3 },
  { match: /\b(sunset|golden hour|sunrise|dusk|fireworks|sparklers?)\b/i, fixed: true, usual: 20, least: 1, ease: 3 },
  { match: /\b(hair|make-?up)\b/i, stream: "setup", usual: 120, least: 1, ease: 3 },
  { match: /\b(arrives?|arrival|load[- ]?in|set[- ]?up|setup|install|deliver(y|ies|ed)?|access|sound ?check|rehearsal)\b(?!.*\bguests?\b)/i, stream: "setup", usual: 30, least: 1, ease: 3 },
  { match: /\b(first dance|parent dances?|father|mother)\b/i, usual: 10, least: 1, ease: 3 },
  { match: /\b(bouquet|garter|receiving line|group (shot|photo)|games?|photo ?booth)\b/i, usual: 15, least: 0.7, ease: 1, optional: true },
  { match: /\bcak(e|ing)\b/i, usual: 10, least: 0.5, ease: 2 },
  { match: /\b(cocktail|drinks|reception drinks|canap|aperitif|mingl)/i, usual: 60, least: 0.5, ease: 1 },
  { match: /\b(photos?|portraits?|photography|first look|formals)\b/i, usual: 45, least: 0.6, ease: 2 },
  { match: /\b(speech|speeches|toasts?)\b/i, usual: 30, least: 0.6, ease: 2 },
  { match: /\b(ceremony|vows|nikah|chuppah|mass|service|processional)\b/i, usual: 30, least: 1, ease: 3 },
  { match: /\b(dinner|meal|breakfast|lunch|buffet|starters?|mains?|dessert)\b/i, usual: 90, least: 0.75, ease: 2 },
  { match: /\b(danc(e|ing)|party|band|dj|disco|set)\b/i, usual: 300, least: 0.5, ease: 1 },
  { match: /\b(travel|transfer|shuttle|bus|drive)\b/i, usual: 20, least: 1, ease: 3 },
  { match: /\b(entrance|introductions?|seated|guests)\b/i, usual: 15, least: 0.7, ease: 2 },
];

const kindOf = (title: string): Kind => KINDS.find((k) => k.match.test(title)) ?? { match: /./, usual: 15, least: 1, ease: 2 };
const five = (x: number) => Math.round(x / 5) * 5;

const key = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]/g, "").replace(/ +/g, " ").trim();
const same = (a: string, b: string) => key(a) === key(b);

/** Finds the supplier that a name in the timeline means: "photographer" is Ana Reyes, Photography. */
export function whoIs(name: string, suppliers: Supplier[]): Supplier | undefined {
  const n = key(name);
  if (!n) return undefined;
  const stem = (s: string) => key(s).split(" ").map((w) => w.slice(0, 5));
  return (
    suppliers.find((s) => key(s.name) === n || key(s.role) === n) ??
    suppliers.find((s) => key(s.name).split(" ")[0] === n) ??
    suppliers.find((s) => s.role && stem(s.role).some((w) => w.length > 1 && stem(name).includes(w)))
  );
}

/** Turns a plain timeline into one that knows what waits for what. */
export function suggest(drafts: Draft[], suppliers: Supplier[], id: (n: number) => string = (n) => `i${n}`): { items: Item[]; unknown: string[] } {
  const sorted = drafts.map((d, k) => ({ ...d, k })).sort((a, b) => a.start - b.start || a.k - b.k);
  const unknown = new Set<string>();
  const items: (Item & { stream: Stream })[] = sorted.map((d, n) => {
    const kind = kindOf(d.title);
    const stream = kind.stream ?? "main";
    const following = sorted.slice(n + 1).find((x) => x.start > d.start && [stream, ...(stream === "main" ? ["limit"] : [])].includes(kindOf(x.title).stream ?? "main"));
    const guess = Math.min(kind.usual ?? 15, following && stream !== "setup" ? following.start - d.start : Infinity);
    const length = d.length ?? guess;
    // "Cook and Co" is one supplier when the list says so. "Photographer and MC" is two.
    const who = d.who
      .flatMap((w) => (suppliers.some((s) => same(s.name, w) || same(s.role ?? "", w)) ? [w] : w.split(/\s*(?:&|\band\b)\s*/i).filter(Boolean)))
      .map((w) => ({ w, s: whoIs(w, suppliers) }));
    who.filter((x) => !x.s).forEach((x) => unknown.add(x.w));
    const named = suppliers.filter((s) => d.title.toLowerCase().includes(s.name.toLowerCase()) || (stream === "setup" && whoIs(d.title.split(" ")[0], [s]) !== undefined));
    return {
      id: id(n),
      title: d.title,
      start: d.start,
      length,
      shortest: Math.min(length, Math.max(0, five(length * (kind.least ?? 1)))),
      ease: kind.ease ?? 2,
      ...(kind.fixed ? { fixed: true } : {}),
      ...(kind.optional ? { optional: true } : {}),
      ...(stream === "limit" ? { endBy: d.start + length } : {}),
      links: [],
      suppliers: [...new Set([...who.flatMap((x) => (x.s ? [x.s.id] : [])), ...named.map((s) => s.id)])],
      ...(d.place ? { place: d.place } : {}),
      stream,
    };
  });
  const stop = (i: Item) => i.start + i.length;
  const direct = (i: Item, from: typeof items) => {
    const before = from.filter((j) => j.id !== i.id && stop(j) <= i.start && (stop(j) < i.start || j.start < i.start || items.indexOf(j as never) < items.indexOf(i as never)));
    // Leave out what another one already waits for.
    return before.filter((j) => !before.some((k) => k !== j && k.start >= stop(j) && (k.start > j.start || items.indexOf(k) > items.indexOf(j))));
  };
  const limit = items.filter((i) => i.stream === "limit");
  for (const i of items) {
    const from =
      i.stream === "setup"
        ? items.filter((j) => j.stream === "setup" && j.suppliers.some((s) => i.suppliers.includes(s)))
        : i.stream === "strike"
          ? items.filter((j) => j.stream !== "setup")
          : items.filter((j) => j.stream !== "strike" && j.stream !== "limit");
    i.links = direct(i, from).map((j): Link => ({ id: j.id, kind: "after" }));
    // Everything in the main part of the day must be over when the venue closes.
    const last = limit.find((l) => l.start >= stop(i));
    if (i.stream === "main" && last) i.endBy = last.start;
  }
  return { items: items.map(({ stream: _, ...i }) => i), unknown: [...unknown] };
}

export { isRole };
