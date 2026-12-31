"use client";
import { useEffect, useState } from "react";
import { unsent } from "./use-wedding";
import { plural } from "./words";

/** Switches on the kept copy of this page. */
export function Offline() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(async () => {
      // The first visit was not seen by the worker, so keep this page and its files now.
      const pages = await caches.open("pages-1");
      const key = location.origin + location.pathname;
      if (!(await pages.match(key))) await pages.add(key);
      const files = await caches.open("files-1");
      const urls = performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.startsWith(`${location.origin}/_next/static/`) || u.endsWith(".woff2"));
      await Promise.all(urls.map(async (u) => { if (!(await files.match(u))) await files.add(u).catch(() => {}); }));
    }).catch(() => { /* Private windows may not allow this. The page still works with a signal. */ });
  }, []);
  return null;
}

/** Signs out and takes this person's weddings off the device. */
export function SignOut() {
  const [ask, setAsk] = useState(0);
  const [error, setError] = useState("");
  const go = async () => {
    try {
      const res = await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      if (!res.ok) throw new Error();
      for (const k of Object.keys(localStorage)) if (k.startsWith("trainbearer:")) localStorage.removeItem(k);
      if ("caches" in window) await caches.delete("pages-1").catch(() => {});
      window.location.assign("/");
    } catch { setError("You need a signal to sign out."); setAsk(0); }
  };
  return (
    <span className="sign-out">
      {ask ? <span role="group" aria-label="Sign out?">{plural(ask, "change is", "changes are")} not saved yet. <button type="button" className="quiet" onClick={go}>Sign out and lose them</button> <button type="button" className="quiet" autoFocus onClick={() => setAsk(0)}>Stay</button></span>
        : <button type="button" className="quiet" onClick={() => { const n = unsent(); if (n) setAsk(n); else void go(); }}>Sign out</button>}
      <span role="alert">{error}</span>
    </span>
  );
}
