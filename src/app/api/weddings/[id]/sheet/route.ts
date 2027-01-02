import { momentNow } from "@/product/clock";
import { sheetCalendar, sheetCsv, sheetPdf } from "@/product/sheet";
import { readWedding } from "@/product/weddings";
import { api, download } from "@/server/api";
import { notFound } from "@/server/errors";

export const GET = api(async ({ ws, req, params }) => {
  const w = readWedding(ws, params.id);
  const q = new URL(req.url).searchParams;
  const s = q.get("supplier") ?? undefined;
  const who = s && w.suppliers.find((x) => x.id === s);
  if (s && !who) throw notFound("That vendor");
  const name = [w.name, who ? who.name : "run sheet"].join(", ");
  if (q.get("as") === "csv") return download(sheetCsv(w, s), `${name}.csv`, "text/csv; charset=utf-8");
  if (q.get("as") === "ics") return download(sheetCalendar(w, s, momentNow(ws)), `${name}.ics`, "text/calendar; charset=utf-8");
  return download(await sheetPdf(w, s, momentNow(ws)), `${name}.pdf`, "application/pdf");
}, { always: true });
