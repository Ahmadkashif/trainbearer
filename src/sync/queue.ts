import { replan, type Delay, type Item } from "../engine/index.ts";
import { merge, samePlan, type Clash } from "./merge.ts";

/** The plan as the server has it. */
export interface Doc {
  version: number;
  items: Item[];
  /** Who made this version, for "Sam changed the plan". */
  by?: string;
}

/** One change by the planner. It is kept on the phone until the server has it. */
export interface Op {
  /** Made once on the phone. The server uses it to do each change only once. */
  id: string;
  label: string;
  before: Item[];
  items: Item[];
  /** Suppliers that the server should tell. */
  tell: string[];
  /** Ask again, even when their times are the same. */
  remind?: boolean;
  /** Suppliers told from the planner's own phone, with the times they were given. */
  texted: Record<string, Item[]>;
  /** The delay behind the change, so that it can be worked out again on a newer plan. */
  delay?: Delay;
}

export interface State {
  doc: Doc;
  queue: Op[];
  /** Set when a person has to choose between two plans. Sending waits until then. */
  clash?: { theirs: Doc; clashes: Clash[] };
}

export type Reply =
  | { ok: true; doc: Doc }
  /** The plan moved on since the change was made. */
  | { ok: false; doc: Doc };

export const start = (doc: Doc): State => ({ doc, queue: [] });
/** What the planner sees: the server's plan with the changes that are still waiting. */
export const current = (s: State): Item[] => s.queue.at(-1)?.items ?? s.doc.items;
export const add = (s: State, op: Omit<Op, "before" | "texted" | "tell"> & Partial<Pick<Op, "texted" | "tell">>): State => ({ ...s, queue: [...s.queue, { tell: [], texted: {}, ...op, before: current(s) }] });

/** The change to send now, and the version that it was made on. */
export function next(s: State): { base: number; op: Op } | null {
  return s.clash || !s.queue.length ? null : { base: s.doc.version, op: s.queue[0] };
}

/** News from the server when nothing was sent. Waiting changes are compared when they are sent. */
export const arrived = (s: State, doc: Doc): State => (doc.version > s.doc.version && !s.queue.length && !s.clash ? { ...s, doc } : s);

const gather = (queue: Op[]) => ({
  tell: [...new Set(queue.flatMap((o) => o.tell))],
  remind: queue.some((o) => o.remind),
  texted: Object.assign({}, ...queue.map((o) => o.texted)) as Op["texted"],
  label: queue.map((o) => o.label).join(". ").slice(0, 300),
});

/** Puts all waiting changes on top of a newer plan, as one new change. */
function onto(s: State, doc: Doc, items: Item[], id: string): State {
  return { doc, queue: [{ id, ...gather(s.queue), before: doc.items, items }] };
}

export function replied(s: State, sent: Op, reply: Reply, newId: () => string): State {
  if (s.queue[0]?.id !== sent.id) return s;
  if (reply.ok) {
    const queue = s.queue.slice(1);
    // Someone else's change may have come in after ours. Then the next change must be compared with it.
    if (!queue.length || samePlan(reply.doc.items, sent.items)) return { doc: reply.doc, queue };
    return compare({ ...s, queue }, reply.doc, newId);
  }
  return compare(s, reply.doc, newId);
}

function compare(s: State, theirs: Doc, newId: () => string): State {
  const { items, clashes } = merge(s.queue[0].before, current(s), theirs.items);
  return clashes.length ? { ...s, clash: { theirs, clashes } } : onto(s, theirs, items, newId());
}

export type Choice = "theirs" | "mine" | "again";

/** Can the planner's delay be worked out again on the other person's plan? Only when all that waits is delays. */
export const canRedo = (s: State): boolean => {
  const changes = s.queue.filter((o) => !samePlan(o.before, o.items));
  return !!s.clash && changes.length > 0 && changes.every((o) => o.delay && s.clash!.theirs.items.some((i) => i.id === o.delay!.item && i.state !== "done" && i.state !== "skipped"));
};

/** The planner has chosen. */
export function settle(s: State, choice: Choice, newId: () => string): State {
  if (!s.clash) return s;
  const { theirs } = s.clash;
  if (choice === "mine") return onto(s, theirs, current(s), newId());
  if (choice === "again" && canRedo(s)) {
    let items = theirs.items;
    for (const o of s.queue) if (o.delay) items = replan({ items, suppliers: [] }, [o.delay])[0].items;
    return onto(s, theirs, items, newId());
  }
  // Keep a record of texts that already went out. They can't be taken back.
  const { texted } = gather(s.queue);
  if (!Object.keys(texted).length) return { doc: theirs, queue: [] };
  return { doc: theirs, queue: [{ id: newId(), label: "Texts already sent", before: theirs.items, items: theirs.items, tell: [], texted }] };
}

/** Sends what is waiting, oldest first. Stops without losing anything when the signal goes. */
export async function flush(get: () => State, set: (f: (s: State) => State) => void, send: (base: number, op: Op) => Promise<Reply>, newId: () => string): Promise<"done" | "waiting" | "clash"> {
  for (let tries = 0; tries < 50; tries++) {
    const n = next(get());
    if (!n) return get().clash ? "clash" : "done";
    let reply: Reply;
    try {
      reply = await send(n.base, n.op);
    } catch {
      return "waiting";
    }
    set((s) => replied(s, n.op, reply, newId));
  }
  return "waiting";
}
