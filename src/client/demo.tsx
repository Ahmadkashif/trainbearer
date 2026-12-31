"use client";
import { useMemo, useState } from "react";
import { active, end, notes, replan, show, type Item, type Supplier } from "../engine";
import type { Wedding } from "../product/shapes";
import { Do } from "./account-forms";
import { Cloth } from "./cloth";
import { trouble } from "./words";

/** The real planning engine on a made-up day, in the visitor's browser. */
export function Demo({ items, suppliers }: { items: Item[]; suppliers: Supplier[] }) {
  const [by, setBy] = useState(30);
  const [chosen, setChosen] = useState(0);
  const options = useMemo(() => replan({ items, suppliers }, [{ kind: "late", item: items.find((i) => i.title === "Ceremony")!.id, by }]), [items, suppliers, by]);
  const o = options[Math.min(chosen, options.length - 1)];
  const day = o.items.filter(active);
  const told = notes({ event: "Rosa and Jamie", suppliers, told: (s) => items.filter((i) => i.suppliers.includes(s)), items: o.items, link: () => "trainbearer/s/their-own-link" });
  const text = told.find((n) => suppliers.find((s) => s.id === n.supplier)?.role === "Caterer") ?? told[0];
  const from = 15 * 60 + 50, to = Math.max(...day.filter((i) => i.title !== "Load-out" && i.title !== "Shuttle home").map(end));
  const w = { suppliers } as unknown as Wedding;
  return (
    <section className="hero" aria-labelledby="hero">
      <div className="hero-words">
        <h1 id="hero">The ceremony starts <output>{by}</output> minutes late. The venue still closes at 11.</h1>
        <p>Trainbearer works out the rest of the wedding day, shows what each choice costs, and gives every supplier their own new times.</p>
        <div className="hero-act"><a className="button big" href="/sign-up">Start a free trial</a><Do path="/api/sample" then="/app">Try it with sample data</Do></div>
      </div>
      <div className="chips hero-chips" role="group" aria-label="How late is the ceremony?">
        {[10, 20, 30, 45].map((m) => <button key={m} type="button" aria-pressed={m === by} aria-label={`+${m} minutes late`} onClick={() => { setBy(m); setChosen(0); }}>+{m}</button>)}
      </div>
      <Cloth across items={o.items} plan={items} from={from} to={to} clock="12" />
      <div className="hero-result">
        <fieldset className="options">
          <legend>Your choices</legend>
          {options.map((x, k) => <label key={x.id} data-on={x === o || undefined}><input type="radio" name="demo" checked={x === o} onChange={() => setChosen(k)} /><span className="option-title">{x.title}</span></label>)}
        </fieldset>
        <div>
          <h2>If everything simply moved</h2>
          {o.saved.length ? <ul className="plain">{o.saved.filter((t, k, all) => t.kind !== "endBy" || all.findIndex((x) => x.kind === "endBy" && x.at === t.at) === k).slice(0, 3).map((t) => <li key={t.item + t.kind + (t.supplier ?? "")}>{trouble(t, "12", w)}</li>)}</ul> : <p>No limit would be missed, but more times would change.</p>}
        </div>
        <div>
          <h2>What the caterer gets</h2>
          <blockquote className="bubble">{text?.text}</blockquote>
          <p>{told.length} of {suppliers.length} suppliers need a message. The rest keep their times.</p>
        </div>
      </div>
      <p>The day above is made up. The sums are done by the product itself, in your browser.</p>
    </section>
  );
}
