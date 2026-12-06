import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { runBacktest, type BacktestDay } from "../src/lib/backtest";

const report = runBacktest({ smsEnabled: true });
const dir = path.join(process.cwd(), "backtest");
mkdirSync(dir, { recursive: true });
writeFileSync(path.join(dir, "health-chart.png"), chart(report.daily));
const lines = [
  "# 120-day license health backtest",
  "",
  `Window: ${report.start} for ${report.days} days.`,
  "Exclusion screening: off. Red means expired only.",
  "",
  "## Notes",
  ...report.notes.map((note) => `- ${note}`),
  "",
  "## Failures",
  report.failures.length ? report.failures.map((item) => `- ${item}`).join("\n") : "None.",
  "",
  "## Totals",
  `- Emails: ${report.sends.filter((row) => row.channel === "email").length}`,
  `- SMS: ${report.sends.filter((row) => row.channel === "sms").length}`,
  `- Alerts: ${report.sends.filter((row) => row.kind === "alert").length}`,
  "",
  "## Counts per day",
  "",
  "| Day | Date | Green | Yellow | Red | Gray | Emails | SMS | Alerts |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...report.daily.map((day) => `| ${day.day} | ${day.date} | ${day.green} | ${day.yellow} | ${day.red} | ${day.gray} | ${day.emails} | ${day.sms} | ${day.alerts} |`),
  "",
];
writeFileSync(path.join(dir, "REPORT.md"), lines.join("\n"));
if (report.failures.length) {
  console.error(report.failures);
  process.exit(1);
}
console.log(`Backtest ok. Emails ${report.sends.filter((row) => row.channel === "email").length}, SMS ${report.sends.filter((row) => row.channel === "sms").length}`);

function chart(days: BacktestDay[]): Buffer {
  const width = 1100;
  const height = 420;
  const png = new PNG({ width, height });
  fill(png, 244, 240, 230);
  const left = 50;
  const bottom = 360;
  const max = Math.max(1, ...days.map((day) => day.green + day.yellow + day.red + day.gray));
  const barW = Math.max(2, Math.floor(980 / days.length));
  days.forEach((day, index) => {
    let y = bottom;
    const parts: [number, number, number, number][] = [
      [day.green, 15, 122, 74],
      [day.yellow, 212, 164, 18],
      [day.red, 166, 48, 42],
      [day.gray, 90, 102, 112],
    ];
    for (const [count, r, g, b] of parts) {
      const h = Math.round((count / max) * 280);
      rect(png, left + index * barW, y - h, Math.max(1, barW - 1), h, r, g, b);
      y -= h;
    }
  });
  return PNG.sync.write(png);
}

function fill(png: PNG, r: number, g: number, b: number) {
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
}

function rect(png: PNG, x: number, y: number, w: number, h: number, r: number, g: number, b: number) {
  for (let yy = Math.max(0, y); yy < Math.min(png.height, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(png.width, x + w); xx++) {
      const i = (png.width * yy + xx) << 2;
      png.data[i] = r;
      png.data[i + 1] = g;
      png.data[i + 2] = b;
      png.data[i + 3] = 255;
    }
  }
}
