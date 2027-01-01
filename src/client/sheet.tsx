"use client";
import { useCallback, useEffect, useState } from "react";
import { active, type Item } from "../engine";
import type { Wedding } from "../product/shapes";
import { Field, Form } from "./form";
import { send } from "./send";
import type { Live } from "./use-wedding";

type Revision = { id: string; version: number; label: string; by: string; at: string; items: Item[] | null };

export function Sheet({ live }: { live: Live }) {
  const { w, items, change } = live;
  const [who, setWho] = useState("");
  const [list, setList] = useState<Revision[] | null>(null);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  const load = useCallback(() => { fetch(`/api/weddings/${w.id}/revisions`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { revisions: Revision[] }) => { setList(d.revisions); setError(""); }, () => setError("The history needs a signal.")); }, [w.id]);
  useEffect(load, [load, w.version, live.waiting]);
  const url = (as: string) => `/api/weddings/${w.id}/sheet?as=${as}${who ? `&supplier=${who}` : ""}`;
  return (
    <div className="sheet">
      <section aria-labelledby="dl">
        <h2 id="dl">Run sheet</h2>
        {live.waiting > 0 && <p className="notice">Downloads show the last times that reached the server. Your newest change is still waiting for a signal.</p>}
        <p data-part="field"><label htmlFor="who">For</label><select id="who" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{w.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></p>
        <p className="buttons"><a className="button" href={url("pdf")} download>PDF</a><a className="button secondary" href={url("csv")} download>Spreadsheet</a><a className="button secondary" href={url("ics")} download>Calendar</a><a className="button secondary" href={`/app/w/${w.id}/print${who ? `?supplier=${who}` : ""}`}>Print</a></p>
      </section>
      <section aria-labelledby="about">
        <h2 id="about">Wedding details</h2>
        <Form key={`${w.name}${w.date}${w.venue}${w.facts}${w.clock}`} button="Save details" action={async (v) => { live.take((await send<{ wedding: Wedding }>(`/api/weddings/${w.id}`, v, "PATCH")).wedding); }}>
          <Field label="Wedding" name="name" defaultValue={w.name} maxLength={120} />
          <Field label="Date" name="date" type="date" defaultValue={w.date} />
          <Field label="Venue" name="venue" defaultValue={w.venue} required={false} maxLength={200} />
          <p data-part="field"><label htmlFor="facts">What every supplier should know</label><textarea id="facts" name="facts" rows={4} defaultValue={w.facts} maxLength={2000} /><small>Parking, doors, the hour when the venue closes. Everyone with a link can read this.</small></p>
          <p data-part="field"><label htmlFor="clock">Clock</label><select id="clock" name="clock" defaultValue={w.clock}><option value="12">4:30 PM</option><option value="24">16:30</option></select></p>
        </Form>
      </section>
      <section aria-labelledby="hist">
        <h2 id="hist">What changed</h2>
        {error && <p role="status">{error}</p>}
        <ol className="history">{list?.map((r, k) => (
          <li key={r.id}><strong>{r.label}</strong><span>{r.by}, {new Date(r.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
            {r.items && k > 0 && r.version !== w.version && !live.waiting && <button type="button" className="quiet" onClick={() => {
              const known = new Set(w.suppliers.map((s) => s.id));
              change({ label: `Went back to: ${r.label}`.slice(0, 300), items: r.items!.map((i) => ({ ...i, suppliers: i.suppliers.filter((s) => known.has(s)) })) });
            }}>Go back to this<span className="sr">: {r.label}</span></button>}</li>
        ))}</ol>
      </section>
      <section aria-labelledby="copy">
        <h2 id="copy">Use this plan again</h2>
        <p>Makes a new wedding with the same {items.filter(active).length} parts and suppliers. Nobody is told anything.</p>
        <Form button="Copy wedding" action={async (v) => { const { id } = await send<{ id: string }>(`/api/weddings/${w.id}/copy`, v); window.location.assign(`/app/w/${id}#plan`); }}>
          <Field label="Name of the new wedding" name="name" maxLength={120} />
          <Field label="New date" name="date" type="date" />
        </Form>
      </section>
      <section aria-labelledby="del">
        <h2 id="del">Delete this wedding</h2>
        {w.keep && <p>{w.keep}</p>}
        {!w.keep && error === "" && !sure && <button type="button" className="secondary" onClick={() => setSure(true)}>Delete wedding</button>}
        {!w.keep && sure && <Form button="Yes, delete it" action={async () => { await send(`/api/weddings/${w.id}`, {}, "DELETE"); localStorage.removeItem(`trainbearer:${w.id}`); window.location.assign("/app"); }}><p>This deletes the plan, its history, every supplier link and every answer. It can&apos;t be undone.</p><button type="button" className="secondary" autoFocus onClick={() => setSure(false)}>Keep it</button></Form>}
      </section>
    </div>
  );
}
