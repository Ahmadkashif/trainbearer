import { extendShare, getShare, makeShare, stopShare } from "../server/share.ts";
import type { Workspace } from "../server/workspace.ts";
import type { Who } from "./weddings.ts";

/** Suppliers may need their times for a while after the day, for example for an invoice. */
const LAST_DAYS = 30;
const daysFor = (date: string) => Math.max(1, Math.ceil((Date.parse(date) - Date.now()) / 86400_000) + LAST_DAYS);
// The kit's functions use only the id, the data, the user and the history of a workspace.
const kit = (ws: Who, quiet = false) => ({ ...ws, record: quiet ? () => {} : (...a: Parameters<Who["record"]>) => ws.record(...a) }) as unknown as Workspace;

/** The supplier's link, or null when it was switched off or has ended. */
export const linkOf = (ws: Who, supplier: string) => getShare(kit(ws), "supplier", supplier)?.url ?? null;
export const firstLink = (ws: Who, supplier: string, date: string) => makeShare(kit(ws, true), "supplier", supplier, { days: daysFor(date) }).url;
/** The old address stops working at once. */
export const newLink = (ws: Who, supplier: string, date: string) => makeShare(kit(ws), "supplier", supplier, { days: daysFor(date), renew: true });
export const switchOff = (ws: Who, supplier: string) => stopShare(kit(ws), "supplier", supplier);
/** Moves the end of a working link when the wedding gets another date. */
export const moveEnd = (ws: Who, supplier: string, date: string) => { if (linkOf(ws, supplier)) extendShare(kit(ws), "supplier", supplier, daysFor(date)); };
