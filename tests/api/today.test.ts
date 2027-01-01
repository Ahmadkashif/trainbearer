import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { samplePlan } from "@/product/sample";
import { seedSample } from "@/product/seed";
import { usage } from "@/server/plans";
import { scoped } from "@/server/scoped";
import { setZone } from "@/server/zone";
import { type Person, signUp } from "./helpers";

let ws: { id: string };
vi.mock("@/server/page", () => ({ pageWorkspace: async () => ws }));
afterEach(() => { vi.useRealTimers(); });
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const make = (p: Person, name: string, date: string) => p.ok("POST", "/api/weddings", { name, date, venue: "Barn", facts: "", ...samplePlan() });
async function seen() {
  const { default: Page } = await import("@/app/app/page"), [next, past = ""] = renderToStaticMarkup(await Page()).split('id="past"');
  const names = (html: string) => [...html.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1]); return { next: names(next), past: names(past) };
}
const coming = (id: string) => usage(id).find((u) => u.name === "weddings")!.used;

// In America the day in UTC is one ahead, in Tokyo one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-12", "2027-01-13"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-12", "2027-01-13"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-13", "2027-01-14"]])("%s at %s: yesterday's wedding is still on, the one before it is past", async (zone, now, before, yesterday) => {
  at(now); const p = await signUp(); ws = { id: p.ws }; setZone(ws, zone);
  await make(p, "Before", before); await make(p, "Yesterday", yesterday);
  expect(await seen()).toEqual({ next: ["Yesterday"], past: ["Before"] });
  expect(coming(p.ws)).toBe(1);
});
test("the sample's weddings go by the visitor's zone", async () => {
  at("2027-01-15T01:00:00Z"); const days = async (zone: string) => {
    const s = await signUp(); setZone({ id: s.ws }, zone); await seedSample({ id: s.ws, data: scoped(s.ws) });
    return (await s.ok("GET", "/api/weddings")).weddings.map((w: { date: string }) => w.date).sort() as string[];
  };
  const [la, tokyo] = [await days("America/Los_Angeles"), await days("Asia/Tokyo")];
  expect(la).toContain("2027-01-14"); expect(tokyo).toContain("2027-01-15");
});
