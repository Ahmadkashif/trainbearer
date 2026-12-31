import { SupplierShape } from "@/product/shapes";
import { addSupplier, readWedding } from "@/product/weddings";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

export const POST = api(async ({ ws, params, body }) => {
  const w = readWedding(ws, params.id);
  const given = await body(SupplierShape);
  if (w.suppliers.length >= 60) throw new Oops(400, "A wedding can have up to 60 suppliers.");
  const { id } = addSupplier(ws, w, given);
  ws.record("supplier.added", `${w.name}: ${given.name}`);
  return { id, wedding: readWedding(ws, w.id) };
});
