import { changeLink, readWedding } from "@/product/weddings";
import { api } from "@/server/api";

const swap = (off: boolean) => api(({ ws, params }) => {
  const s = ws.data.get<{ wedding_id: string }>("supplier", params.id, "That supplier");
  changeLink(ws, params.id, off);
  return { wedding: readWedding(ws, s.wedding_id) };
});
/** A new link in place of the old one. */
export const POST = swap(false);
export const DELETE = swap(true);
