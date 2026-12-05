/**
 * Screenshots key routes at the review breakpoints using the locally installed
 * Chrome (no browser download). Usage: npx tsx scripts/screens.ts [baseUrl] [route...]
 */
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const routes = process.argv.slice(3).length ? process.argv.slice(3) : ["/"];
const widths = (process.env.WIDTHS ?? "390,1440").split(",").map(Number);
const out = process.env.OUT ?? "/private/tmp/claude-502/s/174727265093/scratchpad";

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: Number(process.env.HEIGHT ?? (width < 768 ? 844 : 900)) }, deviceScaleFactor: 1, isMobile: width < 768 });
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: "networkidle" });
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 150));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(1200);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const name = `${out}/shot${route.replace(/\//g, "_") || "_home"}-${width}.png`;
      await page.screenshot({ path: name, fullPage: process.env.FULL === "1" });
      console.log(`${width}px ${route} overflow=${overflow}px ${errors.length ? "errors=" + JSON.stringify(errors) : ""} -> ${name}`);
      errors.length = 0;
    }
    await page.close();
  }
  await browser.close();
})();
