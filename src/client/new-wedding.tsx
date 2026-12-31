"use client";
import { useMemo, useState } from "react";
import { active, check, end, isRole, parseContacts, parseTimeline, show, suggest } from "../engine";
import { Cloth } from "./cloth";
import { Field, Form } from "./form";
import { readFileText } from "./read-file";
import { send } from "./send";
import { plural, span } from "./words";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export function NewWedding({ example }: { example: { timeline: string; suppliers: string } }) {
  const [timeline, setTimeline] = useState("");
  const [people, setPeople] = useState("");
  const read = useMemo(() => {
    const t = parseTimeline(timeline);
    const c = parseContacts(people);
    const suppliers = c.contacts.map((x, k) => ({ id: `s${k}`, ...x }));
    const first = suggest(t.drafts, suppliers);
    // Names in the timeline that are not in the list become suppliers without contact details.
    const added = first.unknown.map((name, k) => ({ id: `u${k}`, name: capital(name), role: isRole(name) ? capital(name) : "", phone: "", email: "" }));
    const all = [...suppliers, ...added];
    const items = added.length ? suggest(t.drafts, all).items : first.items;
    return { t, c, all, added, items, problems: check({ items, suppliers: [] }) };
  }, [timeline, people]);
  const { t, c, all, added, items, problems } = read;
  const day = items.filter(active);
  return (
    <Form className="new" button={items.length ? `Create with ${plural(items.length, "part")} and ${plural(all.length, "supplier")}` : "Create an empty wedding"} action={async (v) => {
      const { id } = await send<{ id: string }>("/api/weddings", { name: v.name, date: v.date, venue: v.venue, items, suppliers: all });
      window.location.assign(`/app/w/${id}#plan`);
    }}>
      <div className="new-facts">
        <Field label="Wedding" name="name" maxLength={120} placeholder="Rosa and Jamie" autoFocus />
        <Field label="Date" name="date" type="date" />
        <Field label="Venue" name="venue" required={false} maxLength={200} />
      </div>
      <Paste id="timeline" label="Timeline" value={timeline} onChange={setTimeline} hint="Paste it from anywhere, one part on a line. Names in brackets are the suppliers who need to know." example={() => { setTimeline(example.timeline); setPeople(example.suppliers); }} />
      {t.skipped.length > 0 && <div className="notice"><p>We could not read {plural(t.skipped.length, "line")}. Start each line with a time, or leave them out.</p><ul>{t.skipped.map((s) => <li key={s.line}>Line {s.line}: {s.text}</li>)}</ul></div>}
      {t.guessed && <p className="notice">Some times had no AM or PM. We guessed from the order of the day, so please check them below.</p>}
      <Paste id="people" label="Suppliers" value={people} onChange={setPeople} hint="One on a line: name, what they do, phone, email. You can add these later." />
      {c.skipped.length > 0 && <div className="notice"><p>We could not read {plural(c.skipped.length, "supplier line")}:</p><ul>{c.skipped.map((s) => <li key={s.line}>Line {s.line}: {s.text}</li>)}</ul></div>}
      {items.length > 0 && <section className="preview" aria-labelledby="pv">
        <h2 id="pv">What we read</h2>
        <p>We also worked out what waits for what, and what can be shortened. You can change all of it on the next page.</p>
        {added.length > 0 && <p className="notice">{added.map((a) => a.name).join(", ")}: in the timeline, but without a phone number or email. Add them under Suppliers so they can be told.</p>}
        {problems.length > 0 && <ul className="notice">{problems.map((p) => <li key={p.text}>{p.text}.</li>)}</ul>}
        <div className="preview-both">
          <table className="read"><thead><tr><th scope="col">Start</th><th scope="col">Part</th><th scope="col">Length</th></tr></thead><tbody>{day.map((i) => (
            <tr key={i.id}><td>{show(i.start)}</td><th scope="row">{i.title}{i.fixed && <span className="pin">Can&apos;t move</span>}<span>{i.suppliers.map((s) => all.find((x) => x.id === s)!.name).join(", ")}</span></th><td>{i.length ? span(i.length) : "a moment"}{i.shortest < i.length && <span>can be cut to {span(i.shortest)}</span>}</td></tr>
          ))}</tbody></table>
          {day.length > 1 && <Cloth items={items} plan={items} from={Math.min(...day.map((i) => i.start)) - 10} to={Math.max(...day.map(end))} clock="12" />}
        </div>
      </section>}
    </Form>
  );
}

function Paste({ id, label, value, onChange, hint, example }: { id: string; label: string; value: string; onChange: (v: string) => void; hint: string; example?: () => void }) {
  const [error, setError] = useState("");
  return (
    <div className="paste" data-part="field">
      <label htmlFor={id}>{label}</label>
      <small id={`${id}-hint`}>{hint}</small>
      <textarea id={id} rows={8} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-hint`} spellCheck={false} />
      <p className="paste-more"><label className="button small secondary file">Open a file<input type="file" aria-label={`Open a file for ${label.toLowerCase()}`} accept=".csv,.txt,.tsv,.xlsx,.docx,.pdf" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        try { onChange(await readFileText(f)); setError(""); } catch (x) { setError((x as Error).message); }
      }} /></label> {example && !value && <button type="button" className="quiet" onClick={example}>Fill in an example</button>} <span>Excel, Word, CSV or text. The file is read on your device.</span></p>
      <p role="alert" className="error">{error}</p>
    </div>
  );
}
