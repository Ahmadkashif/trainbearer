import Link from "next/link";
import type { ReactNode } from "react";
import { SignOut } from "@/client/offline";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace();
  const { state, trialEndsAt, billing } = standing(ws.id);
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="app-head">
        <Link href="/app" className="app-home"><img src="/symbol.svg" alt="" width="28" height="28" /><span>Weddings</span></Link>
        <details className="menu">
          <summary>Menu</summary>
          <nav aria-label="Main">
            <p>{ws.name}</p>
            <Link href="/app/history">History</Link>
            <Link href="/app/settings">Workspace</Link>
            {!ws.sample && <Link href="/app/account">Account</Link>}
            <Link href="/help">Help</Link>
            {!ws.sample && <SignOut />}
          </nav>
        </details>
      </header>
      {state === "sample" && <p role="note" className="band">This is sample data. Nothing is sent. <Link href="/sign-up">Use your own</Link></p>}
      {state === "trial" && billing && <p role="note" className="band">Free trial until {dayOf(ws, trialEndsAt)}. <Link href="/app/settings#plan">See plans</Link></p>}
      {state === "ended" && <p role="note" className="band">Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p>}
      <main id="main" className="app">{children}</main>
    </>
  );
}
