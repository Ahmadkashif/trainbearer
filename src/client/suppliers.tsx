"use client";
import { useState } from "react";
import { active, parseContacts, show } from "../engine";
import type { Contact, Earlier, Wedding } from "../product/shapes";
import { Reach } from "./day";
import { Field, Form } from "./form";
import { send } from "./send";
import type { Live } from "./use-wedding";
import { plural, standing, untold } from "./words";

type Got = { wedding: Wedding };

export function Suppliers({ live }: { live: Live }) {
  const { w, items, change, take } = live;
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const due = untold(w, items).filter((n) => !live.pendingTell.has(n.supplier));
  const quiet = w.suppliers.filter((s) => s.toldAt && !s.answer && !due.some((n) => n.supplier === s.id));
  const said = (a: "ok" | "cant") => w.suppliers.filter((s) => s.answer === a).length;
  return (
    <div className="suppliers">
      {w.suppliers.length === 0 && !adding && <section className="empty"><h2>No suppliers yet</h2><p>Add them with a phone number or an email address. Each one gets a link to their own times.</p></section>}
      {w.suppliers.length > 0 && <p className="tally"><strong>{said("ok")} of {w.suppliers.length}</strong> confirmed{said("cant") > 0 && `, ${said("cant")} can't make it`}</p>}
      {due.length > 0 && <section className="notice"><h2>{plural(due.length, "supplier doesn't have", "suppliers don't have")} their latest times</h2><button type="button" className="small" onClick={() => change({ label: "Told suppliers", tell: due.map((n) => n.supplier) })}>Tell {plural(due.length, "supplier")}</button></section>}
      {quiet.length > 0 && <p><button type="button" className="secondary" onClick={() => change({ label: "Sent a reminder", tell: quiet.map((s) => s.id), remind: true })}>Remind {plural(quiet.length, "supplier")} who {quiet.length === 1 ? "hasn't" : "haven't"} answered</button></p>}
      <ul className="tell-list cards">
        {w.suppliers.map((s) => (
          <li key={s.id}>
            <ul><Reach live={live} s={s} text={due.find((n) => n.supplier === s.id)?.text} /></ul>
            <p className="reach-role">{[s.role, s.bookedUntil !== undefined ? `booked until ${show(s.bookedUntil, w.clock)}` : ""].filter(Boolean).join(", ")}</p>
            <button type="button" className="quiet" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? "Close" : <>Link and details<span className="sr"> for {s.name}</span></>}</button>
            {open === s.id && <Details live={live} s={s} onDone={() => setOpen(null)} />}
          </li>
        ))}
      </ul>
      {adding ? <section className="panel-box"><h2>Add suppliers</h2>
        <Form button="Add" action={async (v) => {
          const { contacts, skipped } = parseContacts(v.list);
          if (!contacts.length) throw new Error("We found no supplier in this. Write one on each line, starting with the name.");
          let out: Got | null = null;
          for (const c of contacts) out = await send<Got>(`/api/weddings/${w.id}/suppliers`, c);
          take(out!.wedding);
          if (skipped.length) return `Added ${contacts.length}. We could not read: ${skipped.map((x) => x.text).join("; ")}`;
          setAdding(false);
        }}>
          <p data-part="field"><label htmlFor="list">One supplier on a line</label><textarea id="list" name="list" rows={5} required autoFocus placeholder="Dex Rowan, Toastmaster, 555-0104, dex@example.com" /><small>Name, what they do, phone and email, in any order.</small></p>
        </Form>
        <button type="button" className="quiet" onClick={() => setAdding(false)}>Cancel</button></section>
        : <button type="button" className="secondary" onClick={() => setAdding(true)}>Add suppliers</button>}
    </div>
  );
}

function Details({ live, s, onDone }: { live: Live; s: Contact; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const run = async (f: () => Promise<Got>, done: string) => { try { live.take((await f()).wedding); setNote(done); } catch (e) { setNote((e as Error).message); } };
  const until = s.bookedUntil;
  return (
    <div className="details">
      {s.linkOff ? <p>Their link is switched off.</p> : <p className="link"><label>Their link<input readOnly value={s.link} onFocus={(e) => e.target.select()} /></label></p>}
      <p className="buttons">
        {!s.linkOff && <><button type="button" className="small" onClick={async () => { try { await navigator.clipboard.writeText(s.link); setNote("Link copied."); } catch { setNote("Select the link and copy it."); } }}>Copy link</button><a className="button small secondary" href={s.link} target="_blank" rel="noreferrer">See what they see</a></>}
        <button type="button" className="small secondary" onClick={() => run(() => send(`/api/suppliers/${s.id}/link`), "New link made. The old one no longer opens. Send them the new one.")}>{s.linkOff ? "Make a new link" : "Replace link"}</button>
        {!s.linkOff && <button type="button" className="small secondary" onClick={() => run(() => send(`/api/suppliers/${s.id}/link`, {}, "DELETE"), "Link switched off.")}>Switch link off</button>}
      </p>
      <p role="status">{note}</p>
      <Form button="Save details" action={async (v) => {
        const [h, m] = v.until.split(":").map(Number);
        const { wedding } = await send<Got>(`/api/suppliers/${s.id}`, { name: v.name, role: v.role, phone: v.phone, email: v.email, bookedUntil: v.until ? h * 60 + m + (h < 6 ? 1440 : 0) : null }, "PATCH");
        live.take(wedding);
        return "Saved.";
      }}>
        <Field label="Name" name="name" defaultValue={s.name} maxLength={120} />
        <Field label="What they do" name="role" defaultValue={s.role} required={false} maxLength={80} />
        <Field label="Phone" name="phone" type="tel" defaultValue={s.phone} required={false} />
        <Field label="Email" name="email" type="email" defaultValue={s.email} required={false} />
        <Field label="Booked until" name="until" type="time" required={false} defaultValue={until === undefined ? "" : `${String(Math.floor(until / 60) % 24).padStart(2, "0")}:${String(until % 60).padStart(2, "0")}`} hint="After this time we show overtime. Times before 6 AM count as the next morning." />
      </Form>
      {s.keep ? <p>{s.keep}</p> : sure ? <p role="group" aria-label={`Delete ${s.name}?`}>Delete {s.name}? Their link stops working.{s.kept && " The times you sent them and their answers go too."} <button type="button" className="small danger" onClick={() => run(async () => { const g = await send<Got>(`/api/suppliers/${s.id}`, {}, "DELETE"); onDone(); return g; }, "")}>Yes, delete</button> <button type="button" className="small secondary" autoFocus onClick={() => setSure(false)}>Keep them</button></p>
        : <button type="button" className="quiet" onClick={() => setSure(true)}>Delete {s.name}</button>}
      {standing(s).tone === "ok" && s.answerAt && <p>Confirmed on {moment(s.answerAt)}.</p>}
      {/* A copy that the phone kept from before may not have the list. */}
      {s.earlier?.length > 0 && <details><summary>Earlier times and answers ({s.earlier.length})</summary><ol className="history">{s.earlier.map((e, k) => <Before key={k} e={e} clock={live.w.clock} />)}</ol></details>}
    </div>
  );
}

const moment = (at: string) => new Date(at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

function Before({ e, clock }: { e: Earlier; clock: Wedding["clock"] }) {
  const on = e.answerAt ? ` on ${moment(e.answerAt)}` : "";
  return (
    <li>
      <strong>{e.answer === "ok" ? `Confirmed${on}` : e.answer === "cant" ? `Couldn't make it, answered${on}` : "No answer"}</strong>
      {e.answerNote && <span>&ldquo;{e.answerNote}&rdquo;</span>}
      {e.toldAt && <span>Sent on {moment(e.toldAt)}{e.by && ` by ${e.by}`}</span>}
      <span>{e.times.filter(active).sort((a, b) => a.start - b.start).map((i) => `${show(i.start, clock)} ${i.title}`).join(", ")}</span>
    </li>
  );
}
