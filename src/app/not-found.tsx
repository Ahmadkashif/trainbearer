import Link from "next/link";
import { Door } from "@/client/door";
export default function NotFound() {
  return <Door title="This page does not exist"><p>It may have been deleted, or the address is not complete.</p><p><Link className="button" href="/app">Go to your weddings</Link></p></Door>;
}
