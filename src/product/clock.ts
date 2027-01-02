import { db } from "../server/db.ts";
import { today, zoneOf } from "../server/zone.ts";
import { SAMPLE_CLOCK } from "./sample.ts";

// The sample is always opened on the afternoon of one summer Saturday. Real workspaces go by the real clock.
type In = { id: string };
const DAY = 86400_000, HOUR = 3600_000;
const dayText = (t: number) => new Date(t).toISOString().slice(0, 10);
/** "2027-08-28" for two weeks after "2027-08-14". */
export const addDays = (day: string, n: number) => dayText(Date.parse(day) + n * DAY);

/** The second Saturday of August that is still to come. That Saturday itself counts. */
export function sampleDay(from: string): string {
  const second = (year: number) => dayText(Date.UTC(year, 7, 14 - ((new Date(Date.UTC(year, 7, 7)).getUTCDay() + 1) % 7)));
  const year = Number(from.slice(0, 4));
  return second(year) >= from ? second(year) : second(year + 1);
}

/** The moment when the clocks in a zone show this day and minute. */
export function momentIn(zone: string, day: string, minute: number): Date {
  const wall = Date.parse(day) + minute * 60_000;
  const f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  const ahead = (t: number) => { const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
  return new Date(wall - ahead(wall - ahead(wall)));
}

/** When a sample was opened, or null for a real workspace. Nothing else may decide which clock is used. */
function opened(ws: In): string | null {
  const w = db().prepare("select sample, created_at from workspace where id = ?").get(ws.id) as { sample: number; created_at: string } | undefined;
  return w?.sample === 1 ? w.created_at : null;
}

/** Today in this workspace: the real day, or the sample's. */
export function dayNow(ws: In): string {
  const from = opened(ws);
  return from ? sampleDay(from.slice(0, 10)) : today(ws);
}

/** This moment in this workspace. The sample's clock starts at 4:05 PM. After an hour it goes slowly, so that a sample never reaches the next day. */
export function momentNow(ws: In): Date {
  const from = opened(ws);
  if (!from) return new Date();
  const gone = Math.max(0, Date.now() - Date.parse(from));
  return new Date(momentIn(zoneOf(ws).zone, sampleDay(from.slice(0, 10)), SAMPLE_CLOCK).getTime() + Math.min(gone, HOUR) + Math.max(0, gone - HOUR) / 24);
}
