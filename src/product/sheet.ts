import { readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { active, end, show, type Item } from "../engine/index.ts";
import { momentText } from "../client/words.ts";
import { csv } from "../server/export.ts";
import { Oops } from "../server/errors.ts";
import type { Wedding } from "./shapes.ts";

const font = (name: string) => readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "src/product/fonts", `TrainbearerSans-${name}.ttf`));

/** The day, or one supplier's part of it, in order. */
export function lines(w: Wedding, supplier?: string): Item[] {
  return w.items.filter((i) => active(i) && (!supplier || i.suppliers.includes(supplier))).sort((a, b) => a.start - b.start || end(a) - end(b));
}
const names = (w: Wedding, i: Item) => i.suppliers.map((s) => w.suppliers.find((x) => x.id === s)?.name).filter(Boolean).join(", ");
const longDate = (d: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(new Date(d));

export function sheetCsv(w: Wedding, supplier?: string): string {
  const rows = lines(w, supplier).map((i) => ({ Start: show(i.start, w.clock), End: show(end(i), w.clock), Minutes: i.length, What: i.title, Who: names(w, i), Where: i.place ?? "", "Can't move": i.fixed ? "yes" : "", "Must end by": i.endBy === undefined ? "" : show(i.endBy, w.clock) }));
  // The mark at the start makes Excel read accents correctly.
  return "\ufeff" + csv(["Start", "End", "Minutes", "What", "Who", "Where", "Can't move", "Must end by"], rows);
}

/** Times without a zone: the calendar shows them as written, wherever it is opened. */
export function sheetCalendar(w: Wedding, supplier?: string, made = new Date()): string {
  const stamp = (t: number) => new Date(Date.parse(w.date) + t * 60_000).toISOString().slice(0, 19).replace(/[-:]/g, "");
  const safe = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Trainbearer//Run sheet//EN", `X-WR-CALNAME:${safe(w.name)}`];
  for (const i of lines(w, supplier))
    out.push("BEGIN:VEVENT", `UID:${i.id}-${w.id}@trainbearer`, `DTSTAMP:${made.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`, `DTSTART:${stamp(i.start)}`, `DTEND:${stamp(end(i))}`, `SUMMARY:${safe(i.title)}`, `LOCATION:${safe([i.place, w.venue].filter(Boolean).join(", "))}`, "END:VEVENT");
  // A line may hold 75 bytes. Longer ones go on after a space.
  const fold = (l: string) => { let o = "", n = 0; for (const c of l) { const b = Buffer.byteLength(c); if (n + b > 73) { o += "\r\n "; n = 1; } o += c; n += b; } return o; };
  return [...out, "END:VCALENDAR", ""].map(fold).join("\r\n");
}

export async function sheetPdf(w: Wedding, supplier?: string, made = new Date()): Promise<Uint8Array<ArrayBuffer>> {
  const s = supplier ? w.suppliers.find((x) => x.id === supplier) : undefined;
  const title = s ? `${w.name}: times for ${s.name}` : w.name;
  const doc = new PDFDocument({ size: w.clock === "12" ? "LETTER" : "A4", margins: { top: 50, left: 50, right: 50, bottom: 40 }, bufferPages: true, info: { Title: title, Creator: "Trainbearer" }, lang: "en" });
  const parts: Buffer[] = [];
  const done = new Promise<void>((ok, no) => { doc.on("data", (b: Buffer) => parts.push(b)); doc.on("end", () => ok()); doc.on("error", no); });
  doc.registerFont("r", font("Regular")).registerFont("b", font("Bold"));
  const all = [title, w.venue, w.facts, ...lines(w, supplier).flatMap((i) => [i.title, i.place ?? "", names(w, i)])].join("");
  doc.font("r");
  const f = (doc as unknown as { _font: { font: { hasGlyphForCodePoint(c: number): boolean } } })._font.font;
  const odd = [...new Set(all)].filter((c) => c > " " && !f.hasGlyphForCodePoint(c.codePointAt(0)!));
  if (odd.length) throw new Oops(422, `The PDF can't show these characters: ${odd.slice(0, 8).join(" ")}. Use Print on the run sheet page and choose "Save as PDF" there.`);

  const left = 50, right = doc.page.width - 50, bottom = doc.page.height - 60;
  doc.fillColor("#101B4D").font("b").fontSize(22).text(title, left, 50, { width: right - left });
  doc.font("r").fontSize(11).text([longDate(w.date), w.venue].filter(Boolean).join(", "));
  if (w.facts) doc.moveDown(0.5).text(w.facts, { width: right - left });
  doc.moveDown(1);
  let y = doc.y;
  for (const i of lines(w, supplier)) {
    const who = supplier ? "" : names(w, i);
    const under = [i.place, who].filter(Boolean).join(". ");
    const pin = [i.fixed ? "Can't move" : "", i.endBy !== undefined && i.fixed !== true && end(i) >= i.endBy ? `Must end by ${show(i.endBy, w.clock)}` : ""].filter(Boolean).join(". ");
    doc.font("b").fontSize(12);
    const h = doc.heightOfString(i.title, { width: right - left - 230 });
    const h2 = under ? doc.font("r").fontSize(10).heightOfString(under, { width: right - left - 130 }) : 0;
    const tall = h + h2 + 14;
    if (y + tall > bottom) { doc.addPage(); y = 50; }
    doc.rect(left, y, 4, Math.max(tall - 6, 8)).fill(i.fixed ? "#FFCB47" : "#1D3BB3");
    doc.fillColor("#101B4D").font("b").fontSize(12).text(show(i.start, w.clock), left + 14, y, { width: 75 });
    doc.font("r").fontSize(10).text(i.length ? `to ${show(end(i), w.clock)}` : "", left + 14, y + 15, { width: 75 });
    doc.font("b").fontSize(12).text(i.title, left + 100, y, { width: right - left - 230 });
    if (pin) doc.font("r").fontSize(10).text(pin, right - 120, y + 1, { width: 120, align: "right" });
    if (under) doc.font("r").fontSize(10).text(under, left + 100, y + h + 1, { width: right - left - 130 });
    y += Math.max(tall, 32);
  }
  const { count } = doc.bufferedPageRange();
  for (let p = 0; p < count; p++) {
    doc.switchToPage(p);
    doc.page.margins.bottom = 0;
    doc.font("r").fontSize(9).fillColor("#101B4D").text(`Version ${w.version}, made ${momentText(made, w.zone)}. Page ${p + 1} of ${count}`, left, doc.page.height - 35, { width: right - left, lineBreak: false });
  }
  doc.end();
  await done;
  return new Uint8Array(Buffer.concat(parts));
}
