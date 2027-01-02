// Client bundle with Bun.build only. Tailwind CSS is precompiled into
// src/theme.compiled.css, so no Tailwind plugin / native binding is
// needed at install or build time (fixes Windows Bun 1.5 build failure:
// bun-plugin-tailwind "Attempted to assign to readonly property").
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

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
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
console.log(`client built: ${result.outputs.length} files -> ${outdir}`);
