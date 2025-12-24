import esbuild from "esbuild";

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

await esbuild.build({
  entryPoints: ["src/main.user.js"],
  bundle: true,
  format: "iife",
  target: "es2020",
  banner: { js: banner },
  outfile: "icloud-email-auto-export.user.js",
  logLevel: "info"
});
