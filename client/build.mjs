import { mkdir, copyFile } from "node:fs/promises";
import { $ } from "bun";

await mkdir("./client/dist", { recursive: true });
const result = await Bun.build({
  entrypoints: ["./client/src/main.tsx"],
  plugins: [{
    name: "tailwind",
    setup(build) {
      build.onLoad({ filter: /[/\\]theme\.css$/ }, async ({ path }) => {
        const css = await $`bun run --bun tailwindcss -i ${path}`.text();
        return { contents: css, loader: "css" };
      });
    },
  }],
  outdir: "./client/dist",
  target: "browser",
  format: "esm",
  splitting: false,
  sourcemap: "external",
  minify: true,
  naming: "assets/[name]-[hash].[ext]",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
await copyFile("./client/index.html", "./client/dist/index.html");

const { readFile, writeFile } = await import("node:fs/promises");
const jsOutput = result.outputs.find((output) => output.path.endsWith(".js"));
const cssOutput = result.outputs.find((output) => output.path.endsWith(".css"));
if (!jsOutput) throw new Error("Client build did not produce a JavaScript bundle");

const jsPath = jsOutput.path.replaceAll("\\", "/").split("/dist/").at(-1) ?? "";
const cssPath = cssOutput?.path.replaceAll("\\", "/").split("/dist/").at(-1);
let html = await readFile("./client/dist/index.html", "utf8");
html = html.replace('<script src="./src/main.tsx" type="module"></script>', `<script src="./${jsPath}" type="module"></script>`);
if (cssPath) html = html.replace("</head>", `    <link rel="stylesheet" href="./${cssPath}" />\n  </head>`);
await writeFile("./client/dist/index.html", html);
