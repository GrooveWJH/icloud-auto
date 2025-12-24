import esbuild from "esbuild";

const port = Number(process.env.WEEX_DEV_PORT) || 5173;
const outdir = "dist";

const banner = `// ==UserScript==\n` +
  `// @name         iCloud Email Auto\n` +
  `// @namespace    https://github.com/groove/icloud-email-auto\n` +
  `// @version      0.1.0\n` +
  `// @description  Automate iCloud Hide My Email creation\n` +
  `// @match        https://www.icloud.com/*\n` +
  `// @icon         https://www.apple.com/favicon.ico\n` +
  `// @run-at       document-idle\n` +
  `// @grant        none\n` +
  `// ==/UserScript==\n\n`;

const ctx = await esbuild.context({
  entryPoints: ["src/main.user.js"],
  bundle: true,
  format: "iife",
  sourcemap: "inline",
  target: "es2020",
  banner: { js: banner },
  entryNames: "icloud-email-auto.user",
  outdir,
  logLevel: "info"
});

await ctx.watch();
const server = await ctx.serve({
  servedir: outdir,
  port
});

console.log(`Dev server running at http://${server.host}:${server.port}`);
console.log("Install the loader script: icloud-email-auto-hot.user.js");
