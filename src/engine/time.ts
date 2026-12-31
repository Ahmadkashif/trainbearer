import type { Minutes } from "./types.ts";

export type Clock = "12" | "24";

export function show(t: Minutes, clock: Clock = "12"): string {
  const m = ((Math.round(t) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  if (clock === "24") return `${String(h).padStart(2, "0")}:${mm}`;
  return `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

export interface Read {
  /** Minutes on a 12-hour or 24-hour clock, as written. */
  at: Minutes;
  /** False when it could be morning or evening. */
  sure: boolean;
}

const TIME = /^(?:(noon|midday|midnight)|(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?\s*(am|pm|a\.m\.?|p\.m\.?|a|p)?)(?!\w|:\d)/i;

/** Reads one time at the start of a text. Gives the time and the number of characters it took. */
export function readTime(text: string): (Read & { used: number }) | null {
  const m = TIME.exec(text);
  if (!m) return null;
  if (m[1]) return { at: m[1].toLowerCase() === "midnight" ? 1440 : 720, sure: true, used: m[0].length };
  const h = Number(m[2]);
  const min = Number(m[3] ?? 0);
  const half = m[4]?.[0].toLowerCase();
  if (min > 59 || h > 24 || (half && (h > 12 || h < 1))) return null;
  // A bare number such as "2 cars" is not a time.
  if (!m[3] && !half) return null;
  if (half) return { at: (h % 12) * 60 + min + (half === "p" ? 720 : 0), sure: true, used: m[0].length };
  return { at: h * 60 + min, sure: h > 12 || h === 0 || m[2].startsWith("0"), used: m[0].length };
}
