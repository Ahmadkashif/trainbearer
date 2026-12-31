import { SaveShape } from "@/product/shapes";
import { saveChange } from "@/product/weddings";
import { api } from "@/server/api";

/** `ok: false` means that someone else changed the plan first. The browser then puts the two together. */
export const POST = api(async ({ ws, params, body }) => {
  ws.data.get("wedding", params.id, "That wedding");
  return saveChange(ws, params.id, await body(SaveShape));
});
