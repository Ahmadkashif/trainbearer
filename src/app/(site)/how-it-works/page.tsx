import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
export const metadata: Metadata = { title: "How it works", description: "From a pasted timeline to confirmed suppliers, and what happens when the day runs late." };

function Way({ from, steps, shot, alt, wide }: { from: number; steps: [string, ReactNode][]; shot: string; alt: string; wide?: boolean }) {
  return (
    <div className="way" data-wide={wide || undefined}>
      <ol start={from}>{steps.map(([name, text]) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}</ol>
      <img src={`/shots/${shot}.webp`} alt={alt} width={wide ? 1280 : 360} height={wide ? 800 : 740} loading="lazy" />
    </div>
  );
}

export default function Page() {
  return (
    <article className="ways">
      <h1>How a wedding goes through Trainbearer</h1>
      <section aria-labelledby="before">
        <h2 id="before">Before the day</h2>
        <Way wide from={1} shot="new-laptop" alt="A pasted timeline, read into 20 parts with their times, lengths and suppliers" steps={[
          ["Paste the timeline", "One part on a line, in the way you write it now. Excel, Word and text files work too."],
          ["Check what was read", "Trainbearer suggests what waits for what, which parts can be cut and by how much, and what can't move, such as sunset photos. You decide."],
          ["Read the warnings", "A photographer in two places at once, a part planned past closing time, a supplier with no phone number."]]} />
        <Way from={4} shot="supplier-phone" alt="A videographer's own page, with their times and two buttons: OK, or I can't make this" steps={[
          ["Send the links", <>Every supplier gets their own times and answers OK or &ldquo;I can&apos;t make this&rdquo;. You can remind the ones who have not answered.</>]]} />
      </section>
      <section aria-labelledby="late" className="ways-late">
        <h2 id="late">When something runs late</h2>
        <div className="ways-row">
        <Way from={1} shot="day-phone" alt="The day screen: the ceremony is on now, with buttons from 5 to 45 minutes late" steps={[
          ["Say how late", "The day screen already shows what is on now. Tap +20."]]} />
        <Way from={2} shot="choose-phone" alt="What to do about a ceremony that starts 20 minutes late, with a button to tell 5 suppliers" steps={[
          ["Pick a way to go on", "Each choice lists the minutes it cuts, the limits it misses and any overtime. Nothing changes until you pick."],
          ["Tell the suppliers", "Only those whose own times changed."]]} />
        <Way from={4} shot="cant-phone" alt="An answer at the top of the day screen: Small Hours can't make the new times, with the reason and a button to call them" steps={[
          ["Watch the answers", "If someone can't make it, their reason and a call button come to the top of your screen."]]} />
        </div>
      </section>
      <section className="ways-end">
        <div><h2>How messages go out</h2><p>Suppliers with an email address get an email. For the others, a Text button opens your phone&apos;s own messages with the words filled in. You press send. WhatsApp works the same way.</p></div>
        <div><h2>Afterwards</h2><p>The history shows each change, who made it and when. Download the run sheet as a PDF, a spreadsheet or a calendar file, or copy the wedding as a start for the next one.</p></div>
        <p><Link className="button big" href="/sign-up">Start a free trial</Link></p>
      </section>
    </article>
  );
}
