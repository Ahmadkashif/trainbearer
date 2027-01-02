import type { Metadata } from "next";
import Link from "next/link";
import { dayText, plural } from "@/client/words";
import { dayNow } from "@/product/clock";
import { dayBefore, listWeddings, type WeddingLine } from "@/product/weddings";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Weddings" };

export default async function Page() {
  const ws = await pageWorkspace();
  const all = listWeddings(ws.id);
  // Late parties run into the next day.
  const yesterday = dayBefore(dayNow(ws));
  const past = all.filter((w) => w.date < yesterday).reverse();
  const next = all.filter((w) => w.date >= yesterday);
  return (
    <>
      <div className="title-row"><h1>Weddings</h1>{all.length > 0 && <Link className="button" href="/app/new">New wedding</Link>}</div>
      {all.length === 0 && (
        <section className="empty">
          <h2>Bring in your first wedding</h2>
          <ol className="steps"><li>Paste your timeline and your vendor list.</li><li>Check what can&apos;t move and what can be shortened.</li><li>Send each vendor the link to their own times.</li></ol>
          <Link className="button big" href="/app/new">Start a wedding</Link>
        </section>
      )}
      {next.length > 0 && <List of={next} />}
      {past.length > 0 && <section aria-labelledby="past" className="weddings-past"><h2 id="past">Past</h2><List of={past} /></section>}
    </>
  );
}

function List({ of }: { of: WeddingLine[] }) {
  return (
    <ul className="weddings">{of.map((w) => (
      <li key={w.id}><Link href={`/app/w/${w.id}`}>
        <span className="weddings-date">{dayText(w.date)}</span>
        <strong>{w.name}</strong>
        <span>{[w.venue, plural(w.parts, "part"), w.suppliers ? `${w.ok} of ${plural(w.suppliers, "vendor")} confirmed` : "no vendors yet"].filter(Boolean).join(", ")}</span>
        {w.cant > 0 && <span className="status" data-tone="bad">{w.cant} can&apos;t make it</span>}
      </Link></li>
    ))}</ul>
  );
}
