import type { Metadata } from "next";
import Link from "next/link";
import { Door } from "@/client/door";
import { ForgotForm } from "@/client/account-forms";
export const metadata: Metadata = { title: "Reset your password" };
export default function Page() { return <Door title="Reset your password" foot={<p><Link href="/sign-in">Back to sign in</Link></p>}><p>We send a link to your email address.</p><ForgotForm /></Door>; }
