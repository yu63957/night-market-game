// Client bundle with Bun.build + Tailwind plugin (public packages only).
import tailwind from "bun-plugin-tailwind";
import { rmSync } from "node:fs";

rmSync(new URL("./dist", import.meta.url), { recursive: true, force: true });
const result = await Bun.build({
  entrypoints: [new URL("./index.html", import.meta.url).pathname],
  outdir: new URL("./dist", import.meta.url).pathname,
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
console.log(`client built: ${result.outputs.length} files`);
