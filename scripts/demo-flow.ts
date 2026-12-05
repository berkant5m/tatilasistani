/**
 * Drives the golden flow in a real browser (local Chrome) and screenshots each
 * stage. Pays only if LIVE=1 and the session can spend (operator code via OPERATOR_SECRET).
 *   npx tsx --env-file=.env.local scripts/demo-flow.ts [baseUrl]
 */
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const out = process.env.OUT ?? "/private/tmp/claude-502/s/174727265093/scratchpad";
const width = Number(process.env.WIDTH ?? 1440);

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  if (process.env.LIVE === "1") {
    const res = await page.request.post(`${base}/api/operator`, { data: { secret: process.env.OPERATOR_SECRET } });
    console.log("operator unlock:", res.status());
  }
  await page.goto(`${base}/app`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Run agent/ }).click();
  try {
    await page.getByText(/Approval required/i).waitFor({ timeout: 60_000 });
  } catch (e) {
    await page.screenshot({ path: `${out}/flow-fail-${width}.png`, fullPage: true });
    console.log("FAILED waiting for review; errors:", JSON.stringify(errors).slice(0, 800));
    throw e;
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/flow-1-review-${width}.png`, fullPage: true });
  console.log("review reached");

  if (process.env.LIVE === "1") {
    await page.getByRole("button", { name: /Approve and pay/ }).click();
  } else {
    await page.getByRole("button", { name: /Continue (without paying|with indicative)/ }).first().click();
  }
  await page.getByRole("link", { name: /Open trip/ }).waitFor({ timeout: 120_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/flow-2-trip-${width}.png`, fullPage: true });
  console.log("trip built", errors.length ? `errors: ${JSON.stringify(errors)}` : "no console errors");

  // Open the trip and, on live runs, seal it on Monad.
  await page.getByRole("link", { name: /Open trip/ }).click();
  await page.getByText(/Seal this trip on Monad|Sealed on Monad/).first().waitFor({ timeout: 30_000 });
  if (process.env.LIVE === "1") {
    await page.getByRole("button", { name: /Seal on Monad/ }).click();
    await page.getByRole("heading", { name: "Sealed on Monad" }).waitFor({ timeout: 90_000 });
    console.log("trip sealed:", await page.getByRole("link", { name: /View on MonadVision/ }).getAttribute("href"));
  }
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/flow-3-sealed-${width}.png` });
  await browser.close();
})();
