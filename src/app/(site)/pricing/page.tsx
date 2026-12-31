import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { billingOn } from "@/server/plans";
export const metadata: Metadata = { title: "Pricing", description: "Two monthly plans with public prices, and a free trial without a card." };
export const dynamic = "force-dynamic";
export default function Page() {
  const t = product.trial.limits;
  const rows = [["Weddings to come", "weddings"], ["People", "members"], ["Storage, MB", "storageMb"]] as const;
  return (
    <article className="prose">
      <h1>Pay for the weddings to come</h1>
      <p>Past weddings stay and don&apos;t count. Suppliers never pay and don&apos;t count as people.</p>
      <table className="prices">
        <thead><tr><td></td><th scope="col">Free trial<span>{billingOn() ? `${product.trialDays} days, no card` : "no card, no end date"}</span></th>{product.plans.map((p) => <th key={p.id} scope="col">{p.name}<span>${p.monthly} a month</span></th>)}</tr></thead>
        <tbody>{rows.map(([name, k]) => <tr key={k}><th scope="row">{name}</th><td>{t[k]}</td>{product.plans.map((p) => <td key={p.id}>{p.limits[k]}</td>)}</tr>)}
          <tr><th scope="row">Suppliers for each wedding</th><td>60</td>{product.plans.map((p) => <td key={p.id}>60</td>)}</tr></tbody>
      </table>
      {!billingOn() && <p className="notice">Free while we&apos;re starting out. We&apos;ll ask before we charge.</p>}
      <p><Link className="button big" href="/sign-up">Start a free trial</Link></p>
      <h2>What is in every plan</h2>
      <p>Everything the product does: re-planning, supplier links with answers, email messages, texts from your own phone, use without a signal, run sheets and history.</p>
      <h2>When a trial or a plan ends</h2>
      <p>You can still read and download all of it. You can&apos;t make changes until you choose a plan.</p>
    </article>
  );
}
