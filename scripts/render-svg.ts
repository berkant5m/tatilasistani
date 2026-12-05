/** Renders SVG files to PNG with transparent background using local Chrome. Usage: tsx scripts/render-svg.ts in.svg out.png size [bg] */
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const [input, output, sizeArg, bg = "transparent"] = process.argv.slice(2);
(async () => {
  const size = Number(sizeArg ?? 512);
  const b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage({ viewport: { width: size, height: size } });
  const svg = readFileSync(input, "utf8");
  await p.setContent(`<html><body style="margin:0;background:${bg}"><div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">${svg.replace(/<svg /, `<svg style="width:100%;height:100%" `)}</div></body></html>`);
  await p.screenshot({ path: output, omitBackground: bg === "transparent" });
  await b.close();
})();
