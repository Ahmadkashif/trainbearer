import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { SignUpForm } from "@/client/account-forms";
import { billingOn } from "@/server/plans";
import { Door } from "@/client/door";
export const metadata: Metadata = { title: "Create account", description: "Start a free trial. No card needed." };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Door title="Create your account" foot={<p>Have an account? <Link href="/sign-in">Sign in</Link></p>}><p>{billingOn() ? `Free for ${product.trialDays} days` : "Free while we're starting out"}, for up to {product.trial.limits.weddings} weddings to come. No card needed.</p><SignUpForm /></Door>;
}
