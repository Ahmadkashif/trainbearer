import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "History" };

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export default async function Page() {
  const ws = await pageWorkspace();
  return (
    <>
      <h1>History</h1>
      <p>The last 200 changes in this workspace. The full record is in the export.</p>
      <ul className="history">{history(ws.id, { count: 200 }).map((h) => (
        <li key={h.id}><strong>{capital(h.action.replace(".", " "))}{h.subject && `, ${h.subject}`}</strong><span>{h.user_name}, <time dateTime={h.at}>{h.at.slice(0, 16).replace("T", " ")} UTC</time></span></li>
      ))}</ul>
    </>
  );
}
