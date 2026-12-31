"use client";
import { Field, Form } from "./form";
import { send } from "./send";
export function ContactForm() {
  return (
    <Form button="Send message" action={async (v, f) => { await send("/api/contact", v); f.reset(); return "Your message has arrived. We answer by email."; }}>
      <Field label="Your name" name="name" autoComplete="name" maxLength={100} />
      <Field label="Email" name="email" type="email" autoComplete="email" maxLength={200} />
      <p data-part="field"><label htmlFor="message">Message</label><textarea id="message" name="message" rows={6} required maxLength={4000} /></p>
    </Form>
  );
}
