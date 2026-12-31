import { z } from "zod";
import { addressOf, answer, json } from "@/server/api";
import { db } from "@/server/db";
import { sendMail } from "@/server/email";
import { env } from "@/server/env";
import { limit } from "@/server/limit";

const Message = z.object({ name: z.string().trim().min(1, "Write your name").max(100), email: z.email("That email address does not look right").max(200), message: z.string().trim().min(1, "Write a message").max(4000) });

export const POST = (req: Request) => answer(req, async () => {
  const m = await json(req, Message, 20_000);
  limit(`contact:${addressOf(req.headers)}`, 5, 3600);
  const text = `From ${m.name}, ${m.email}\n\n${m.message}`;
  const to = env.named("CONTACT_EMAIL");
  // The message is always kept here, also when an email about it goes out.
  db().prepare("insert into outbox (to_address, subject, body, status) values ('contact page', ?, ?, 'saved')").run(`Message from ${m.name}`, text);
  if (to) await sendMail({ to, subject: "Message from the contact page", text });
});
