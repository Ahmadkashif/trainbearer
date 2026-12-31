"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Wedding } from "../product/shapes";
import { Day } from "./day";
import { Offline } from "./offline";
import { Plan } from "./plan";
import { Sheet } from "./sheet";
import { Suppliers } from "./suppliers";
import { useWedding } from "./use-wedding";
import { dayText, plural } from "./words";

const TABS = [["day", "Day"], ["plan", "Plan"], ["suppliers", "Suppliers"], ["sheet", "Run sheet"]] as const;
type Tab = (typeof TABS)[number][0];

/** All of a wedding on one page, so that the one copy kept on the phone holds everything. */
export function WeddingScreen({ wedding, sampleStart }: { wedding: Wedding; sampleStart: number | null }) {
  const live = useWedding(wedding);
  const { w, waiting, signal, problem, clash } = live;
  const [tab, setTab] = useState<Tab>("day");
  useEffect(() => {
    const read = () => { const h = location.hash.slice(1); setTab(TABS.some(([t]) => t === h) ? (h as Tab) : "day"); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return (
    <div className="wedding">
      <Offline />
      <header className="wedding-head">
        <div><h1>{w.name}</h1><p>{dayText(w.date)}{w.venue && `, ${w.venue}`}</p></div>
        <p className="signal" data-signal={signal} role="status">{waiting ? (signal === "offline" ? `No signal, ${plural(waiting, "change")} waiting` : "Saving") : signal === "offline" ? "No signal" : "Saved"}</p>
      </header>
      <nav className="tabs" aria-label="This wedding">{TABS.map(([t, name]) => <a key={t} href={`#${t}`} aria-current={tab === t ? "page" : undefined}>{name}</a>)}</nav>
      {problem && <section className="alarm" role="alert"><h2>Your change is not saved</h2><p>{problem.text}</p><p>{problem.signedOut && <><Link className="button small" href="/sign-in">Sign in again</Link> </>}<button type="button" className="small secondary" onClick={live.discard}>Drop my unsaved changes</button></p></section>}
      {clash && <section className="alarm" role="alert">
        <h2>{clash.theirs.by || "Someone else"} changed the same times</h2>
        <p>Your changes could not be joined with theirs. Choose which plan to go on with. Nobody is told until you choose.</p>
        <p className="buttons">
          {live.canRedo && <button type="button" onClick={() => live.settle("again")}>Use theirs, add my delay again</button>}
          <button type="button" className="secondary" onClick={() => live.settle("theirs")}>Use theirs</button>
          <button type="button" className="secondary" onClick={() => live.settle("mine")}>Use mine</button>
        </p>
      </section>}
      {tab === "day" && <Day live={live} sampleStart={sampleStart} />}
      {tab === "plan" && <Plan live={live} />}
      {tab === "suppliers" && <Suppliers live={live} />}
      {tab === "sheet" && <Sheet live={live} />}
    </div>
  );
}
