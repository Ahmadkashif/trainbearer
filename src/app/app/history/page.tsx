import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { zoneOf } from "@/server/zone";

export const metadata: Metadata = { title: "History" };

const words: Record<string, string> = { "workspace.zone": "Time zone changed" };
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export default async function Page() {
  const ws = await pageWorkspace();
  const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: zoneOf(ws).zone });
  return (
    <>
      <h1>History</h1>
      <p>The last 200 changes in this workspace. The full record is in the export.</p>
      <ul className="history">{history(ws.id, { count: 200 }).map((h) => (
        <li key={h.id}><strong>{words[h.action] ?? capital(h.action.replace(".", " "))}{h.subject && `, ${h.subject}`}</strong><span>{h.user_name}, <time dateTime={h.at}>{when.format(new Date(h.at))}</time></span></li>
      ))}</ul>
    </>
  );
}
