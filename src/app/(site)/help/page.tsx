import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Help", description: "Reading timelines, working without a signal, supplier links and messages." };
const QA: [string, string][] = [
  ["How should I write my timeline?", "One part on a line, starting with the time: \"4:00 PM - 4:30 PM Ceremony (photographer, florist) @ Orchard\". Names in brackets are the suppliers who need to know. The place after @ is optional. If there is no end time, we suggest a length."],
  ["Can it read my PDF?", "Not directly. Open the PDF, select the timeline, copy it and paste it. Excel, Word, CSV and text files can be opened as they are."],
  ["What is the difference between \"Starts late\" and \"Runs over\"?", "\"Starts late\" means it has not begun and will begin later than planned. \"Runs over\" means it has begun and will end later than planned."],
  ["What happens without a signal?", "Open the wedding on your phone once while you have a signal. After that the page opens without one. New times are worked out and kept on the phone, and go to the server when the signal returns. Don't sign out or clear the browser before the top of the page says \"Saved\"."],
  ["Two of us changed the plan at the same time. What now?", "If you changed different parts, both changes are kept. If you changed the same times, we show you both and you choose. Nobody is told until you do."],
  ["A supplier has no email address.", "After you tap \"Tell\", a Text button appears next to their name. It opens your phone's messages with the words filled in. You press send."],
  ["Can a supplier see the whole day?", "No. They see their own parts, the date, the venue and what you wrote under \"What every supplier should know\"."],
  ["A supplier passed their link on. Can I stop it?", "Yes. Open Suppliers, then \"Link and details\", then \"Replace link\". The old one stops working at once. Links also end 30 days after the wedding."],
  ["I sent the wrong times.", "Tap \"Undo the last change\". Then the day screen offers to tell the suppliers their earlier times again."],
  ["Can I see what a supplier answered before?", "Yes. Open Suppliers, then \"Link and details\", then \"Earlier times and answers\". It lists the times you sent before the last ones, who sent them, and what the supplier said."],
  ["Who can delete a wedding or a supplier?", "Anyone in the workspace, until times are sent. After that only an owner can. Deleting a wedding also deletes its plan, links and answers."],
  ["Can I print the run sheet?", "Yes. Under Run sheet, choose everyone or one supplier, then PDF or Print."],
];
export default function Page() {
  return (
    <article className="prose">
      <h1>Help</h1>
      {QA.map(([q, a]) => <section key={q}><h2 className="q">{q}</h2><p>{a}</p></section>)}
      <p>Something else? <Link href="/contact">Write to us</Link>.</p>
    </article>
  );
}
