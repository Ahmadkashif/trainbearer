// What travels between the browser and the server. No server code here.
import { z } from "zod";
import type { Item, Supplier } from "../engine/index.ts";

const minutes = z.number().int().min(0).max(2880);
const text = (max: number) => z.string().trim().max(max);
export const ItemShape = z.object({
  id: z.string().min(1).max(60),
  title: text(120).min(1, "Give every part of the day a name"),
  start: minutes,
  length: z.number().int().min(0).max(1440),
  shortest: z.number().int().min(0).max(1440),
  ease: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  fixed: z.boolean().optional(),
  endBy: minutes.optional(),
  optional: z.boolean().optional(),
  links: z.array(z.object({ id: z.string().max(60), kind: z.enum(["after", "with"]), gap: z.number().int().min(0).max(600).optional() })).max(50),
  suppliers: z.array(z.string().max(60)).max(60),
  place: text(120).optional(),
  state: z.enum(["planned", "running", "done", "skipped"]).optional(),
});
export const Items = z.array(ItemShape).max(200, "A day can have up to 200 parts") satisfies z.ZodType<Item[]>;
export const DateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date").refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), "That date does not exist");
export const Facts = z.object({
  name: text(120).min(1, "Give the wedding a name"),
  date: DateText,
  venue: text(200).default(""),
  facts: z.string().trim().max(2000).default(""),
  clock: z.enum(["12", "24"]).default("12"),
});
export const SupplierShape = z.object({
  name: text(120).min(1, "Give the vendor a name"),
  role: text(80).default(""),
  phone: text(40).regex(/^$|^\+?[\d\s().-]{7,}$/, "That phone number does not look right").default(""),
  email: z.union([z.literal(""), z.email("That email address does not look right").max(200)]).default(""),
  bookedUntil: minutes.nullish(),
});
export const NewWedding = Facts.extend({
  /** Items name their suppliers by these ids. The server gives them new ones. */
  suppliers: z.array(SupplierShape.extend({ id: z.string().min(1).max(60) })).max(60).default([]),
  items: Items.default([]),
});
export const SaveShape = z.object({
  id: z.uuid(),
  base: z.number().int().min(1),
  label: text(300).min(1),
  /** Null when only messages go out. */
  items: Items.nullable(),
  tell: z.array(z.string().max(60)).max(60).default([]),
  texted: z.record(z.string().max(60), Items).default({}),
  remind: z.boolean().default(false),
});

/** What a supplier was sent before the last times, and what they said to it. */
export type Earlier = { times: Item[]; toldAt: string | null; by: string; answer: "ok" | "cant" | null; answerNote: string; answerAt: string | null };
export type Contact = Supplier & {
  phone: string;
  email: string;
  told: Item[];
  toldAt: string | null;
  openedAt: string | null;
  answer: "ok" | "cant" | null;
  answerNote: string;
  answerAt: string | null;
  link: string;
  linkOff: boolean;
  /** Times were sent or answered. */
  kept: boolean;
  /** Why this person can't delete the supplier, or null. */
  keep: string | null;
  /** Newest first. */
  earlier: Earlier[];
  /** The last message, and whether it left. */
  message: { channel: "email" | "text" | "phone" | "none"; status: "sent" | "saved" | "failed" | "sample" | "todo" | "opened"; text: string; at: string } | null;
};
export type Wedding = {
  id: string;
  name: string;
  date: string;
  venue: string;
  facts: string;
  clock: "12" | "24";
  version: number;
  by: string;
  items: Item[];
  /** The plan before the last change, for undo. */
  previous: { label: string; items: Item[] } | null;
  suppliers: Contact[];
  sample: boolean;
  /** The time zone of the workspace, for the moments we show. */
  zone: string;
  /** Can the server send texts itself? */
  texts: boolean;
  /** Why this person can't delete the wedding, or null. */
  keep: string | null;
};
export type SupplierView = {
  wedding: { name: string; date: string; venue: string; facts: string; clock: "12" | "24"; planner: string };
  name: string;
  items: Item[];
  before: Item[];
  toldAt: string | null;
  answer: "ok" | "cant" | null;
  answerNote: string;
  sample: boolean;
};
