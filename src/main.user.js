import { createPanel } from "./ui.js";

(() => {
  if (window.__icloudEmailAutoLoaded) {
    return;
  }
  window.__icloudEmailAutoLoaded = true;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", createPanel);
  } else {
    createPanel();
  }
})();
