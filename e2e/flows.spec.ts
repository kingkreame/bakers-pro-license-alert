import { expect, test } from "@playwright/test";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const stamp = Date.now();
const email = `new.worker.${stamp}@example.com`;
const question = `How do reminders work for a new CDL ${stamp}?`;
const secret = `secret-${stamp}@example.com`;
const csvEmail = `csv.worker.${stamp}@example.com`;

test("apply, onboard, add a license, ask a question, publish it, invite by CSV, unsubscribe, and STOP", async ({ page, request }) => {
  await page.goto("/apply");
  const apply = page.getByTestId("apply-form");
  await apply.getByLabel("Full name").fill("New Worker Demo");
  await apply.getByLabel("Email", { exact: true }).fill(email);
  await apply.getByLabel("Phone").fill("8635550199");
  await apply.getByLabel("Password", { exact: true }).fill("Demo-pass-2026");
  await apply.getByLabel("Confirm password").fill("Demo-pass-2026");
  await apply.getByLabel("A worker").check();
  await apply.getByLabel(/CDL —/).check();
  await apply.getByLabel(/Email me renewal reminders/).check();
  await apply.getByLabel(/status checks are links/).check();
  await apply.getByLabel(/draft Terms/).check();
  await apply.getByRole("button", { name: "Apply free" }).click();
  await expect(page.getByRole("heading", { name: "Set up your account" })).toBeVisible();

  await page.getByLabel("I'm a worker").check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/Commercial driver's license/).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Expiration date").fill("2027-12-31");
  await page.locator("input[name=card]").setInputFiles({ name: "card.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("90 days before").check();
  await page.getByLabel(/This email is correct/).check();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { name: "You're set" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Check my status" })).toBeVisible();

  await page.goto("/dashboard");
  const add = page.getByTestId("add-license");
  await add.locator("select[name=type]").selectOption("emt");
  await add.locator("input[name=expires]").fill("2028-01-15");
  await add.locator("input[name=card]").setInputFiles({ name: "emt.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") });
  await add.getByRole("button", { name: "Save license" }).click();
  await expect(page.locator("article strong", { hasText: /^EMT$/ })).toBeVisible();

  await page.goto("/questions");
  const ask = page.getByTestId("question-form");
  await ask.getByLabel("Name (optional)").fill("E2E Visitor");
  await ask.getByLabel("Email (optional, only if you want a reply)").fill(secret);
  await ask.locator("select[name=topic]").selectOption("cdl");
  await ask.getByLabel("Question").fill(question);
  await ask.getByRole("button", { name: "Submit question" }).click();
  await expect(page.getByText("We will review it")).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await page.goto("/login");
  await page.locator("#main").getByLabel("Email").fill("rodric@example.com");
  await page.locator("#main").getByLabel("Password").fill("Rodric-admin-2026");
  await page.locator("#main").getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Review queue" })).toBeVisible();
  const article = page.locator("article", { hasText: question });
  await article.locator("textarea").fill("We email you before the date you saved.");
  await article.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByRole("heading", { name: "Review queue" })).toBeVisible();
  await expect(page.getByText(question)).toHaveCount(0);
  await page.goto(`/questions?q=${encodeURIComponent(String(stamp))}`);
  await expect(page.getByRole("heading", { name: question })).toBeVisible();
  await expect(page.getByText(secret)).toHaveCount(0);

  await page.getByRole("button", { name: "Log out" }).click();
  await page.goto("/login");
  await page.locator("#main").getByLabel("Email").fill("employer@example.com");
  await page.locator("#main").getByLabel("Password").fill("Employer-demo-2026");
  await page.locator("#main").getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Harbor Staffing" })).toBeVisible();
  await page.getByTestId("invite-csv").locator("input[name=csv]").setInputFiles({
    name: "workers.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`name,email\nCsv Worker,${csvEmail}\n`),
  });
  await page.getByRole("button", { name: "Upload CSV" }).click();
  await expect(page.getByText(csvEmail)).toBeVisible();

  const token = readToken(email);
  await page.goto(`/unsubscribe?token=${token}`);
  await page.getByTestId("unsubscribe-confirm").click();
  await expect(page.getByText("no longer get license emails")).toBeVisible();

  await page.goto("/login");
  await page.locator("#main").getByLabel("Email").fill(email);
  await page.locator("#main").getByLabel("Password").fill("Demo-pass-2026");
  await page.locator("#main").getByRole("button", { name: "Log in" }).click();
  await page.getByLabel(/I agree to weekly license-health texts/).check();
  await page.getByLabel("Mobile number").fill("8635550199");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page).toHaveURL(/sms=code/);
  const code = readCode();
  await page.getByLabel("Code from the text").fill(code);
  await page.getByRole("button", { name: "Confirm number" }).click();
  const stop = await request.post("/api/sms/inbound", { form: { From: "+18635550199", Body: "STOP" } });
  expect(await stop.text()).toContain("opted out");
  await page.goto("/dashboard");
  await expect(page.getByTestId("sms-stop-state")).toBeVisible();
});

function readToken(address: string): string {
  const dir = path.join(process.cwd(), "data", "outbox");
  const files = readdirSync(dir).map((name) => path.join(dir, name));
  const hit = files
    .map((file) => JSON.parse(readFileSync(file, "utf8")) as { to?: string; text?: string })
    .reverse()
    .find((row) => row.to === address && row.text?.includes("Unsubscribe:"));
  const match = hit?.text?.match(/unsubscribe\?token=([A-Za-z0-9_-]+)/);
  if (!match) throw new Error("welcome email token missing");
  return match[1];
}

function readCode(): string {
  const dir = path.join(process.cwd(), "data", "sms");
  const files = readdirSync(dir).map((name) => path.join(dir, name));
  const bodies = files.map((file) => JSON.parse(readFileSync(file, "utf8")) as { body?: string });
  const hit = [...bodies].reverse().find((row) => row.body?.includes("code:"));
  const match = hit?.body?.match(/code: (\d{6})/);
  if (!match) throw new Error("sms code missing");
  return match[1];
}
