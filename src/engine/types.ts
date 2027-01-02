/** Minutes after midnight at the start of the wedding day. 1:15 the next morning is 1515. */
export type Minutes = number;

export interface Supplier {
  id: string;
  name: string;
  role: string;
  /** When their booked hours end. Going past it costs overtime. */
  bookedUntil?: Minutes;
}

/** "after": starts once the other has ended. "with": always keeps the same distance from the other's start. */
export interface Link {
  id: string;
  kind: "after" | "with";
  /** For "after": minutes that must stay free between the two, such as a walk or a change of clothes. */
  gap?: number;
}

export interface Item {
  id: string;
  title: string;
  start: Minutes;
  length: number;
  /** The least time this can be done in. Equal to `length` when it can't be shortened. */
  shortest: number;
  /** 1: shorten this first. 2: if needed. 3: only as a last resort. */
  ease: 1 | 2 | 3;
  /** The start can't move, as with sunset photos or a registrar's slot. */
  fixed?: boolean;
  /** Must be over by this time, as when the venue closes. */
  endBy?: Minutes;
  /** The day still works without it. */
  optional?: boolean;
  links: Link[];
  suppliers: string[];
  place?: string;
  state?: "planned" | "running" | "done" | "skipped";
}

export interface Day {
  items: Item[];
  suppliers: Supplier[];
}

/** Something that happened. All of them come down to "this starts later" or "this ends later". */
export type Delay =
  | { kind: "late"; item: string; by: number }
  | { kind: "over"; item: string; by: number };

export interface Change {
  item: string;
  title: string;
  from: { start: Minutes; end: Minutes };
  to: { start: Minutes; end: Minutes } | null;
}

export interface Trouble {
  item: string;
  title: string;
  kind: "fixed" | "endBy" | "overtime";
  /** For overtime. */
  supplier?: string;
  /** The time that is broken. */
  at: Minutes;
  by: number;
}

export interface Option {
  id: string;
  kind: "steady" | "catchup" | "swap" | "skip";
  /** What the planner gives up or gains, in one line. */
  title: string;
  items: Item[];
  changes: Change[];
  shortened: { item: string; title: string; by: number }[];
  /** Limits that this still breaks. */
  broken: Trouble[];
  overtime: Trouble[];
  /** Limits that would have been broken by simply moving everything. */
  saved: Trouble[];
  suppliers: string[];
  finish: Minutes;
  recommended: boolean;
}
