// DRAFT. A lawyer must review this page before launch, and the owner must add the company's name and address.
import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What we store, why, and how to delete it." };
export default function Page() {
  return (
    <article className="prose">
      <h1>Privacy</h1>
      <h2>What we store</h2>
      <p><strong>About you:</strong> your name, email address, a scrambled form of your password, and the address your device connects from, which we use to stop misuse.</p>
      <p><strong>About your weddings:</strong> the plans, the names, phone numbers and email addresses of suppliers that you enter, the messages sent to them, and their answers.</p>
      <p><strong>On your device:</strong> a sign-in cookie, and a copy of the weddings you open so that they work without a signal. Signing out removes that copy.</p>
      <h2>What we don&apos;t do</h2>
      <p>We don&apos;t sell data, show advertising or use tracking cookies. Timeline files are read on your device and are not sent to us. We store only the plan you create from them.</p>
      <h2>Who else handles it</h2>
      <p>The companies that send our email and, once they are switched on, our text messages and payments. They get only what they need for that.</p>
      <h2>Suppliers</h2>
      <p>The planner decides which suppliers to enter. If you are a supplier and want your details changed or deleted, ask the planner, or <Link href="/contact">write to us</Link>.</p>
      <h2>How long we keep it</h2>
      <p>Until you delete it. Deleting a wedding, a workspace or your account deletes its data at once from the live system. Backups are overwritten later. Sample weddings are deleted after about 24 hours.</p>
      <h2>Your rights</h2>
      <p>You can download or delete your data yourself, under Workspace and Account. For anything else, <Link href="/contact">write to us</Link>.</p>
    </article>
  );
}
