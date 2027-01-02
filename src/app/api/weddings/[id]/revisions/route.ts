import { api } from "@/server/api";

type Revision = { id: string; version: number; label: string; user_name: string; items: string | null; created_at: string };

export const GET = api(({ ws, params }) => {
  ws.data.get("wedding", params.id, "That wedding");
  return { revisions: ws.data.list<Revision>("revision", { where: { wedding_id: params.id }, order: "version", desc: true, added: true, limit: 100 }).map((r) => ({ id: r.id, version: r.version, label: r.label, by: r.user_name, at: r.created_at, items: r.items && JSON.parse(r.items) })) };
});
