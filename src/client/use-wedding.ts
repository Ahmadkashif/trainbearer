"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Item } from "../engine";
import type { Wedding } from "../product/shapes";
import { add, arrived, canRedo, current, flush, samePlan, settle, start, type Choice, type Doc, type Op, type Reply, type State } from "../sync";
import { waitingToTell, withTexts } from "./words";

type Kept = { w: Wedding; sync: State };
export const keyOf = (id: string) => `trainbearer:${id}`;
const docOf = (w: Wedding): Doc => ({ version: w.version, items: w.items, by: w.by });
const newId = () => crypto.randomUUID();

/** Changes that are not yet on the server, for all weddings on this device. */
export const unsent = () => Object.keys(localStorage).filter((k) => k.startsWith("trainbearer:")).reduce((n, k) => { try { return n + ((JSON.parse(localStorage.getItem(k)!) as Kept).sync.queue.length || 0); } catch { return n; } }, 0);

function load(initial: Wedding): Kept {
  const fresh: Kept = { w: initial, sync: start(docOf(initial)) };
  try {
    const kept = JSON.parse(localStorage.getItem(keyOf(initial.id)) ?? "null") as Kept | null;
    if (!kept?.sync?.doc) return fresh;
    // The page may be an old copy that the phone kept for times without signal.
    const w = kept.w.version > initial.version ? kept.w : initial;
    return { w, sync: kept.sync.queue.length ? kept.sync : start(docOf(w)) };
  } catch { return fresh; }
}

export type Signal = "saved" | "saving" | "offline";

/** One wedding on this device: shows changes at once, keeps them through a loss of signal, and sends them when it can. */
export function useWedding(initial: Wedding) {
  const [kept, setKept] = useState<Kept>(() => ({ w: initial, sync: start(docOf(initial)) }));
  const [signal, setSignal] = useState<Signal>("saved");
  const [problem, setProblem] = useState<{ text: string; signedOut: boolean } | null>(null);
  const ref = useRef(kept);
  const busy = useRef(false);

  const put = useCallback((f: (k: Kept) => Kept) => {
    const k = f(ref.current);
    if (k === ref.current) return;
    ref.current = k;
    setKept(k);
    try { localStorage.setItem(keyOf(k.w.id), JSON.stringify(k)); } catch { /* A full or closed store. The change still goes out while the page is open. */ }
  }, []);

  const push = useCallback(async () => {
    if (busy.current || !ref.current.sync.queue.length) return;
    busy.current = true;
    setSignal("saving");
    setProblem(null);
    const send = async (base: number, op: Op): Promise<Reply> => {
      const { id, label, tell, texted, remind } = op;
      const res = await fetch(`/api/weddings/${ref.current.w.id}/save`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, base, label, tell, texted, remind, items: samePlan(op.before, op.items) ? null : op.items }) });
      if (!res.ok) {
        const text = ((await res.json().catch(() => ({}))) as { error?: string }).error;
        // The server understood and said no. Trying again by itself would not help.
        if (res.status < 500 && res.status !== 429) setProblem({ text: text ?? "That could not be saved.", signedOut: res.status === 401 });
        throw new Error(text);
      }
      const { ok, wedding } = (await res.json()) as { ok: boolean; wedding: Wedding };
      put((k) => ({ ...k, w: wedding }));
      return { ok, doc: docOf(wedding) };
    };
    const end = await flush(() => ref.current.sync, (f) => put((k) => ({ ...k, sync: f(k.sync) })), send, newId);
    setSignal(end === "waiting" ? "offline" : "saved");
    busy.current = false;
  }, [put]);

  const pull = useCallback(async () => {
    try {
      const res = await fetch(`/api/weddings/${ref.current.w.id}`, { cache: "no-store" });
      if (!res.ok) return;
      const { wedding } = (await res.json()) as { wedding: Wedding };
      put((k) => (wedding.version < k.w.version ? k : { w: wedding, sync: arrived(k.sync, docOf(wedding)) }));
      setSignal((s) => (s === "offline" && !ref.current.sync.queue.length ? "saved" : s));
      if (ref.current.sync.queue.length && !ref.current.sync.clash) void push();
    } catch { setSignal("offline"); }
  }, [put, push]);

  useEffect(() => {
    ref.current = load(initial);
    setKept(ref.current);
    void push();
    const beat = setInterval(() => { if (document.visibilityState === "visible") void pull(); }, 5000);
    const wake = () => { if (document.visibilityState === "visible") void pull(); };
    // Another tab of the same browser made a change.
    const other = (e: StorageEvent) => { if (e.key === keyOf(initial.id) && e.newValue) { ref.current = JSON.parse(e.newValue) as Kept; setKept(ref.current); } };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("storage", other);
    return () => { clearInterval(beat); window.removeEventListener("online", wake); document.removeEventListener("visibilitychange", wake); window.removeEventListener("storage", other); };
    // The first page load decides. Later news comes through pull().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = useCallback((op: { label: string; items?: Item[] } & Partial<Pick<Op, "tell" | "texted" | "delay" | "remind">>) => {
    put((k) => ({ ...k, sync: add(k.sync, { ...op, id: newId(), items: op.items ?? current(k.sync) }) }));
    void push();
  }, [put, push]);

  return {
    w: useMemo(() => withTexts(kept.w, kept.sync.queue), [kept]),
    items: useMemo(() => current(kept.sync), [kept.sync]),
    waiting: kept.sync.queue.length,
    signal, problem, change,
    clash: kept.sync.clash,
    canRedo: canRedo(kept.sync),
    /** What this phone knows about each supplier, with changes that still wait. */
    pendingTell: useMemo(() => waitingToTell(kept.sync.queue), [kept.sync]),
    settle: useCallback((c: Choice) => { put((k) => ({ ...k, sync: settle(k.sync, c, newId) })); void push(); }, [put, push]),
    /** Gives up on changes that the server refused. */
    discard: useCallback(() => { setProblem(null); put((k) => ({ ...k, sync: start(docOf(k.w)) })); }, [put]),
    /** Takes a wedding that another request returned. */
    take: useCallback((w: Wedding) => put((k) => ({ w, sync: arrived(k.sync, docOf(w)) })), [put]),
  };
}
export type Live = ReturnType<typeof useWedding>;
