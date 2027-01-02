"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { active, end, PlanError, replan, show, smsLink, whatsappLink, type Delay, type Item, type Option } from "../engine";
import type { Contact } from "../product/shapes";
import { Cloth } from "./cloth";
import type { Live } from "./use-wedding";
import { dayAt, dayText, kept, likely, minutesNow, plural, span, standing, trouble, untold, verb } from "./words";

const CHIPS = [5, 10, 15, 20, 30, 45];

export function useClock(date: string, sampleStart: number | null) {
  const [t, setT] = useState<number | null>(sampleStart);
  useEffect(() => {
    if (sampleStart !== null) return;
    const tick = () => setT(minutesNow(date));
    tick();
    const beat = setInterval(tick, 10_000);
    return () => clearInterval(beat);
  }, [date, sampleStart]);
  return [t, setT] as const;
}

export function Day({ live, sampleStart }: { live: Live; sampleStart: number | null }) {
  const { w, items, change } = live;
  const [now, setNow] = useClock(w.date, sampleStart);
  const [picked, setPicked] = useState<string | null>(null);
  const [kind, setKind] = useState<"late" | "over" | null>(null);
  const [by, setBy] = useState<number | null>(null);
  const [other, setOther] = useState(false);
  const [told, setTold] = useState<{ ids: string[]; texts: Record<string, string> } | null>(null);
  const today = now !== null && now >= 0 && now < 1800;
  const t = today ? now : -1;
  const target = items.find((i) => i.id === picked && active(i)) ?? likely(items, t);

  if (!items.some(active)) return <section className="empty"><h2>There is nothing in this day yet</h2><p>Add the first part under Plan, or paste a whole timeline there.</p><a className="button" href="#plan">Open the plan</a></section>;

  // Within ten minutes of the planned start, "late" most often means that it has not begun.
  const how = kind ?? (target && t - target.start > 10 ? "over" : "late");
  const reset = () => { setBy(null); setKind(null); setPicked(null); setOther(false); };
  const cant = w.suppliers.filter((s) => s.answer === "cant");
  const pending = untold(w, items).filter((n) => !live.pendingTell.has(n.supplier));

  const tell = (label: string, ids: string[], next?: Item[], delay?: Delay) => {
    const texts = Object.fromEntries(untold(w, next ?? items).filter((n) => ids.includes(n.supplier)).map((n) => [n.supplier, n.text]));
    change({ label, items: next, tell: ids, delay });
    setTold({ ids, texts });
    reset();
    window.scrollTo({ top: 0 });
  };

  if (target && by !== null) {
    const delay: Delay = { kind: how, item: target.id, by };
    return <Choose live={live} target={target} delay={delay} time={t} onBack={() => setBy(null)} onSave={(o, ids) => {
      const label = `${verb(target.title, how === "late" ? "start" : "run")} ${span(by)} late. ${o.title}`;
      if (ids.length) tell(label, ids, o.items, delay);
      else { change({ label, items: o.items, delay }); reset(); }
    }} />;
  }

  const rest = items.filter((i) => active(i) && end(i) > t).sort((a, b) => a.start - b.start || end(a) - end(b));
  const over = items.filter((i) => active(i) && end(i) <= t).sort((a, b) => a.start - b.start);

  return (
    <div className="day">
      {w.sample && now !== null && <p className="sample-clock">Sample clock: <strong>{dayText(dayAt(w.date, now))}, {show(now, w.clock)}</strong> {today && <button type="button" className="quiet" onClick={() => setNow(Math.min(1410, now + 30))}>Skip 30 min</button>}{now !== sampleStart && <button type="button" className="quiet" onClick={() => setNow(sampleStart)}>Start again</button>}</p>}
      {cant.map((s) => (
        <section key={s.id} className="alarm" role="alert">
          <h2>{s.name} can&apos;t make the new times</h2>
          {s.answerNote && <p>&ldquo;{s.answerNote}&rdquo;</p>}
          <p>{s.phone && <a className="button small" href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>Call {s.name}</a>} Then change the plan and tell them again.</p>
        </section>
      ))}
      {told && <Told live={live} told={told} onClose={() => setTold(null)} />}
      {!told && pending.length > 0 && (
        <section className="notice">
          <p>{plural(pending.length, "vendor has", "vendors have")} not been told their latest times.</p>
          <button type="button" className="small" onClick={() => tell("Told vendors", pending.map((n) => n.supplier))}>Tell {plural(pending.length, "vendor")}</button>
        </section>
      )}

      {target && (
        <section className="now" aria-labelledby="now-title">
          <p className="now-when">{today ? (target.start <= t ? "Now" : `Next, in ${span(target.start - t)}`) : "Pick what runs late"}</p>
          <h2 id="now-title">{target.title}</h2>
          <p className="now-time">{show(target.start, w.clock)}{target.length > 0 && <span> to {show(end(target), w.clock)}</span>}</p>
          <fieldset className="switch">
            <legend className="sr">How is it late?</legend>
            {(["late", "over"] as const).map((k) => <label key={k}><input type="radio" name="how" checked={how === k} onChange={() => setKind(k)} />{k === "late" ? "Starts late" : "Runs over"}</label>)}
          </fieldset>
          <div className="chips" role="group" aria-label={`How many minutes late is ${target.title}?`}>
            {CHIPS.map((m) => <button key={m} type="button" onClick={() => setBy(m)} aria-label={`+${m} minutes late`}>+{m}</button>)}
            {!other ? <button type="button" className="chip-other" onClick={() => setOther(true)}>Other</button> : (
              <form className="other" onSubmit={(e) => { e.preventDefault(); const n = Math.round(Number(new FormData(e.currentTarget).get("m"))); if (n >= 1 && n <= 600) setBy(n); }}>
                <label>Minutes <input name="m" type="number" inputMode="numeric" min={1} max={600} required autoFocus /></label><button type="submit">Show</button>
              </form>
            )}
          </div>
          {target.optional && target.start > t && <button type="button" className="quiet" onClick={() => { change({ label: `Skipped ${target.title}`, items: items.map((i) => (i.id === target.id ? { ...i, state: "skipped" as const } : i)) }); reset(); }}>Skip {target.title}</button>}
        </section>
      )}

      {w.previous && !live.waiting && w.version > 1 && today && !told && (
        <p className="undo"><button type="button" className="quiet" onClick={() => change({ label: `Undid: ${w.previous!.label}`.slice(0, 300), items: w.previous!.items })}>Undo the last change</button> <span>{w.previous.label}</span></p>
      )}

      <section aria-labelledby="rest">
        <h2 id="rest">{today ? "Rest of the day" : "The day"}</h2>
        <ol className="run">
          {rest.map((i) => <Row key={i.id} live={live} item={i} time={t} on={i.id === target?.id} onLate={() => { setPicked(i.id); setKind(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} />)}
        </ol>
        {over.length > 0 && <details className="earlier"><summary>Earlier today ({over.length})</summary><ol className="run">{over.map((i) => <Row key={i.id} live={live} item={i} time={t} on={false} />)}</ol></details>}
      </section>
    </div>
  );
}

function Row({ live, item, time, on, onLate }: { live: Live; item: Item; time: number; on: boolean; onLate?: () => void }) {
  const { w } = live;
  const first = w.previous?.items.find((i) => i.id === item.id);
  return (
    <li data-now={(item.start <= time && end(item) > time) || undefined} data-on={on || undefined} data-pinned={item.fixed || undefined}>
      <span className="run-time">{show(item.start, w.clock)}{first && first.start !== item.start && <s><span className="sr">was </span>{show(first.start, w.clock)}</s>}</span>
      <div className="run-what">
        <h3>{item.title}</h3>
        <p>{[item.length ? span(item.length) : "", item.place, item.fixed ? "can't move" : ""].filter(Boolean).join(", ")}</p>
        <ul className="who">{item.suppliers.map((id) => w.suppliers.find((s) => s.id === id)).filter((s): s is Contact => !!s).map((s) => { const st = standing(s, { pending: live.pendingTell.has(s.id) }); return <li key={s.id} data-tone={st.tone}>{s.name}<span className="sr">: {st.text}</span></li>; })}</ul>
      </div>
      {onLate && !on && item.state !== "done" && <button type="button" className="quiet late" onClick={onLate}>Late<span className="sr">: {item.title}</span></button>}
    </li>
  );
}

function Choose({ live, target, delay, time, onBack, onSave }: { live: Live; target: Item; delay: Delay; time: number; onBack: () => void; onSave: (o: Option, tell: string[]) => void }) {
  const { w, items } = live;
  const head = useRef<HTMLHeadingElement>(null);
  const [chosen, setChosen] = useState(0);
  useEffect(() => { head.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, []);
  const found = useMemo((): { options: Option[]; error?: string } => {
    // What is over can't be changed any more. What has begun can't begin again.
    const day = items.map((i): Item => (!active(i) || time < 0 ? i : i.id === target.id ? (delay.kind === "over" ? { ...i, state: "running" } : i) : end(i) <= time ? { ...i, state: "done" } : i.start < time ? { ...i, state: "running" } : i));
    try {
      const options = replan({ items: day, suppliers: w.suppliers }, [delay]);
      return { options: options.map((o) => ({ ...o, items: o.items.map((i) => (i.state === "skipped" ? i : { ...i, state: items.find((x) => x.id === i.id)?.state })) })) };
    } catch (e) {
      if (e instanceof PlanError) return { options: [], error: e.message };
      throw e;
    }
  }, [items, target, delay.kind, delay.by, time, w.suppliers]);
  const o = found.options[chosen];
  const ids = o ? untold(w, o.items).map((n) => n.supplier) : [];
  const from = Math.min(target.start, ...(o?.changes.map((c) => c.from.start) ?? [])) - 10;
  const to = Math.max(...items.filter(active).map(end), o?.finish ?? 0);
  return (
    <section className="choose">
      <button type="button" className="quiet" onClick={onBack}>Back</button>
      <h2 ref={head} tabIndex={-1}>{verb(target.title, delay.kind === "late" ? "start" : "run")} {span(delay.by)} late</h2>
      {found.error && <p className="alarm" role="alert">{found.error}.</p>}
      {o && <>
        <fieldset className="options">
          <legend>{found.options.length > 1 ? "Choose how to go on" : "What happens now"}</legend>
          {found.options.map((x, k) => (
            <label key={x.id} data-on={k === chosen || undefined}>
              <input type="radio" name="option" checked={k === chosen} onChange={() => setChosen(k)} />
              <span className="option-title">{x.title}</span>
              {x.recommended && found.options.length > 1 && <span className="tag">Suggested</span>}
              <span className="effects">
                {x.broken.map((b) => <span key={b.item + b.kind} data-tone="bad">{trouble(b, w.clock, w)}</span>)}
                {x.overtime.map((b) => <span key={b.supplier} data-tone="late">{trouble(b, w.clock, w)}</span>)}
                {kept(x, w.clock, items).map((k2) => <span key={k2} data-tone="ok">{k2}</span>)}
              </span>
            </label>
          ))}
        </fieldset>
        <Cloth items={o.items} plan={items} from={from} to={to} clock={w.clock} />
        <h3>New times</h3>
        <table className="changes">
          <thead><tr><th scope="col">What</th><th scope="col">Was</th><th scope="col">Now</th></tr></thead>
          <tbody>{o.changes.map((c) => <tr key={c.item}><th scope="row">{c.title}</th><td>{show(c.from.start, w.clock)}</td><td>{c.to ? <><strong>{show(c.to.start, w.clock)}</strong>{c.to.end - c.to.start < c.from.end - c.from.start && <span>{span(c.from.end - c.from.start - (c.to.end - c.to.start))} shorter</span>}</> : <strong>Off</strong>}</td></tr>)}</tbody>
        </table>
        <div className="act">
          {ids.length > 0 && <button type="button" className="primary big" onClick={() => onSave(o, ids)}>Tell {plural(ids.length, "vendor")}</button>}
          <button type="button" className={ids.length ? "secondary" : "primary big"} onClick={() => onSave(o, [])}>{ids.length ? "Save only" : "Save the new times"}</button>
        </div>
      </>}
    </section>
  );
}

/** What went out, and what the planner still has to send by hand. */
function Told({ live, told, onClose }: { live: Live; told: { ids: string[]; texts: Record<string, string> }; onClose: () => void }) {
  const { w } = live;
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus({ preventScroll: true }), []);
  const list = told.ids.map((id) => w.suppliers.find((s) => s.id === id)).filter((s): s is Contact => !!s);
  const byHand = list.filter((s) => s.phone && !w.texts && !w.sample && (!s.email || s.message?.status === "saved" || s.message?.status === "failed" || live.signal === "offline")).length;
  return (
    <section className="told" aria-labelledby="told-title">
      <h2 id="told-title" ref={head} tabIndex={-1} aria-live="polite">{live.waiting ? "New times are saved on this phone" : `New times for ${plural(list.length, "vendor")}`}</h2>
      {live.waiting > 0 && live.signal === "offline" && <p>There is no signal. Links and emails go out by themselves when it returns. Texts from your own phone can go now.</p>}
      {byHand > 0 && !live.waiting && <p>{plural(byHand, "vendor", "vendors")} can&apos;t be reached by email from here. Tap Text to send theirs from your phone.</p>}
      <ul className="tell-list">{list.map((s) => <Reach key={s.id} live={live} s={s} text={told.texts[s.id]} />)}</ul>
      <button type="button" className="secondary" onClick={onClose}>Done</button>
    </section>
  );
}

/** One supplier with where they stand, and the ways to reach them from this phone. */
export function Reach({ live, s, text }: { live: Live; s: Contact; text?: string }) {
  const { w, items, change } = live;
  const st = standing(s, { pending: live.pendingTell.has(s.id) });
  const words = text ?? (s.message?.status === "todo" ? s.message.text : undefined) ?? `${w.name}: please confirm your times${s.linkOff ? "." : `: ${s.link}`}`;
  const mark = () => change({ label: `Texted ${s.name}`, texted: { [s.id]: items } });
  return (
    <li>
      <span className="reach-name">{s.name}</span>
      <span className="status" data-tone={st.tone}>{st.text}</span>
      {s.phone && !w.sample && st.tone !== "ok" && <span className="reach-by"><a className="button small" href={smsLink(s.phone, words)} onClick={mark}>Text</a><a className="button small secondary" href={whatsappLink(s.phone, words)} target="_blank" rel="noreferrer" onClick={mark}>WhatsApp</a></span>}
    </li>
  );
}
