import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";

const base = process.env.APP_URL || "http://127.0.0.1:3000";
const root = path.join(process.cwd(), "screenshots");

async function shot(page: Page, name: string, folder: string) {
  await page.screenshot({ path: path.join(root, folder, `${name}.png`), fullPage: true });
}

async function login(page: Page, email: string, password: string) {
  await page.goto(`${base}/login`);
  await page.locator("#main").getByLabel("Email").fill(email);
  await page.locator("#main").getByLabel("Password").fill(password);
  await page.locator("#main").getByRole("button", { name: "Log in" }).click();
  await page.waitForLoadState("networkidle");
}

async function main() {
  for (const folder of ["desktop", "mobile"]) mkdirSync(path.join(root, folder), { recursive: true });
  mkdirSync(path.join(process.cwd(), "public", "guides"), { recursive: true });
  const browser = await chromium.launch({ headless: true });
  for (const viewport of [
    { folder: "desktop", width: 1280, height: 900 },
    { folder: "mobile", width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    const pages: [string, string][] = [
      ["/", "landing"],
      ["/es", "landing-es"],
      ["/apply", "apply"],
      ["/login", "login"],
      ["/questions", "questions"],
      ["/terms", "terms"],
      ["/privacy", "privacy"],
      ["/unsubscribe?token=token-usr_d", "unsubscribe"],
    ];
    for (const [url, name] of pages) {
      await page.goto(base + url, { waitUntil: "networkidle" });
      await shot(page, name, viewport.folder);
    }
    await login(page, "newbie@example.com", "Worker-demo-2026");
    await shot(page, "onboarding", viewport.folder);
    await login(page, "worker.a@example.com", "Worker-demo-2026");
    await page.goto(`${base}/dashboard`, { waitUntil: "networkidle" });
    await shot(page, "dashboard", viewport.folder);
    if (viewport.folder === "desktop") {
      await page.locator("#add-license").screenshot({ path: "public/guides/add-license.png" });
      await page.locator("#upload-card").first().screenshot({ path: "public/guides/upload-card.png" });
      await page.locator("#check-status").screenshot({ path: "public/guides/check-status.png" });
      await page.locator("#reminders").screenshot({ path: "public/guides/reminders.png" });
    }
    await login(page, "employer@example.com", "Employer-demo-2026");
    await shot(page, "employer", viewport.folder);
    if (viewport.folder === "desktop") {
      await page.locator("#invite-email").screenshot({ path: "public/guides/invite-email.png" });
      await page.locator("#invite-csv").screenshot({ path: "public/guides/invite-csv.png" });
    }
    await login(page, "rodric@example.com", "Rodric-admin-2026");
    await shot(page, "admin", viewport.folder);
    await page.goto(`${base}/getting-started`, { waitUntil: "networkidle" });
    await shot(page, "getting-started", viewport.folder);
    await page.close();
  }
  await browser.close();
  console.log("screenshots written");
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
