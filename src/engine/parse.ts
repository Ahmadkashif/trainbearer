import { readTime } from "./time.ts";
import type { Minutes } from "./types.ts";

export interface Draft {
  title: string;
  start: Minutes;
  /** Null when the text gives no end. */
  length: number | null;
  who: string[];
  place?: string;
  /** The line it came from, counted from 1. */
  line: number;
}

export interface Parsed {
  drafts: Draft[];
  /** Lines that were not understood, so that nobody loses one without knowing. */
  skipped: { line: number; text: string }[];
  /** True when morning or evening had to be guessed. */
  guessed: boolean;
}

const SEP = /^\s*(?:-|\u2013|\u2014|to\b|until\b|till\b)\s*/i;
const LENGTH = /\(?\b(?:(\d{1,2})\s*(?:h|hrs?|hours?)\b\s*)?(?:(\d{1,3})\s*(?:m|mins?|minutes?)\b)?\)?/gi;
const HEAD = { start: /^(time|start|starts|from|begin)/i, end: /^(end|ends|until|finish|to)$/i, length: /^(duration|length|mins?|minutes)/i, title: /^(what|event|activity|item|title|description|task|moment)/i, who: /^(who|vendors?|suppliers?|team|responsible|contact)/i, place: /^(where|location|place|room|venue)/i };

/** Splits a line of a table. Understands quotes, as in files saved by a spreadsheet. */
export function cells(line: string, by: string): string[] {
  const out: string[] = [];
  let cell = "";
  let quoted = false;
  for (let k = 0; k < line.length; k++) {
    const c = line[k];
    if (c === '"' && (quoted || cell.trim() === "")) {
      if (quoted && line[k + 1] === '"') {
        cell += '"';
        k++;
      } else quoted = !quoted;
    } else if (c === by && !quoted) {
      out.push(cell.trim());
      cell = "";
    } else cell += c;
  }
  return [...out, cell.trim()];
}

const people = (text: string) =>
  text
    .split(/\s*(?:,|;|\/|\+)\s*/i)
    .map((x) => x.trim())
    .filter(Boolean);

function readLength(text: string): { minutes: number; from: number; to: number } | null {
  for (const m of text.matchAll(LENGTH)) {
    if (!m[1] && !m[2]) continue;
    return { minutes: Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0), from: m.index, to: m.index + m[0].length };
  }
  return null;
}

interface Raw extends Omit<Draft, "start" | "length"> {
  from: { at: Minutes; sure: boolean };
  to: { at: Minutes; sure: boolean } | null;
  length: number | null;
}

function range(text: string): { from: Raw["from"]; to: Raw["to"]; rest: string } | null {
  const a = readTime(text);
  let rest: string;
  if (a) {
    rest = text.slice(a.used);
  } else {
    // "4-5pm" and "4 - 4:30 pm": the first number borrows its half of the day from the second.
    const m = /^(\d{1,2})\s*(?:-|\u2013|\u2014|to)\s*(?=\d)/i.exec(text);
    const b = m && readTime(text.slice(m[0].length));
    if (!m || !b) return null;
    const h = Number(m[1]);
    if (h > 23) return null;
    let at = h * 60;
    if (b.sure && h <= 12) {
      at = (h % 12) * 60 + (b.at >= 720 ? 720 : 0);
      if (at >= b.at) at -= 720;
      if (at < 0) at += 1440;
    }
    return { from: { at, sure: b.sure }, to: b, rest: text.slice(m[0].length + b.used) };
  }
  const s = SEP.exec(rest);
  const b = s && readTime(rest.slice(s[0].length));
  if (s && b) {
    const from = { at: a.at, sure: a.sure };
    if (!a.sure && b.sure && a.at < 780) {
      from.at = (a.at % 720) + (b.at >= 720 ? 720 : 0);
      if (from.at >= b.at) from.at -= 720;
      if (from.at < 0) from.at += 1440;
      from.sure = true;
    }
    return { from, to: { at: b.at, sure: b.sure }, rest: rest.slice(s[0].length + b.used) };
  }
  return { from: { at: a.at, sure: a.sure }, to: null, rest };
}

const tidy = (s: string) => s.replace(/^[\s:|.,\-\u2013\u2014\u2022*]+/, "").replace(/[\s:|,\-\u2013\u2014]+$/, "");

/** Reads a timeline as planners write it: one line for each moment, or a table from a spreadsheet. */
export function parseTimeline(text: string): Parsed {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").split("\n");
  const count = (by: string) => lines.filter((l) => l.split(by).length > 2 || (by === "\t" && l.includes("\t"))).length;
  const full = lines.filter((l) => l.trim()).length;
  const by = count("\t") > full / 2 ? "\t" : lines.some((l) => /^"?(time|start)/i.test(l.trim()) && l.includes(",")) || count(",") > full * 0.8 ? "," : null;
  const raw: Raw[] = [];
  const skipped: Parsed["skipped"] = [];
  let head: Record<keyof typeof HEAD, number> | null = null;

  lines.forEach((l, k) => {
    const line = k + 1;
    if (!l.trim()) return;
    if (by) {
      const c = cells(l, by);
      if (!head && !raw.length && !range(c[0].trim()) && c.some((x) => HEAD.start.test(x))) {
        const found = (r: RegExp) => c.findIndex((x) => r.test(x));
        head = { start: found(HEAD.start), end: found(HEAD.end), length: found(HEAD.length), title: found(HEAD.title), who: found(HEAD.who), place: found(HEAD.place) };
        return;
      }
      if (c.length > 1) {
        const at = head ?? { start: 0, end: range(c[1] ?? "") && c.length > 2 ? 1 : -1, length: -1, title: -1, who: -1, place: -1 };
        const get = (n: number) => (n >= 0 ? (c[n] ?? "") : "");
        const r = range(get(at.start));
        const used = new Set([at.start, at.end]);
        const titleAt = at.title >= 0 ? at.title : c.findIndex((x, n) => !used.has(n) && x);
        const title = tidy(get(titleAt));
        if (r && title) {
          const e = at.end >= 0 ? readTime(get(at.end)) : null;
          const n = at.length >= 0 ? (readLength(get(at.length))?.minutes ?? (Number(get(at.length)) || null)) : null;
          const who = at.who >= 0 ? at.who : head ? -1 : titleAt + 1;
          const place = at.place >= 0 ? at.place : head ? -1 : titleAt + 2;
          raw.push({ from: r.from, to: r.to ?? e, length: n, title, who: people(get(who)), place: get(place) || undefined, line });
          return;
        }
      }
      skipped.push({ line, text: l.trim() });
      return;
    }
    const clean = l.replace(/^[\s\u2022*\u25cf\u25aa-]+/, "");
    const r = range(clean);
    let title = r ? tidy(r.rest) : "";
    if (!r || !title) {
      skipped.push({ line, text: l.trim() });
      return;
    }
    let length: number | null = null;
    const n = readLength(title);
    if (n && !r.to) {
      length = n.minutes;
      title = tidy(title.slice(0, n.from) + title.slice(n.to)).replace(/\(\s*\)/g, "").trim() || title;
    }
    let who: string[] = [];
    let place: string | undefined;
    // "Ceremony (officiant) @ Garden" and "Ceremony @ Garden (officiant)".
    for (let k = 0; k < 2; k++) {
      const p = /[([]([^()[\]]+)[)\]]\s*$/.exec(title);
      if (p && !who.length && tidy(title.slice(0, p.index))) {
        who = people(p[1]);
        title = tidy(title.slice(0, p.index));
      }
      const at = /\s@\s*([^()[\]]+)$/.exec(title);
      if (at && !place) {
        place = at[1].trim();
        title = tidy(title.slice(0, at.index));
      }
    }
    raw.push({ from: r.from, to: r.to, length, title, who, place, line });
  });

  // A day runs forward. "1:00" after "11:30" is the afternoon, and "12:30 AM" after "11 PM" is the next day.
  const twelve = raw.every((r) => !(r.from.sure && r.from.at >= 780 && !/[ap]m/i.test(lines[r.line - 1])));
  let guessed = false;
  let last = -1;
  const drafts: Draft[] = raw.map((r) => {
    let start = r.from.at;
    if (!r.from.sure) {
      if (twelve) {
        guessed = true;
        if (last < 0 && start < 360) start += 720;
        while (start < last - 30 && start + 720 <= 1800) start += 720;
      }
    } else if (last >= 1020 && start < 360) start += 1440;
    last = Math.max(last, start);
    let length = r.length;
    if (r.to) {
      let e = r.to.at;
      while (e < start) e += r.to.sure ? 1440 : 720;
      length = e - start;
    }
    return { title: r.title, start, length, who: r.who, place: r.place, line: r.line };
  });
  return { drafts, skipped, guessed };
}

export interface Contact {
  name: string;
  role: string;
  phone: string;
  email: string;
}

const EMAIL = /[^\s,;<>()]+@[^\s,;<>()]+\.[a-z]{2,}/i;
const PHONE = /\+?\(?\d[\d\s().-]{6,}\d/;

/** Reads a contact list: any order, one supplier on a line. */
export function parseContacts(text: string): { contacts: Contact[]; skipped: { line: number; text: string }[] } {
  const contacts: Contact[] = [];
  const skipped: { line: number; text: string }[] = [];
  text.replace(/\r\n?/g, "\n").split("\n").forEach((l, k) => {
    if (!l.trim()) return;
    if (k === 0 && /\b(name|company|vendor|supplier)\b/i.test(l) && /\b(phone|mobile|e-?mail|role|type|category)\b/i.test(l) && !EMAIL.test(l)) return;
    const email = EMAIL.exec(l)?.[0] ?? "";
    const phone = PHONE.exec(l.replace(email, " "))?.[0].trim() ?? "";
    const rest = l.replace(email, "").replace(phone, "").replace(/\b(tel|phone|mobile|cell|e-?mail|m|t|e)\s*[:.]/gi, "");
    const by = rest.includes("\t") ? "\t" : rest.includes(",") ? "," : null;
    const parts = (by ? cells(rest, by) : rest.split(/\s*(?::|\||\s[-\u2013\u2014]\s)\s*/)).map((x) => x.replace(/[<>()]/g, "").trim()).map(tidy).filter(Boolean);
    const role1 = /^([^:]{2,30}):\s*(\S.*)$/.exec(parts[0] ?? "");
    if (role1 && isRole(role1[1])) parts.splice(0, 1, role1[2], role1[1]);
    if (!parts.length) skipped.push({ line: k + 1, text: l.trim() });
    else {
      let [name, role = ""] = parts;
      // "Photographer: Ana Reyes" puts the role first.
      if (role && isRole(name) && !isRole(role)) [name, role] = [role, name];
      contacts.push({ name, role, phone, email });
    }
  });
  return { contacts, skipped };
}

const ROLES = /\b(photo|video|film|dj|band|quartet|music|cater|kitchen|chef|cake|baker|flor|flower|venue|officiant|celebrant|registrar|hair|make-?up|mua|transport|shuttle|bus|car|driver|light|sound|rental|hire|stationer|planner|coordinator|bar|toastmaster|mc|host|priest|minister|rabbi)/i;
export const isRole = (x: string) => ROLES.test(x);
