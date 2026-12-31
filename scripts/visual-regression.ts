import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, devices, type Page } from "playwright-core";

const output = join("visual-regression", "output");
const reference = join("scripts", "baselines", "edge.json");
const record = process.argv.includes("--record");
const samples: Record<string, string> = {};
const baseline: Record<string, string> = record ? {} : await Bun.file(reference).json();
const failures: string[] = [];
const checks: Record<string, unknown>[] = [];
const host = "127.0.0.1";
const port = Number(process.env.VRT_PORT ?? 3130);
const url = `http://${host}:${port}`;

async function capture(page: Page, key: string) {
  await page.waitForFunction(() => [...document.querySelectorAll('[aria-label^="遊戲載入中"]')]
    .every(el => getComputedStyle(el).opacity === "0"));
  await page.evaluate(async () => { await document.fonts.ready; });
  const size = await page.evaluate(() => ({
    width: innerWidth, height: innerHeight,
    scrollWidth: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth),
    scrollHeight: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
  }));
  if (size.scrollWidth > size.width || size.scrollHeight > size.height)
    failures.push(`${key}: overflow ${JSON.stringify(size)}`);

  const png = await page.screenshot({
    path: join(output, `${key}.png`), scale: "css", animations: "disabled",
  });
  const rgb = await page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, 48, 48);
    image.close();
    return Array.from(ctx.getImageData(0, 0, 48, 48).data).filter((_, i) => i % 4 !== 3);
  }, png.toString("base64"));
  samples[key] = Buffer.from(rgb).toString("base64");
  let meanError: number | undefined;
  if (!record) {
    const expected = Buffer.from(baseline[key] ?? "", "base64");
    assert.equal(expected.length, rgb.length, `${key}: missing or malformed reference`);
    meanError = rgb.reduce((sum, value, i) => sum + Math.abs(value - expected[i]), 0) / rgb.length;
    // Variable event/result text can reflow the narrow settlement card.
    const limit = key === "mobile-settlement" ? 12 : 6;
    if (meanError > limit) failures.push(`${key}: mean RGB error ${meanError.toFixed(2)} > ${limit}`);
  }
  checks.push({ key, ...size, meanError });
  console.log(key, size.width, size.height, meanError?.toFixed(2) ?? "record");
}

async function play(page: Page, name: string) {
  page.setDefaultTimeout(15_000);
  page.on("pageerror", error => failures.push(`${name}: ${error.message}`));
  page.on("console", msg => {
    if (msg.type() === "error") failures.push(`${name}: ${msg.text()}`);
  });
  page.on("response", res => {
    if (res.status() >= 400) failures.push(`${name}: ${res.status()} ${res.url()}`);
  });
  page.on("requestfailed", req => failures.push(`${name}: ${req.failure()?.errorText} ${req.url()}`));
  const button = (label: string | RegExp) => page.getByRole("button", { name: label, exact: true })
    .and(page.locator("button:not([inert] *)"));
  const action = (id: string) => page.waitForResponse(res => res.url().endsWith(`/${id}`) && res.ok());
  await page.goto(url);
  const guest = button(/直接開攤（訪客遊玩）/);
  await guest.waitFor();
  await capture(page, `${name}-guest`);
  const [initial] = await Promise.all([action("getState"), guest.click()]);
  assert.equal((await initial.json()).state.nightCount, 0);
  await button(/開始第\s*1\s*晚/).click();
  if (await button("知道了").isVisible()) await button("知道了").click();
  const open = button("開攤營業");
  await open.waitFor();
  await capture(page, `${name}-prep`);
  const [played] = await Promise.all([
    page.waitForResponse(res => res.url().endsWith("/playNight") && res.ok(), { timeout: 60_000 }),
    open.click().then(() => button("4 倍速").click()),
  ]);
  assert.equal((await played.json()).settlement.night, 1);
  await button("跳到結算").click();
  await button(/^確定跳到結算/).click();
  const next = button("下一晚");
  await next.waitFor();
  await capture(page, `${name}-settlement`);
  await next.click();
  await open.waitFor();
  const [loaded] = await Promise.all([action("getState"), page.reload()]);
  const saved = await loaded.json();
  assert.equal(saved.isGuest, true);
  assert.equal(saved.state.nightCount, 1);
  await open.waitFor();
  await capture(page, `${name}-reload`);
}

await mkdir(output, { recursive: true });
const server = Bun.spawn([process.execPath, "dev"], {
  env: { ...process.env, HOST: host, PORT: String(port), DATABASE_PATH: ":memory:", DB_PATH: ":memory:" },
  stdout: "pipe", stderr: "inherit",
});

function stop() {
  if (server.exitCode !== null) return;
  // bun dev wraps both the build and the HTTP process.
  if (process.platform === "win32") {
    const result = Bun.spawnSync(["powershell.exe", "-NoProfile", "-Command", `
      $tree = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId
      function Stop-Tree([int]$root) {
        Stop-Process -Id $root -Force -ErrorAction SilentlyContinue
        foreach ($child in $tree) {
          if ($child.ParentProcessId -eq $root) { Stop-Tree $child.ProcessId }
        }
      }
      Stop-Tree ${server.pid}
    `]);
    if (!result.success) throw new Error(result.stderr.toString());
  } else server.kill();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);

async function ready() {
  let log = "";
  for await (const chunk of server.stdout) {
    log += Buffer.from(chunk).toString();
    if (log.includes(`Night Market listening on http://localhost:${port}`)) return;
  }
  throw new Error(`bun dev stopped before listening: ${log}`);
}

try {
  const timeout = setTimeout(stop, 60_000);
  await ready().finally(() => clearTimeout(timeout));
  const browser = await chromium.launch(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : { channel: "msedge" });
  try {
    for (const [name, options] of Object.entries({
      desktop: { viewport: { width: 1440, height: 900 } },
      mobile: devices["iPhone 12"],
    })) {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      try {
        await play(page, name);
      } catch (error) {
        failures.push(`${name}: ${error}`);
        console.error((await page.locator("body").innerText()).slice(-350));
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  if (failures.length) throw new Error(failures.join("\n"));
  if (record) {
    await mkdir(join("scripts", "baselines"), { recursive: true });
    await writeFile(reference, JSON.stringify(samples, null, 2) + "\n", { flag: "wx" });
  }
  console.log(record ? "References created" : "Visual regression passed");
} finally {
  stop();
  await server.exited;
  await writeFile(join(output, "report.json"), JSON.stringify({ record, checks, failures }, null, 2));
}
