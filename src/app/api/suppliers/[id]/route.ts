import { SupplierShape } from "@/product/shapes";
import { readWedding, removeSupplier } from "@/product/weddings";
import { api } from "@/server/api";

type Row = { wedding_id: string; name: string };

export const PATCH = api(async ({ ws, params, body }) => {
  ws.data.get<Row>("supplier", params.id, "That supplier");
  const { bookedUntil, ...given } = await body(SupplierShape);
  const s = ws.data.update<Row>("supplier", params.id, { ...given, booked_until: bookedUntil ?? null });
  ws.record("supplier.changed", s.name);
  return { wedding: readWedding(ws, s.wedding_id) };
});

export const DELETE = api(({ ws, params }) => {
  const { wedding_id } = ws.data.get<Row>("supplier", params.id, "That supplier");
  removeSupplier(ws, params.id);
  return { wedding: readWedding(ws, wedding_id) };
});
