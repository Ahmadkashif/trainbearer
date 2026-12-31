import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/client/print-button";
import { dayText } from "@/client/words";
import { end, show } from "@/engine";
import { lines } from "@/product/sheet";
import { readWedding } from "@/product/weddings";
import { Oops } from "@/server/errors";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Print the run sheet" };

export default async function Page({ params, searchParams }: PageProps<"/app/w/[id]/print">) {
  const ws = await pageWorkspace();
  const { id } = await params;
  const { supplier } = await searchParams;
  let w;
  try { w = readWedding(ws, id); } catch (e) { if (e instanceof Oops && e.status === 404) notFound(); throw e; }
  const who = w.suppliers.find((s) => s.id === supplier);
  return (
    <article className="print">
      <p className="buttons no-print"><PrintButton /><Link className="button secondary" href={`/app/w/${id}#sheet`}>Back</Link></p>
      <h1>{who ? `${w.name}: times for ${who.name}` : w.name}</h1>
      <p>{dayText(w.date)}{w.venue && `, ${w.venue}`}</p>
      {w.facts && <p className="facts">{w.facts}</p>}
      <table className="print-table"><thead><tr><th scope="col">Time</th><th scope="col">What</th><th scope="col">Where</th><th scope="col">Who</th></tr></thead>
        <tbody>{lines(w, who?.id).map((i) => <tr key={i.id}><td>{show(i.start, w.clock)}{i.length > 0 && ` to ${show(end(i), w.clock)}`}</td><th scope="row">{i.title}{i.fixed && <span> (can&apos;t move)</span>}</th><td>{i.place}</td><td>{i.suppliers.map((s) => w.suppliers.find((x) => x.id === s)?.name).filter(Boolean).join(", ")}</td></tr>)}</tbody></table>
    </article>
  );
}
