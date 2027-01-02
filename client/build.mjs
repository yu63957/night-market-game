// Client bundle with Bun.build + Tailwind plugin (public packages only).
import tailwind from "bun-plugin-tailwind";
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

// fileURLToPath: on Windows, URL.pathname gives "/C:/..." which breaks
// Bun.build entrypoints/outdir (build fails or lands in the wrong place,
// so localhost:3000 serves nothing). Always convert to a real OS path.
const here = dirname(fileURLToPath(import.meta.url));
const entry = join(here, "index.html");
const outdir = join(here, "dist");

rmSync(outdir, { recursive: true, force: true });
const result = await Bun.build({
  entrypoints: [entry],
  outdir,
  target: "browser",
  minify: true,
  sourcemap: "none",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [tailwind],
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
console.log(`client built: ${result.outputs.length} files -> ${outdir}`);
