"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { active, end, show } from "../engine";
import type { SupplierView } from "../product/shapes";
import { Offline } from "./offline";
import { dayText } from "./words";

/** What a supplier sees: their own times, and two answers. */
export function SupplierPage({ token, first }: { token: string; first: SupplierView }) {
  const [v, setV] = useState(first);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);
  const seen = useRef<string | null>(null);
  const url = `/api/shared/${token}`;
  const post = useCallback((kind: "opened" | "ok" | "cant", toldAt: string | null, text = "") => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, toldAt, note: text }) }), [url]);
  const pull = useCallback(async () => {
    const res = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setV(await res.json());
    else if (res?.status === 404) setGone(true);
  }, [url]);
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible") void pull(); };
    look();
    const beat = setInterval(look, 30_000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(beat); document.removeEventListener("visibilitychange", look); };
  }, [pull]);
  useEffect(() => {
    if (!v.toldAt || seen.current === v.toldAt || document.visibilityState !== "visible") return;
    seen.current = v.toldAt;
    void post("opened", v.toldAt).catch(() => { seen.current = null; });
  }, [v.toldAt, post]);
  const answer = async (kind: "ok" | "cant") => {
    setBusy(true); setError("");
    try {
      const res = await post(kind, v.toldAt, note);
      const out = await res.json();
      if (res.ok) { setV(out); setAsking(false); setNote(""); }
      else { setError(out.error); if (res.status === 409) await pull(); }
    } catch { setError("Your answer did not go out. Check your signal and try again."); }
    setBusy(false);
  };
  const w = v.wedding;
  if (gone) return <main className="supplier"><h1>This link no longer works</h1><p>{w.planner} may have sent you a newer one. Please ask them.</p></main>;
  const items = v.items.filter(active).sort((a, b) => a.start - b.start);
  const old = (id: string) => v.before.find((i) => i.id === id);
  const dropped = v.before.filter((b) => active(b) && !items.some((i) => i.id === b.id));
  return (
    <main className="supplier">
      <Offline />
      {v.sample && <p className="sample-bar">This is a sample wedding with made-up people.</p>}
      <header><p>{w.name}</p><h1>Times for {v.name}</h1><p>{dayText(w.date)}{w.venue && `, ${w.venue}`}</p></header>
      {!v.toldAt || !items.length ? <p className="notice">{w.planner} has not sent your times yet. Keep this link. They will appear here.</p> : <>
        <ol className="run">{items.map((i) => { const o = v.before.length ? old(i.id) : i; return (
          <li key={i.id} data-changed={(!o || o.start !== i.start || o.length !== i.length) || undefined}>
            <span className="run-time">{show(i.start, w.clock)}{o && o.start !== i.start && <s><span className="sr">was </span>{show(o.start, w.clock)}</s>}</span>
            <div className="run-what"><h2>{i.title}</h2><p>{[i.length ? `until ${show(end(i), w.clock)}` : "", i.place, !o ? "new" : ""].filter(Boolean).join(", ")}</p></div>
          </li>); })}</ol>
        {dropped.length > 0 && <p className="notice">No longer needed: {dropped.map((d) => d.title).join(", ")}.</p>}
        <section className="answer" aria-live="polite">
          {v.answer === "ok" && <p className="answered" data-tone="ok">You confirmed these times. {w.planner} can see it.</p>}
          {v.answer === "cant" && <p className="answered" data-tone="bad">You said you can&apos;t make these times{v.answerNote && `: "${v.answerNote}"`}. {w.planner} can see it.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          {asking ? <form onSubmit={(e) => { e.preventDefault(); void answer("cant"); }}>
            <label>What does {w.planner} need to know?<textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={3} autoFocus placeholder="I can be there at 5:30" /></label>
            <button type="submit" className="big" disabled={busy}>Send</button><button type="button" className="secondary" onClick={() => setAsking(false)}>Back</button>
          </form> : <>
            {v.answer !== "ok" && <button type="button" className="big ok" disabled={busy} onClick={() => answer("ok")}>OK, I have these times</button>}
            {v.answer !== "cant" && <button type="button" className="secondary" disabled={busy} onClick={() => setAsking(true)}>I can&apos;t make this</button>}
          </>}
        </section>
      </>}
      {w.facts && <section><h2>Good to know</h2><p className="facts">{w.facts}</p></section>}
      <footer><p>This page shows the last times that {w.planner} sent you. It updates by itself.</p></footer>
    </main>
  );
}
