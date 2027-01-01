import { expect, test } from "@playwright/test";
import { quietLink } from "./helpers";

test("a supplier's link names neither the product nor what it sells in its source", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "10.9.0.1" });
  await page.goto("/");
  const sample = await page.request.post("/api/sample", { headers: { origin: new URL(page.url()).origin }, data: {} });
  expect(sample.ok()).toBe(true);
  const { weddings } = await (await page.request.get("/api/weddings")).json();
  const { wedding } = await (await page.request.get(`/api/weddings/${weddings[1].id}`)).json();
  await page.goto(wedding.suppliers[0].link);
  await expect(page).toHaveTitle("Your times");
  await quietLink(page.request, wedding.suppliers[0].link);
});
