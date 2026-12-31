"use client";
import { useState, type FormEvent } from "react";
import { active, check, end, show, type Item } from "../engine";
import { Cloth } from "./cloth";
import type { Live } from "./use-wedding";
import { span } from "./words";

const clockValue = (t: number) => `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
const minutes = (value: FormDataEntryValue | null, next: boolean) => { const [h, m] = String(value).split(":").map(Number); return h * 60 + m + (next ? 1440 : 0); };

/** Takes a part out. What waited for it now waits for what it waited for. */
const without = (items: Item[], gone: Item): Item[] =>
  items.filter((i) => i.id !== gone.id).map((i) => {
    if (!i.links.some((l) => l.id === gone.id)) return i;
    const links = [...i.links.filter((l) => l.id !== gone.id), ...gone.links.filter((l) => !i.links.some((x) => x.id === l.id) && l.id !== i.id)];
    return { ...i, links };
  });

export function Plan({ live }: { live: Live }) {
  const { w, items, change } = live;
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...items].sort((a, b) => a.start - b.start || end(a) - end(b));
  const problems = check({ items, suppliers: w.suppliers }, (id) => { const s = w.suppliers.find((x) => x.id === id); return !!(s?.phone || s?.email); });
  const day = items.filter(active);
  const save = (next: Item, isNew: boolean) => {
    change({ label: isNew ? `Added ${next.title}` : `Changed ${next.title}`, items: isNew ? [...items, next] : items.map((i) => (i.id === next.id ? next : i)) });
    setOpen(null);
  };
  const last = sorted.filter(active).at(-1);
  return (
    <div className="plan">
      <div className="plan-list">
        {problems.length > 0 && <section className="notice"><h2>Look at these first</h2><ul>{problems.map((p) => <li key={p.text} data-level={p.level}>{p.text}.</li>)}</ul></section>}
        {items.length === 0 && open !== "new" && <section className="empty"><h2>Start with the ceremony</h2><p>Add each part of the day with its start and length. Then say what can&apos;t move.</p></section>}
        {w.previous && !live.waiting && <p className="undo"><button type="button" className="quiet" onClick={() => change({ label: `Undid: ${w.previous!.label}`.slice(0, 300), items: w.previous!.items })}>Undo</button> <span>{w.previous.label}</span></p>}
        <ol className="parts">
          {sorted.map((i) => (
            <li key={i.id} data-pinned={i.fixed || undefined} data-off={!active(i) || undefined}>
              {open === i.id ? <Edit item={i} live={live} onSave={(n) => save(n, false)} onClose={() => setOpen(null)} onDelete={() => { change({ label: `Deleted ${i.title}`, items: without(items, i) }); setOpen(null); }} /> : (
                <button type="button" className="part" onClick={() => setOpen(i.id)}>
                  <span className="run-time">{show(i.start, w.clock)}</span>
                  <span className="part-what"><strong><span className="sr">Change </span>{i.title}</strong><span>{[`${i.length ? span(i.length) : "A moment"}${i.shortest < i.length ? `, can be cut to ${span(i.shortest)}` : ""}`, i.place, i.suppliers.map((s) => w.suppliers.find((x) => x.id === s)?.name).filter(Boolean).join(", ")].filter(Boolean).join(". ")}</span></span>
                  {i.state === "skipped" ? <span className="pin">Skipped</span> : i.fixed ? <span className="pin">Can&apos;t move</span> : null}
                </button>
              )}
            </li>
          ))}
        </ol>
        {open === "new"
          ? <Edit live={live} isNew item={{ id: crypto.randomUUID(), title: "", start: last ? end(last) : 960, length: 30, shortest: 30, ease: 2, links: last ? [{ id: last.id, kind: "after" }] : [], suppliers: [] }} onSave={(n) => save(n, true)} onClose={() => setOpen(null)} />
          : <button type="button" className="secondary" onClick={() => setOpen("new")}>Add a part</button>}
      </div>
      {day.length > 1 && <aside className="plan-cloth"><Cloth items={items} plan={items} from={Math.min(...day.map((i) => i.start)) - 10} to={Math.max(...day.map(end))} clock={w.clock} /></aside>}
    </div>
  );
}

function Edit({ item, live, isNew, onSave, onClose, onDelete }: { item: Item; live: Live; isNew?: boolean; onSave: (i: Item) => void; onClose: () => void; onDelete?: () => void }) {
  const { w, items } = live;
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(item.endBy !== undefined);
  const others = items.filter((i) => i.id !== item.id && active(i)).sort((a, b) => a.start - b.start);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const length = Number(f.get("length")), shortest = Number(f.get("shortest"));
    const title = String(f.get("title")).trim();
    if (!title) return setError("Give this part a name.");
    if (shortest > length) return setError("The shortest time can't be more than the planned time.");
    const after = f.getAll("after").map(String);
    const { endBy: _e, fixed: _f, optional: _o, place: _p, ...rest } = item;
    const place = String(f.get("place")).trim();
    const next: Item = {
      ...rest, title, length, shortest,
      start: minutes(f.get("start"), f.get("next") === "on"),
      ease: Number(f.get("ease")) as 1 | 2 | 3,
      ...(place ? { place } : {}),
      ...(f.get("fixed") ? { fixed: true } : {}),
      ...(f.get("optional") ? { optional: true } : {}),
      ...(limit ? { endBy: minutes(f.get("endBy"), f.get("endNext") === "on") } : {}),
      suppliers: f.getAll("supplier").map(String),
      links: [...item.links.filter((l) => l.kind === "with" || after.includes(l.id)), ...after.filter((id) => !item.links.some((l) => l.id === id)).map((id) => ({ id, kind: "after" as const }))],
    };
    if (item.state === "skipped" && !f.get("skipped")) next.state = "planned";
    const stop = check({ items: isNew ? [...items, next] : items.map((i) => (i.id === item.id ? next : i)), suppliers: [] }).find((p) => p.level === "stop");
    if (stop) return setError(`${stop.text}.`);
    onSave(next);
  };
  return (
    <form className="edit" onSubmit={submit} aria-label={isNew ? "New part" : `Change ${item.title}`}>
      <label className="wide">Name<input name="title" defaultValue={item.title} maxLength={120} required autoFocus /></label>
      <label>Starts<input name="start" type="time" defaultValue={clockValue(item.start)} required /></label>
      <label>Minutes<input name="length" type="number" inputMode="numeric" min={0} max={1440} defaultValue={item.length} required /></label>
      <label className="tick wide"><input type="checkbox" name="next" defaultChecked={item.start >= 1440} />After midnight</label>
      <label>Can be cut to, minutes<input name="shortest" type="number" inputMode="numeric" min={0} max={1440} defaultValue={item.shortest} required /></label>
      <label>Shorten it<select name="ease" defaultValue={item.ease}><option value={1}>First</option><option value={2}>If needed</option><option value={3}>Only as a last resort</option></select></label>
      <label className="wide">Place<input name="place" defaultValue={item.place} maxLength={120} /></label>
      <label className="tick"><input type="checkbox" name="fixed" defaultChecked={item.fixed} />The start can&apos;t move</label>
      <label className="tick"><input type="checkbox" name="optional" defaultChecked={item.optional} />The day works without it</label>
      <label className="tick"><input type="checkbox" checked={limit} onChange={(e) => setLimit(e.target.checked)} />Must be over by a set time</label>
      {item.state === "skipped" && <label className="tick"><input type="checkbox" name="skipped" defaultChecked />Skipped</label>}
      {limit && <><label>Over by<input name="endBy" type="time" defaultValue={clockValue(item.endBy ?? end(item))} required /></label><label className="tick"><input type="checkbox" name="endNext" defaultChecked={(item.endBy ?? end(item)) >= 1440} />After midnight</label></>}
      {w.suppliers.length > 0 && <fieldset className="wide"><legend>Suppliers who need to know</legend>{w.suppliers.map((s) => <label key={s.id} className="tick"><input type="checkbox" name="supplier" value={s.id} defaultChecked={item.suppliers.includes(s.id)} />{s.name}</label>)}</fieldset>}
      {others.length > 0 && <details className="wide"><summary>Can&apos;t start until these are over ({item.links.filter((l) => l.kind === "after").length})</summary><fieldset><legend className="sr">Can&apos;t start until these are over</legend>{others.map((o) => <label key={o.id} className="tick"><input type="checkbox" name="after" value={o.id} defaultChecked={item.links.some((l) => l.id === o.id && l.kind === "after")} />{show(o.start, w.clock)} {o.title}</label>)}</fieldset></details>}
      {error && <p className="error wide" role="alert">{error}</p>}
      <p className="wide buttons"><button type="submit">Save</button><button type="button" className="secondary" onClick={onClose}>Cancel</button>{onDelete && <button type="button" className="quiet" onClick={onDelete}>Delete this part</button>}</p>
    </form>
  );
}
