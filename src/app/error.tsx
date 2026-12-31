"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="supplier"><h1>Something went wrong</h1><p>Your saved work is safe. Changes that were waiting for a signal are still on this device.</p><p><button type="button" onClick={reset}>Try again</button></p></main>;
}
