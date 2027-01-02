import { expect, test } from "vitest";
import { standing, untold, waitingToTell, withTexts } from "@/client/words";
import { samplePlan } from "@/product/sample";
import type { Wedding } from "@/product/shapes";
import type { Op } from "@/sync";
import { signUp } from "./helpers";

test("a text from the planner's phone counts at once, before the server knows of it", async () => {
  const p = await signUp();
  const { id } = await p.ok("POST", "/api/weddings", { name: "Kim and Lee", date: "2030-06-01", venue: "", facts: "", ...samplePlan() });
  const w = (await p.ok("GET", `/api/weddings/${id}`)).wedding as Wedding, [s, other] = w.suppliers;
  const mail = { ...w, suppliers: w.suppliers.map((x) => ({ ...x, told: w.items.filter((i) => i.suppliers.includes(x.id)), toldAt: "2030-05-01T00:00:00.000Z", message: { channel: "email", status: "saved", text: "", at: "" } as const })) };
  const op = (o: Partial<Op>): Op => ({ id: "x", label: "", before: w.items, items: w.items, tell: [], texted: {}, ...o });
  expect(standing(mail.suppliers[0]).text).toBe("Email is off, not sent");
  const texted = op({ texted: { [s.id]: w.items } }), seen = withTexts(mail, [texted]);
  expect(seen.suppliers.slice(0, 2).map((x) => standing(x).text)).toEqual(["Texted from your phone", "Email is off, not sent"]);
  // New times by text: nobody still has to tell this vendor, and an answer to the older times no longer counts.
  const later = w.items.map((i) => (i.suppliers.includes(s.id) ? { ...i, start: i.start + 10 } : i));
  const ok = { ...mail, suppliers: mail.suppliers.map((x) => ({ ...x, answer: "ok" as const })) };
  const now = withTexts(ok, [op({ items: later, texted: { [s.id]: later } })]);
  expect(untold(ok, later).map((n) => n.supplier)).toContain(s.id);
  expect(untold(now, later).map((n) => n.supplier)).not.toContain(s.id);
  expect([standing(now.suppliers[0]).text, standing(now.suppliers[1]).text]).toEqual(["Texted from your phone", "Confirmed"]);
  // The same times again keep the answer.
  expect(standing(withTexts(ok, [texted]).suppliers[0]).text).toBe("Confirmed");
  // The last thing done decides, and without texts nothing is touched.
  const tell = op({ tell: [s.id, other.id] });
  expect([...waitingToTell([tell, texted])]).toEqual([other.id]); expect([...waitingToTell([texted, tell])]).toEqual([s.id, other.id]);
  expect(withTexts(mail, [tell])).toBe(mail);
});
