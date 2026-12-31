import { strFromU8, unzipSync } from "fflate";

/** Turns a timeline file into text, in the browser. The file itself never leaves the device. */
export async function readFileText(file: File): Promise<string> {
  if (file.size > 5e6) throw new Error("That file is bigger than 5 MB. Copy the timeline out of it and paste it here.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (strFromU8(bytes.subarray(0, 4)) === "%PDF") throw new Error("We can't read a PDF. Open it, select the timeline, copy it and paste it here.");
  if (!zip) {
    if (bytes.subarray(0, 2000).includes(0)) throw new Error("We can't read this kind of file. Use Excel, Word, CSV or text, or paste the timeline.");
    return new TextDecoder().decode(bytes);
  }
  let parts: Record<string, Uint8Array>;
  try {
    parts = unzipSync(bytes, { filter: (f) => f.originalSize < 3e7 && /^(word\/document|xl\/(sharedStrings|styles|worksheets\/sheet\d+))\.xml$/.test(f.name) });
  } catch { throw new Error("That file is damaged. Copy the timeline out of it and paste it here."); }
  const xml = (name: string) => (parts[name] ? new DOMParser().parseFromString(strFromU8(parts[name]), "application/xml") : null);
  const all = (n: Document | Element, tag: string) => [...n.getElementsByTagNameNS("*", tag)];
  const word = xml("word/document.xml");
  if (word) return wordText(word, all);
  const sheet = Object.keys(parts).filter((n) => n.includes("worksheets/")).sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
  if (sheet) return sheetText(xml(sheet)!, xml("xl/sharedStrings.xml"), xml("xl/styles.xml"), all);
  throw new Error("We can't read this kind of file. Use Excel, Word, CSV or text, or paste the timeline.");
}

type All = (n: Document | Element, tag: string) => Element[];

function wordText(doc: Document, all: All): string {
  const text = (p: Element) => all(p, "r").map((r) => [...r.children].map((c) => (c.localName === "t" ? c.textContent : c.localName === "tab" ? "\t" : c.localName === "br" ? "\n" : "")).join("")).join("");
  const body = all(doc, "body")[0];
  return [...body.children].flatMap((el) => (el.localName === "p" ? [text(el).replace(/\t+/g, " ")] : el.localName === "tbl" ? all(el, "tr").map((tr) => all(tr, "tc").map((tc) => all(tc, "p").map(text).join(" ").trim()).join("\t")) : [])).join("\n");
}

function sheetText(doc: Document, strings: Document | null, styles: Document | null, all: All): string {
  const words = strings ? all(strings, "si").map((s) => all(s, "t").map((t) => t.textContent).join("")) : [];
  // Excel keeps a time as a part of a day. Only the cell's format says that it is a time.
  const custom = new Map((styles ? all(styles, "numFmt") : []).map((f) => [f.getAttribute("numFmtId"), f.getAttribute("formatCode") ?? ""]));
  const formats = styles ? all(all(styles, "cellXfs")[0] ?? styles, "xf").map((x) => x.getAttribute("numFmtId")) : [];
  const isTime = (style: string | null) => {
    const id = formats[Number(style ?? 0)] ?? "0";
    return ["18", "19", "20", "21", "22"].includes(id) || /h/i.test((custom.get(id) ?? "").replace(/"[^"]*"|\[[^\]]*\]/g, ""));
  };
  const column = (ref: string) => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  return all(doc, "row").map((row) => {
    const out: string[] = [];
    for (const c of all(row, "c")) {
      const v = all(c, "v")[0]?.textContent ?? "";
      const type = c.getAttribute("t");
      let s = type === "s" ? (words[Number(v)] ?? "") : type === "inlineStr" ? all(c, "t").map((t) => t.textContent).join("") : v;
      if (!type && v !== "" && isTime(c.getAttribute("s"))) {
        const m = Math.round((Number(v) % 1) * 1440) % 1440;
        s = `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
      }
      out[column(c.getAttribute("r") ?? "A1")] = s.replace(/[\t\n\r]+/g, " ");
    }
    return Array.from(out, (x) => x ?? "").join("\t").trimEnd();
  }).join("\n");
}
