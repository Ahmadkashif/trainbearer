import type { Metadata } from "next";
import study from "@/engine/study.json";
export const metadata: Metadata = { title: "How we work out the times", description: "The rules behind each choice, what we measured, and what we have not tested." };
export default function Page() {
  const t = study.total;
  return (
    <article className="prose">
      <h1>How we work out the times</h1>
      <h2>What it takes into account</h2>
      <p>Each part of the day has a start, a length and a shortest length. A part can wait for others, have a fixed start, or have to be over by a set time. When one part is late, Trainbearer looks for new times that keep all of these, in this order:</p>
      <ol>
        <li>Keep fixed starts and hard finishes, such as sunset photos and the hour when the venue closes.</li>
        <li>Use the free time that is already in the plan.</li>
        <li>Shorten the parts that you allowed to be shortened, starting with those you marked &ldquo;first&rdquo;.</li>
        <li>Avoid overtime for suppliers with booked hours.</li>
        <li>Change as few times as possible.</li>
      </ol>
      <p>If the limits can&apos;t all be kept, it says which one is missed and by how many minutes. It never hides that. No language model is involved, so the same delay on the same day always gives the same choices.</p>
      <h2>What we measured</h2>
      <p>We took five sample wedding timelines that were published online and made them late in {t.cases} ways, by 10 to 45 minutes. Then we counted how often the day ran past the venue&apos;s closing time.</p>
      <table className="prices"><thead><tr><th scope="col">Way of working</th><th scope="col">Days that ran over</th><th scope="col">Suppliers to tell, all cases</th></tr></thead><tbody>
        <tr><th scope="row">Move everything after it</th><td>{t.shiftBroke} of {t.cases}</td><td>{t.shiftTold}</td></tr>
        <tr><th scope="row">Use free time, shorten nothing</th><td>{t.bufferBroke} of {t.cases}</td><td>{t.bufferTold}</td></tr>
        <tr><th scope="row">Trainbearer&apos;s first choice</th><td>{t.planBroke} of {t.cases}</td><td>{t.planTold}</td></tr>
      </tbody></table>
      <h2>What this does not show</h2>
      <p>Most of the gain comes from using free time, which a careful planner does too. These were five tidy sample timelines, not real days, and our own rules decided what may be shortened. Trainbearer cut {t.cut} planned minutes in all to get there. Real days will be harder. We have not measured it at a wedding yet.</p>
      <h2>Your judgement comes first</h2>
      <p>Trainbearer can&apos;t see that the light is going, or that the bride&apos;s father needs a minute. It gives you choices with their costs. You pick, and you can undo.</p>
    </article>
  );
}
