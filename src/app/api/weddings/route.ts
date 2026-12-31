import { NewWedding } from "@/product/shapes";
import { createWedding, listWeddings } from "@/product/weddings";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws }) => ({ weddings: listWeddings(ws.id) }));

export const POST = api(async ({ ws, body }) => {
  const given = await body(NewWedding);
  assertRoom(ws.id, "weddings");
  const id = createWedding(ws, given);
  ws.record("wedding.added", given.name);
  return { id };
});
