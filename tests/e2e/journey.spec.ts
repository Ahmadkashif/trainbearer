import { expect, test, type Page } from "@playwright/test";
import { SAMPLE_SUPPLIERS, SAMPLE_TIMELINE } from "../../src/product/sample";
import { checkPage, lastMail, linkIn, moments, newEmail, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
let n = 0;
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${info.project.name === "phone" ? 2 : 1}.${info.workerIndex % 250}.${++n}` }); });

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "This wedding" }).getByRole("link", { name }).click();
const today = (page: Page) => page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
/** Clicks something behind the menu button. */
async function menu(page: Page, role: "link" | "button", name: string) { await page.getByText("Menu", { exact: true }).click(); await page.getByRole(role, { name, exact: true }).click(); }

async function create(page: Page, date = "2030-06-01") {
  await page.goto("/app/new");
  await page.getByLabel("Wedding", { exact: true }).fill("Kim and Lee");
  await page.getByLabel("Date").fill(date);
  await page.getByLabel("Venue").fill("Quillmere Barn");
  await page.getByLabel("Timeline", { exact: true }).fill(`${SAMPLE_TIMELINE}\nBring umbrellas`);
  await page.getByLabel("Vendors", { exact: true }).fill(SAMPLE_SUPPLIERS);
  await expect(page.getByText("Line 21: Bring umbrellas")).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Create with 20 parts and 8 vendors" }).click();
  await page.waitForURL("**/app/w/**");
  await expect(page.getByRole("heading", { name: "Kim and Lee" })).toBeVisible();
}

test("paste a wedding, tell the vendors, run late, hear back, undo and download", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await signUp(page);
  await expect(page.getByRole("heading", { name: "Bring in your first wedding" })).toBeVisible();
  await checkPage(page);
  await page.clock.install({ time: new Date(`${await today(page)}T16:05:00`) });
  await create(page, await today(page));

  // Correct one part.
  await page.getByRole("button", { name: /Change Bouquet toss/ }).click();
  await page.getByLabel("Name").fill("Bouquet and garter");
  await checkPage(page);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: /Change Bouquet and garter/ })).toBeVisible();

  await tab(page, "Vendors");
  await page.getByRole("button", { name: "Tell 8 vendors" }).click();
  await expect(page.getByText("Email is off, not sent").first()).toBeVisible();
  await checkPage(page);
  const link = linkIn(lastMail("films@example.com"));

  // Two taps on the day.
  await tab(page, "Day");
  await expect(page.locator("#now-title")).toHaveText("Ceremony");
  await checkPage(page);
  await page.getByRole("button", { name: "20 minutes late" }).click();
  await checkPage(page);
  await page.getByRole("button", { name: "Tell 5 vendors" }).click();
  await expect(page.getByRole("heading", { name: "New times for 5 vendors" })).toBeVisible();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(lastMail("films@example.com")).toContain("Ceremony now 4:20 PM (was 4:00 PM)");

  // The videographer opens the link without an account.
  const other = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const theirs = await other.newPage();
  await theirs.goto(link);
  await expect(theirs.getByRole("heading", { name: "Times for Plumbline Films" })).toBeVisible();
  await expect(theirs.getByText("4:20 PM")).toBeVisible();
  await expect(theirs.getByText("Dinner")).toHaveCount(0);
  await checkPage(theirs);
  await theirs.getByRole("button", { name: "I can't make this" }).click();
  await theirs.getByLabel(/need to know/).fill("We have to leave at 5:30 for another wedding");
  await theirs.getByRole("button", { name: "Send" }).click();
  await expect(theirs.getByText("You said you can't make these times")).toBeVisible();
  await page.clock.runFor(6000);
  await expect(page.getByRole("heading", { name: "Plumbline Films can't make the new times" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Undo the last change" }).click();
  await expect(page.getByRole("button", { name: "Tell 5 vendors" })).toBeVisible();

  await tab(page, "Run sheet");
  await checkPage(page);
  for (const [name, end] of [["PDF", "pdf"], ["Spreadsheet", "csv"], ["Calendar", "ics"]]) {
    const got = page.waitForEvent("download");
    await page.getByRole("link", { name, exact: true }).click();
    expect((await got).suggestedFilename()).toBe(`Kim and Lee, run sheet.${end}`);
  }
  await expect(page.getByText(/Undid: Ceremony/).first()).toBeVisible();
  await page.getByRole("link", { name: "Print" }).click();
  await expect(page.getByRole("table")).toContainText("Bouquet and garter");
  await checkPage(page);
  await other.close();
  expect(errors).toEqual([]);
});

test("with no signal the plan still changes, survives a reload, and is sent once later", async ({ page, context }) => {
  await signUp(page, "Offline");
  const date = await today(page);
  await create(page, date);
  await tab(page, "Vendors");
  await page.getByRole("button", { name: "Tell 8 vendors" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const url = page.url().split("#")[0];
  await page.goto(url);
  await expect.poll(() => page.evaluate(async () => !!(await (await caches.open("pages-1")).match(location.origin + location.pathname)) && !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Kim and Lee" })).toBeVisible();

  await context.setOffline(true);
  const late = page.getByRole("listitem").filter({ hasText: "Load-out" }).getByRole("button", { name: /^Late/ });
  if (await late.count()) await late.click();
  await page.getByRole("button", { name: "15 minutes late" }).click();
  await page.getByRole("button", { name: /^Tell \d+ vendor/ }).click();
  await expect(page.getByText("No signal, 1 change waiting")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No signal, 1 change waiting")).toBeVisible();
  const before = lastMail("kitchen@example.com");
  await context.setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
  expect(lastMail("kitchen@example.com")).not.toBe(before);
  await tab(page, "Run sheet");
  await expect(page.locator(".history li").filter({ hasText: "15 minutes late" })).toHaveCount(1);
});

test("invite a colleague, reset the password, export and delete", async ({ page, browser }) => {
  const email = await signUp(page);
  await create(page);
  const guest = newEmail("guest");
  await page.goto("/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles"); await checkPage(page);
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await expect(theirs.getByRole("link", { name: /Kim and Lee/ })).toBeVisible();
  // Times are sent, answered and sent again. From then on the colleague can't delete that supplier or the wedding, and sees what was said before.
  await page.goto("/app"); await page.getByRole("link", { name: /Kim and Lee/ }).click();
  await tab(page, "Vendors");
  await page.getByRole("button", { name: "Tell 8 vendors" }).click();
  await expect(page.getByText("Email is off, not sent").first()).toBeVisible();
  const film = await other.newPage();
  await film.goto(linkIn(lastMail("films@example.com")));
  await film.getByRole("button", { name: "I can't make this" }).click();
  await film.getByLabel(/need to know/).fill("We have to leave at 5:30 for another wedding");
  await film.getByRole("button", { name: "Send" }).click();
  await expect(film.getByText("You said you can't make these times")).toBeVisible();
  await film.getByRole("button", { name: "OK, I have these times" }).click();
  await expect(film.getByText("You confirmed these times")).toBeVisible();
  await theirs.getByRole("link", { name: /Kim and Lee/ }).click();
  await tab(theirs, "Vendors");
  await theirs.getByRole("button", { name: "Link and details for Plumbline Films" }).click();
  await expect(theirs.getByText("Times were sent to Plumbline Films, so their record is kept. Only an owner can delete it. Ask Owner.")).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Delete Plumbline Films" })).toHaveCount(0);
  await theirs.getByText("Earlier times and answers (1)").click();
  await expect(theirs.getByText("We have to leave at 5:30 for another wedding")).toBeVisible();
  const [what, sent] = await Promise.all([theirs.locator(".history strong").first().boundingBox(), theirs.locator(".history li").first().getByText(/^Sent on/).boundingBox()]); expect(sent!.y).toBeGreaterThanOrEqual(what!.y + what!.height - 1); // one under the other, or a phone squeezes them
  await checkPage(theirs);
  await tab(theirs, "Run sheet");
  await expect(theirs.getByText("Times were sent to vendors of this wedding, so it is kept. Only an owner can delete it. Ask Owner.")).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Delete wedding" })).toHaveCount(0);
  await checkPage(theirs);
  // The owner is told what goes, and can.
  await page.getByRole("button", { name: "Link and details for Plumbline Films" }).click();
  await page.getByRole("button", { name: "Delete Plumbline Films" }).click();
  await expect(page.getByText("The times you sent them and their answers go too.")).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByRole("button", { name: "Link and details for Plumbline Films" })).toHaveCount(0);
  await film.reload();
  await expect(film.getByRole("heading", { name: "This link does not work anymore" })).toBeVisible();
  await theirs.goto("/app/settings");
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await expect(theirs.getByText("Pacific. An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await other.close();

  await page.goto("/app");
  await menu(page, "button", "Sign out");
  await page.waitForURL(/:\d+\/$/);
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  await expect(page.getByRole("link", { name: /Kim and Lee/ })).toBeVisible();

  await menu(page, "link", "History");
  await expect(page.getByText("Wedding added, Kim and Lee")).toBeVisible();
  await expect(page.getByText("Time zone changed, America/Los_Angeles")).toBeVisible();
  await page.goto("/app/settings");
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("try the sample without an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is sample data")).toBeVisible();
  await expect(page.getByRole("link", { name: /Priya and Sam/ })).toContainText("can't make it");
  await page.locator("header").getByText("Menu", { exact: true }).click();
  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByText(/Ceremony starts 20 minutes late/)).toBeVisible();
  await page.goBack();
  await page.getByRole("link", { name: /Rosa and Jamie/ }).click();
  await expect(page.locator("#now-title")).toHaveText("Ceremony");
  await page.getByRole("button", { name: "30 minutes late" }).click();
  await page.getByRole("button", { name: /^Tell \d vendor/ }).click();
  await expect(page.getByText("Sample, nothing sent").first()).toBeVisible();
});

test("the sample has one day, and only its own wedding is on now", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await page.waitForURL("**/app");
  const days = page.locator(".weddings-date");
  await expect(days).toHaveText([/^Sat, Aug \d+, 20\d\d$/, /^Sat, Aug \d+, 20\d\d$/, /^Sat, Jul \d+, 20\d\d$/]);
  const day = await days.first().textContent();
  await page.getByRole("link", { name: /Rosa and Jamie/ }).click();
  const clock = page.locator(".sample-clock");
  await expect(clock).toHaveText(`Sample clock: ${day}, 4:05 PM Skip 30 min`);
  await checkPage(page);
  await page.getByRole("button", { name: "Skip 30 min" }).click();
  await expect(clock).toContainText(`${day}, 4:35 PM`);
  for (const other of ["Priya and Sam", "Nadia and Theo"]) {
    await page.goto("/app");
    await page.getByRole("link", { name: new RegExp(other) }).click();
    await expect(clock).toHaveText(`Sample clock: ${day}, 4:05 PM`);
    await expect(page.getByText("Pick what runs late")).toBeVisible();
    await expect(page.getByRole("heading", { name: "The day", exact: true })).toBeVisible();
    await checkPage(page);
  }
});

// The server runs in Tokyo (playwright.config.ts), this browser in Paris and the workspace in Los Angeles.
test.describe("three time zones", () => {
  test.use({ timezoneId: "Europe/Paris" });
  test("every moment is shown by the workspace's clock", async ({ page }) => {
    await signUp(page);
    await page.goto("/app/settings");
    await page.getByRole("combobox", { name: "Time zone" }).selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
    await create(page);
    const id = page.url().match(/\/w\/([\w-]+)/)![1];
    await tab(page, "Vendors");
    await page.getByRole("button", { name: "Tell 8 vendors" }).click(); await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    const film = await page.context().newPage(); await film.goto(linkIn(lastMail("films@example.com"))); await film.getByRole("button", { name: "OK, I have these times" }).click(); await expect(film.getByText("You confirmed these times")).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Link and details for Plumbline Films" }).click();
    const rows = moments(id), here = (at: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Los_Angeles" }).format(new Date(at));
    await expect(page.getByText(/^Confirmed on/)).toHaveText(`Confirmed on ${here(rows.answered)}.`);
    await page.getByRole("button", { name: "Close" }).click();
    await tab(page, "Day"); await page.getByRole("button", { name: /^Late\s*: Ceremony/ }).click(); await page.getByRole("button", { name: "20 minutes late" }).click(); await page.getByRole("button", { name: /^Tell \d+ vendors/ }).click(); await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await tab(page, "Vendors"); await page.getByRole("button", { name: "Link and details for Plumbline Films" }).click(); await page.getByText("Earlier times and answers (1)").click();
    await expect(page.locator(".tell-list .history li")).toContainText(`Confirmed on ${here(rows.answered)}Sent on ${here(rows.told)} by Owner`);
    await tab(page, "Run sheet");
    await expect(page.locator(".history li").last()).toContainText(`Owner, ${here(rows.made)}`);
    await page.goto("/app/history");
    await expect(page.locator(".history li").filter({ hasText: "Wedding added" }).locator("time")).toHaveText(here(rows.made));
  });
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  for (const path of ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page", "/s/AAAAAAAAAAAAAAAAAAAAAA"]) { await page.goto(path); await checkPage(page); }
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Visitor");
  await page.getByLabel("Email").fill("visitor@example.com");
  await page.getByLabel("Message").fill("A question");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Your message has arrived")).toBeVisible();
  await signUp(page);
  for (const path of ["/app", "/app/new", "/app/history", "/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
});

test("a long answer never lies over the vendor's name, and a text counts at once", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await page.waitForURL("**/app");
  await page.getByRole("link", { name: /Rosa and Jamie/ }).click();
  await page.getByRole("button", { name: "30 minutes late" }).click();
  // The same number as on the home page.
  await page.getByRole("button", { name: "Tell 5 vendors" }).click();
  await tab(page, "Vendors");
  await page.getByRole("button", { name: "Link and details for Plumbline Films" }).click();
  const theirs = await context.newPage();
  await theirs.goto(await page.getByLabel("Their link").inputValue());
  await theirs.getByRole("button", { name: "I can't make this" }).click();
  await theirs.getByLabel(/need to know/).fill("We have to leave at 5:30 for another wedding, and the drive to https://maps.example.com/a-very-long-address-without-any-space-in-it takes an hour");
  await theirs.getByRole("button", { name: "Send" }).click();
  await expect(theirs.getByText("You said you can't make these times")).toBeVisible();
  await page.reload();
  const row = page.locator(".tell-list.cards > li").filter({ hasText: "Plumbline Films" });
  await expect(row.locator(".status")).toContainText("Can't: We have to leave at 5:30");
  for (const li of await page.locator(".tell-list.cards > li > ul > li").all()) {
    const [name, status] = [(await li.locator(".reach-name").boundingBox())!, (await li.locator(".status").boundingBox())!];
    expect(name.x + name.width <= status.x + 0.5 || name.y + name.height <= status.y + 0.5, await li.innerText()).toBe(true);
    expect(await li.evaluate((e) => [...e.children].every((c) => c.scrollWidth <= c.clientWidth + 1 || getComputedStyle(c).display === "inline"))).toBe(true);
  }
  await checkPage(page);
});

test("with no signal, a text from the planner's own phone shows as sent", async ({ page, context }) => {
  await signUp(page, "Texts");
  await create(page);
  await tab(page, "Vendors");
  await page.getByRole("button", { name: "Tell 8 vendors" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await context.setOffline(true);
  const row = page.locator(".tell-list.cards > li").filter({ hasText: "Plumbline Films" });
  await row.getByRole("link", { name: "Text", exact: true }).evaluate((a) => { a.addEventListener("click", (e) => e.preventDefault()); (a as HTMLElement).click(); });
  await expect(row.locator(".status")).toHaveText("Texted from your phone");
  await expect(page.getByText("No signal, 1 change waiting")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(row.locator(".status")).toHaveText("Texted from your phone");
});
