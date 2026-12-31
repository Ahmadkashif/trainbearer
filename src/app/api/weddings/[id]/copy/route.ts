import { Facts } from "@/product/shapes";
import { copyWedding } from "@/product/weddings";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const POST = api(async ({ ws, params, body }) => {
  ws.data.get("wedding", params.id, "That wedding");
  const { name, date } = await body(Facts.pick({ name: true, date: true }));
  assertRoom(ws.id, "weddings");
  return { id: copyWedding(ws, params.id, name, date) };
});
