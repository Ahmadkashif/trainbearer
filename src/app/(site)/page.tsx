import Link from "next/link";
import { Demo } from "@/client/demo";
import { samplePlan } from "@/product/sample";

export default function Home() {
  const { items, suppliers } = samplePlan();
  return (
    <>
      <Demo items={items} suppliers={suppliers.map((s) => ({ id: s.id, name: s.name, role: s.role, bookedUntil: s.bookedUntil ?? undefined }))} />
      <section className="split">
        <div><h2>Two taps, standing in a field</h2><p>Tap how late it is. Look at the choices. Tap &ldquo;Tell 5 suppliers&rdquo;. Only the suppliers whose own times changed hear from you, and the message says the old time and the new one.</p><p>No signal? The new plan is worked out on your phone and kept there. Emails go out when the signal comes back, and texts can go from your own phone.</p></div>
        <img src="/shots/day-phone.webp" alt="The day screen on a phone: the ceremony is on now, with buttons for 5 to 45 minutes late" width="360" height="740" loading="lazy" />
      </section>
      <section className="split flip">
        <div><h2>Your suppliers install nothing</h2><p>Each one gets a link that opens their own times, without an account. They tap OK, or say why they can&apos;t make it, and you see it on your phone.</p><p>A link shows the last times you sent, never a plan you are still thinking about. You can switch it off at any moment.</p></div>
        <img src="/shots/supplier-phone.webp" alt="A supplier's page on a phone with new times, the old times crossed out, and an OK button" width="360" height="740" loading="lazy" />
      </section>
      <section className="wide-shot">
        <h2>Bring the timeline you already have</h2>
        <p>Paste it, or open the Excel or Word file. Trainbearer reads the times, works out what waits for what, and shows every line it could not read. You correct the rest.</p>
        <img src="/shots/new-laptop.webp" alt="A pasted timeline and what was read from it, side by side with the day drawn as cloth" width="1280" height="800" loading="lazy" />
      </section>
      <section className="closing">
        <h2>Test it on a day that already went wrong</h2>
        <p>Take the timeline of a wedding that ran late, paste it in, and see what you would have been told to do. It is free to try and needs no card.</p>
        <p><Link className="button big light" href="/sign-up">Start a free trial</Link></p>
      </section>
    </>
  );
}
