import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";

type In = { id: string; role?: string };
/** Why this person can't delete a wedding or a supplier, or null. Once times were sent or answered, only an owner can. */
export function keptFrom(ws: In, row: { kept_at: string | null }, supplier?: string): string | null {
  if (!row.kept_at || ws.role === "owner") return null;
  const owners = (db().prepare("select u.name from member m join user u on u.id = m.userId where m.organizationId = ? and m.role = 'owner' order by m.createdAt").all(ws.id) as { name: string }[]).map((o) => o.name);
  const ask = owners.length ? ` Ask ${owners.length > 3 ? `${owners.slice(0, 3).join(", ")} or another owner` : owners.join(" or ")}.` : "";
  return `${supplier ? `Times were sent to ${supplier}, so their record is kept.` : "Times were sent to suppliers of this wedding, so it is kept."} Only an owner can delete it.${ask}`;
}
export function assertFree(ws: In, row: { kept_at: string | null }, supplier?: string) {
  const blocked = keptFrom(ws, row, supplier);
  if (blocked) throw new Oops(403, blocked, "owner_only");
}
