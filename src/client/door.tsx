import Link from "next/link";
import type { ReactNode } from "react";

/** The frame of the pages before the app: sign in, sign up, reset, join. */
export function Door({ title, children, foot }: { title: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className="door">
      <main>
        <Link href="/" className="logo"><img src="/logo.svg" alt="Trainbearer, home" width="190" height="40" /></Link>
        <h1>{title}</h1>
        {children}
        {foot && <div className="door-foot">{foot}</div>}
      </main>
      <aside><p>When the ceremony starts late, someone has to carry the rest of the day.</p></aside>
    </div>
  );
}
