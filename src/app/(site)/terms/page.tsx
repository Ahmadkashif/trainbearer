// DRAFT. A lawyer must review this page before launch, and the owner must add the company's name, address and governing law.
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms", description: "The rules for using Trainbearer." };
export default function Page() {
  return (
    <article className="prose">
      <h1>Terms</h1>
      <h2>What you get</h2>
      <p>The use of Trainbearer to plan wedding days and to give suppliers their times, for as long as your trial or plan runs.</p>
      <h2>What stays with you</h2>
      <p>Your plans and contacts are yours. You can download them at any time.</p>
      <h2>What you are responsible for</h2>
      <p>The decisions on the day. Trainbearer suggests times and you choose them. Check that important messages arrived, because phones, email and networks can fail. Enter only suppliers who expect to hear from you, and follow the law on messages where you work.</p>
      <h2>What is not allowed</h2>
      <p>Sending messages that people did not ask for, trying to reach other people&apos;s data, or disturbing the service.</p>
      <h2>Paying and stopping</h2>
      <p>Plans are paid by the month and can be ended at any time. They then run to the end of the month that was paid.</p>
      <h2>If something goes wrong</h2>
      <p>We fix faults as fast as we can. We can&apos;t promise that the service never stops, so keep a printed run sheet at every wedding.</p>
    </article>
  );
}
