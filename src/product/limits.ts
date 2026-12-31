import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  // A day of grace, because the server and the wedding can be in different time zones.
  weddings: (id) => (db().prepare("select count(*) n from wedding where workspace_id = ? and date >= date('now', '-1 day')").get(id) as { n: number }).n,
};
