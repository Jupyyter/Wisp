// Bundles the embeddable widget into public/widget.js (one self-contained file).
// Usage: node scripts/build-widget.mjs [--watch]
import { build, context } from "esbuild";

const options = {
  entryPoints: ["src/widget/index.ts"],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2019"],
  outfile: "public/widget.js",
  legalComments: "none",
  logLevel: "info",
};

if (process.argv.includes("--watch")) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("watching widget…");
} else {
  await build(options);
}
