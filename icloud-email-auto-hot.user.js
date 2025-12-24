// ==UserScript==
// @name         iCloud Email Auto (Dev Loader)
// @namespace    https://github.com/groove/icloud-email-auto
// @version      0.1.0
// @description  Dev loader for iCloud Hide My Email automation
// @match        https://www.icloud.com/*
// @icon         https://www.apple.com/favicon.ico
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @connect      localhost
// ==/UserScript==

(() => {
  const storedPort = Number(localStorage.getItem("ICLOUD_EMAIL_AUTO_PORT"));
  const port = Number.isFinite(storedPort) && storedPort > 0 ? storedPort : 5173;
  const url = `http://localhost:${port}/icloud-email-auto.user.js?cache=${Date.now()}`;

  GM_xmlhttpRequest({
    method: "GET",
    url,
    onload: (res) => {
      if (res.status >= 200 && res.status < 300) {
        try {
          // Use a blob URL to avoid CSP unsafe-eval issues.
          const blob = new Blob([res.responseText], { type: "text/javascript" });
          const blobUrl = URL.createObjectURL(blob);
          const script = document.createElement("script");
          script.src = blobUrl;
          script.onload = () => URL.revokeObjectURL(blobUrl);
          script.onerror = () => URL.revokeObjectURL(blobUrl);
          (document.head || document.documentElement).appendChild(script);
        } catch (err) {
          console.error("Failed to inject dev script", err);
        }
      } else {
        console.error("Failed to load dev script", res.status, res.statusText);
      }
    },
    onerror: (err) => {
      console.error("Failed to load dev script", err);
    }
  });
})();
