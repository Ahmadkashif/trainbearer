import type { Metadata } from "next";
import { ContactForm } from "@/client/contact-form";
export const metadata: Metadata = { title: "Contact", description: "Ask a question or report a problem." };
export default function Page() {
  return <article className="prose"><h1>Write to us</h1><p>If a timeline was read wrongly, paste a few of its lines. Please leave out names and phone numbers.</p><ContactForm /></article>;
}
