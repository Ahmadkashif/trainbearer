import { db } from "../server/db.ts";
import { today } from "../server/zone.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  // A wedding counts until the day after it, because late parties run into the next day.
  weddings: (id) => (db().prepare("select count(*) n from wedding where workspace_id = ? and date >= date(?, '-1 day')").get(id, today({ id })) as { n: number }).n,
};
