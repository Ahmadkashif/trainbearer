import { dayNow } from "@/product/clock";
import { Facts } from "@/product/shapes";
import { changeFacts, dayBefore, readWedding, removeWedding } from "@/product/weddings";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws, params }) => ({ wedding: readWedding(ws, params.id) }));

export const PATCH = api(async ({ ws, params, body }) => {
  const old = readWedding(ws, params.id);
  const given = await body(Facts);
  const yesterday = dayBefore(dayNow(ws));
  if (old.date < yesterday && given.date >= yesterday) assertRoom(ws.id, "weddings");
  changeFacts(ws, params.id, given);
  return { wedding: readWedding(ws, params.id) };
});

export const DELETE = api(({ ws, params }) => removeWedding(ws, params.id));
