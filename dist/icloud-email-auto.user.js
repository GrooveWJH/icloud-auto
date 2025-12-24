// ==UserScript==
// @name         iCloud Email Auto
// @namespace    https://github.com/groove/icloud-email-auto
// @version      0.1.0
// @description  Automate iCloud Hide My Email creation
// @match        https://www.icloud.com/*
// @icon         https://www.apple.com/favicon.ico
// @run-at       document-idle
// @grant        none
// ==/UserScript==


(() => {
  // src/locales/en.json
  var en_default = {
    title: "iCloud Email Auto",
    prefix: "Prefix",
    range: "Range",
    to: "to",
    open: "Open Hide My Email",
    run: "Run Batch",
    stop: "Stop",
    download: "Download Log",
    pick: "Pick Output File",
    clear: "Clear Tasks",
    fileNone: "No file selected",
    fileSelected: "File selected",
    statusIdle: "Idle",
    statusOpening: "Opening Hide My Email...",
    statusDialog: "Dialog opened",
    statusDialogFail: "Failed to open dialog",
    statusTileMissing: "Hide My Email tile not found",
    statusFileUnsupported: "File picker not supported in this browser",
    statusFileReady: "Output file ready",
    statusLogEmpty: "Log is empty",
    statusLogDownloaded: "Log downloaded",
    statusTasksCleared: "Tasks cleared",
    statusRangeInvalid: "Invalid range",
    statusPrefixRequired: "Prefix is required",
    statusRunning: "Running {count} jobs...",
    statusStopped: "Stopped",
    statusStopping: "Stopping after current job...",
    statusCreate: "Created {label} -> {email}",
    statusWriteFail: "Write failed: {message}"
  };

  // src/locales/zh.json
  var zh_default = {
    title: "iCloud \u90AE\u7BB1\u81EA\u52A8\u5316",
    prefix: "\u524D\u7F00",
    range: "\u8303\u56F4",
    to: "\u5230",
    open: "\u6253\u5F00\u9690\u85CF\u90AE\u4EF6\u5730\u5740",
    run: "\u6279\u91CF\u521B\u5EFA",
    stop: "\u505C\u6B62",
    download: "\u4E0B\u8F7D\u65E5\u5FD7",
    pick: "\u9009\u62E9\u8F93\u51FA\u6587\u4EF6",
    clear: "\u6E05\u7A7A\u4EFB\u52A1",
    fileNone: "\u672A\u9009\u62E9\u6587\u4EF6",
    fileSelected: "\u5DF2\u9009\u62E9\u6587\u4EF6",
    statusIdle: "\u7A7A\u95F2",
    statusOpening: "\u6B63\u5728\u6253\u5F00\u9690\u85CF\u90AE\u4EF6\u5730\u5740\u2026",
    statusDialog: "\u5F39\u7A97\u5DF2\u6253\u5F00",
    statusDialogFail: "\u6253\u5F00\u5F39\u7A97\u5931\u8D25",
    statusTileMissing: "\u672A\u627E\u5230\u9690\u85CF\u90AE\u4EF6\u5730\u5740\u8D34\u7247",
    statusFileUnsupported: "\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u6587\u4EF6\u9009\u62E9\u5668",
    statusFileReady: "\u8F93\u51FA\u6587\u4EF6\u5DF2\u5C31\u7EEA",
    statusLogEmpty: "\u65E5\u5FD7\u4E3A\u7A7A",
    statusLogDownloaded: "\u65E5\u5FD7\u5DF2\u4E0B\u8F7D",
    statusTasksCleared: "\u4EFB\u52A1\u5DF2\u6E05\u7A7A",
    statusRangeInvalid: "\u8303\u56F4\u65E0\u6548",
    statusPrefixRequired: "\u5FC5\u987B\u586B\u5199\u524D\u7F00",
    statusRunning: "\u6B63\u5728\u6267\u884C {count} \u4E2A\u4EFB\u52A1\u2026",
    statusStopped: "\u5DF2\u505C\u6B62",
    statusStopping: "\u5C06\u5728\u5F53\u524D\u4EFB\u52A1\u5B8C\u6210\u540E\u505C\u6B62\u2026",
    statusCreate: "\u5DF2\u521B\u5EFA {label} -> {email}",
    statusWriteFail: "\u5199\u5165\u5931\u8D25\uFF1A{message}"
  };

  // src/i18n.js
  var LANG_KEY = "icloud-email-auto-lang";
  var I18N = { en: en_default, zh: zh_default };
  var getDefaultLang = () => (navigator.language || "").startsWith("zh") ? "zh" : "en";
  var getLang = () => localStorage.getItem(LANG_KEY) || getDefaultLang();
  var setLang = (lang) => localStorage.setItem(LANG_KEY, lang);
  var t = (lang, key, vars = {}) => {
    const template = I18N[lang]?.[key] || I18N.en[key] || key;
    return template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
  };

  // src/utils.js
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var waitFor = async (fn, { timeout = 3e4, interval = 300 } = {}) => {
    const start = Date.now();
    while (true) {
      const value = fn();
      if (value) {
        return value;
      }
      if (Date.now() - start > timeout) {
        throw new Error("Timeout waiting for condition");
      }
      await sleep(interval);
    }
  };
  var findTextNode = (root, matcher) => {
    const doc = root.nodeType === Node.DOCUMENT_NODE ? root : root.ownerDocument || document;
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => matcher(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    });
    return walker.nextNode();
  };
  var findElementByText = (root, selector, matcher) => {
    const elements = Array.from(root.querySelectorAll(selector));
    return elements.find((el) => matcher(el.textContent || ""));
  };

  // src/automation.js
  var getHmeFrame = () => {
    const frames = Array.from(document.querySelectorAll("iframe"));
    return frames.find((frame) => frame.src && frame.src.includes("/applications/hidemyemail/"));
  };
  var getHmeDoc = () => {
    const frame = getHmeFrame();
    if (!frame || !frame.contentDocument) {
      return null;
    }
    return frame.contentDocument;
  };
  var clickHideMyEmailTile = () => {
    const main = document.querySelector("main") || document;
    const labels = ["Hide My Email", "\u9690\u85CF\u90AE\u4EF6\u5730\u5740"];
    const byButton = Array.from(main.querySelectorAll("button, [role='button'], a")).find((el) => {
      const text = (el.textContent || "").trim();
      const aria = (el.getAttribute("aria-label") || "").trim();
      return labels.some((label) => text.includes(label) || aria.includes(label));
    });
    if (byButton) {
      byButton.click();
      return true;
    }
    const heading = Array.from(main.querySelectorAll("h2, h3, h4")).find(
      (el) => labels.includes((el.textContent || "").trim())
    );
    if (!heading) {
      return false;
    }
    const tile = heading.closest("section, article, div");
    if (tile) {
      const action = Array.from(tile.querySelectorAll("button, [role='button']")).find((el) => {
        const text = (el.textContent || "").trim();
        const aria = (el.getAttribute("aria-label") || "").trim();
        return labels.some((label) => text.includes(label) || aria.includes(label));
      });
      if (action) {
        action.click();
        return true;
      }
    }
    heading.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const parent = heading.closest("button, [role='button'], a, div");
    if (parent && parent !== heading) {
      parent.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
    return true;
  };
  var clickAddButton = (doc) => {
    const dialog = doc.querySelector("[role='dialog']") || doc;
    const candidates = Array.from(dialog.querySelectorAll("button"));
    const addButton = candidates.find((btn) => {
      const text = (btn.textContent || "").trim();
      const title = (btn.getAttribute("title") || "").trim();
      const aria = (btn.getAttribute("aria-label") || "").trim();
      return text === "Add" || title === "Add" || aria === "Add";
    }) || dialog.querySelector(".AddButton button, .IconButton.AddButton button");
    if (!addButton) {
      return false;
    }
    addButton.click();
    return true;
  };
  var waitForGeneratedEmail = (doc) => {
    return waitFor(() => {
      const dialog = doc.querySelector("[role='dialog']") || doc;
      const node = findTextNode(dialog, (text) => /@icloud\.com/.test(text));
      if (!node) {
        return null;
      }
      const value = node.nodeValue.trim();
      return value.includes("@icloud.com") ? value : null;
    });
  };
  var findLabelInput = (doc) => {
    const direct = doc.querySelector("input[name='hme-label']");
    if (direct) {
      return direct;
    }
    const labelled = doc.querySelector("input[aria-labelledby]");
    if (labelled) {
      const labelId = labelled.getAttribute("aria-labelledby");
      const label = labelId ? doc.getElementById(labelId) : null;
      if (label && /Label your email address/.test(label.textContent || "")) {
        return labelled;
      }
    }
    const placeholder = doc.querySelector("input[placeholder]");
    if (placeholder && /Label your email address/.test(placeholder.getAttribute("placeholder") || "")) {
      return placeholder;
    }
    return null;
  };
  var setInputValue = async (input, value) => {
    input.scrollIntoView({ block: "center" });
    input.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    input.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    input.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    input.focus();
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    )?.set;
    if (!nativeSetter) {
      input.value = "";
    } else {
      nativeSetter.call(input, "");
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
    for (const char of value) {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: char, bubbles: true }));
      input.dispatchEvent(new InputEvent("beforeinput", { data: char, inputType: "insertText", bubbles: true }));
      if (nativeSetter) {
        nativeSetter.call(input, input.value + char);
      } else {
        input.value += char;
      }
      input.dispatchEvent(new InputEvent("input", { data: char, inputType: "insertText", bubbles: true }));
      input.dispatchEvent(new KeyboardEvent("keyup", { key: char, bubbles: true }));
      await sleep(20);
    }
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.dispatchEvent(new Event("blur", { bubbles: true }));
  };
  var findCreateButton = (doc) => {
    return findElementByText(doc, "button", (text) => text.trim() === "Create email address");
  };
  var waitForDetailsEmail = (doc) => {
    return waitFor(() => {
      const dialog = doc.querySelector("[role='dialog']") || doc;
      const labelNode = findTextNode(dialog, (text) => text.trim() === "Hide My Email:");
      if (!labelNode || !labelNode.parentElement) {
        return null;
      }
      const row = labelNode.parentElement.parentElement || labelNode.parentElement;
      const emailNode = findTextNode(row, (text) => /@icloud\.com/.test(text));
      if (!emailNode) {
        return null;
      }
      return emailNode.nodeValue.trim();
    });
  };
  var clickBackButton = (doc) => {
    const dialog = doc.querySelector("[role='dialog']") || doc;
    const backButton = findElementByText(dialog, "button", (text) => text.trim() === "Back");
    if (!backButton) {
      return false;
    }
    backButton.click();
    return true;
  };
  var createEmailOnce = async (label, setStatus) => {
    setStatus("statusOpening");
    await waitFor(() => clickHideMyEmailTile(), { timeout: 2e4, interval: 500 });
    const doc = await waitFor(() => getHmeDoc(), { timeout: 2e4, interval: 500 });
    setStatus("statusOpening");
    await waitFor(() => clickAddButton(doc), { timeout: 2e4, interval: 500 });
    setStatus("statusOpening");
    await waitForGeneratedEmail(doc);
    const labelInput = findLabelInput(doc);
    if (!labelInput) {
      throw new Error("Label input not found");
    }
    await setInputValue(labelInput, label);
    const createButton = await waitFor(() => findCreateButton(doc));
    await waitFor(() => !createButton.disabled, { timeout: 1e4, interval: 200 });
    createButton.click();
    setStatus("statusOpening");
    const email = await waitForDetailsEmail(doc);
    await waitFor(() => clickBackButton(doc), { timeout: 15e3, interval: 500 });
    await waitFor(() => clickAddButton(doc), { timeout: 15e3, interval: 500 });
    return email;
  };

  // src/storage.js
  var LOG_KEY = "icloud-email-auto-log";
  var loadLog = () => {
    try {
      const raw = localStorage.getItem(LOG_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };
  var saveLog = (entries) => {
    localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(-300)));
  };
  var clearLog = () => {
    localStorage.removeItem(LOG_KEY);
  };
  var appendLogRow = (container, entry) => {
    const row = document.createElement("div");
    row.className = "icloud-email-auto-log-row";
    row.textContent = `${entry.label} -> ${entry.email}`;
    container.prepend(row);
  };
  var writeToHandle = async (handle, content) => {
    const file = await handle.getFile();
    const existing = await file.text();
    const writable = await handle.createWritable();
    await writable.write(existing + content);
    await writable.close();
  };
  var downloadBlob = (text, filename = "icloud-email-auto.txt") => {
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // src/styles.js
  var PANEL_CSS = `
  #icloud-email-auto-panel {
    position: fixed;
    top: 120px;
    right: 24px;
    z-index: 99999;
    width: 340px;
    background: linear-gradient(160deg, #0a1d3a 0%, #102c5c 100%);
    color: #f2f6ff;
    border-radius: 14px;
    box-shadow: 0 16px 36px rgba(0, 0, 0, 0.35);
    font-family: "Avenir Next", "Segoe UI", sans-serif;
    border: 1px solid rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }
  .icloud-email-auto-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    cursor: grab;
    background: rgba(15, 49, 105, 0.85);
  }
  .icloud-email-auto-title {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }
  .icloud-email-auto-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .icloud-email-auto-lang {
    display: flex;
    gap: 6px;
  }
  .icloud-email-auto-lang button {
    border: none;
    background: rgba(255, 255, 255, 0.12);
    color: #f2f6ff;
    border-radius: 6px;
    padding: 4px 6px;
    font-size: 11px;
    cursor: pointer;
  }
  .icloud-email-auto-lang button.active {
    background: #f0b429;
    color: #0b1d3a;
    font-weight: 700;
  }
  .icloud-email-auto-toggle {
    border: none;
    background: rgba(0, 0, 0, 0.35);
    color: #f2f6ff;
    width: 26px;
    height: 26px;
    border-radius: 7px;
    cursor: pointer;
  }
  .icloud-email-auto-body {
    padding: 14px;
    display: block;
  }
  .icloud-email-auto-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    flex-wrap: wrap;
  }
  .icloud-email-auto-row label {
    font-size: 12px;
    color: #c7d6ff;
  }
  .icloud-email-auto-input {
    flex: 1;
    min-width: 60px;
    padding: 7px 9px;
    border-radius: 8px;
    border: none;
    outline: none;
  }
  .icloud-email-auto-input.start,
  .icloud-email-auto-input.end {
    width: 70px;
    flex: 0 0 auto;
  }
  .icloud-email-auto-sep {
    color: #bcd3ff;
    font-size: 12px;
  }
  .icloud-email-auto-row button {
    border: none;
    border-radius: 8px;
    padding: 8px 10px;
    background: #2c6bed;
    color: white;
    font-size: 12px;
    cursor: pointer;
  }
  .icloud-email-auto-row button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .icloud-email-auto-file {
    font-size: 11px;
    color: #bcd3ff;
    flex: 1;
    min-width: 120px;
  }
  .icloud-email-auto-status {
    font-size: 12px;
    margin-bottom: 8px;
    color: #bcd3ff;
  }
  .icloud-email-auto-log {
    max-height: 200px;
    overflow: auto;
    font-size: 11px;
    background: rgba(255, 255, 255, 0.08);
    padding: 8px;
    border-radius: 8px;
  }
  .icloud-email-auto-log-row {
    margin-bottom: 6px;
    word-break: break-all;
  }
`;

  // src/ui.js
  var STORAGE_KEY = "icloud-email-auto-panel";
  var injectStyles = () => {
    const style = document.createElement("style");
    style.textContent = PANEL_CSS;
    document.head.appendChild(style);
  };
  var createPanel = () => {
    injectStyles();
    const panel = document.createElement("div");
    panel.id = "icloud-email-auto-panel";
    panel.innerHTML = `
    <div class="icloud-email-auto-header">
      <div class="icloud-email-auto-title"></div>
      <div class="icloud-email-auto-actions">
        <div class="icloud-email-auto-lang">
          <button type="button" data-lang="en">EN</button>
          <button type="button" data-lang="zh">\u4E2D\u6587</button>
        </div>
        <button type="button" class="icloud-email-auto-toggle">_</button>
      </div>
    </div>
    <div class="icloud-email-auto-body">
      <div class="icloud-email-auto-row">
        <label data-i18n="prefix"></label>
        <input type="text" class="icloud-email-auto-input prefix" value="weex-" />
      </div>
      <div class="icloud-email-auto-row">
        <label data-i18n="range"></label>
        <input type="number" class="icloud-email-auto-input start" value="1" min="1" />
        <span class="icloud-email-auto-sep" data-i18n="to"></span>
        <input type="number" class="icloud-email-auto-input end" value="1" min="1" />
      </div>
      <div class="icloud-email-auto-row">
        <button type="button" class="icloud-email-auto-open" data-i18n="open"></button>
        <button type="button" class="icloud-email-auto-run" data-i18n="run"></button>
        <button type="button" class="icloud-email-auto-stop" data-i18n="stop" disabled></button>
      </div>
      <div class="icloud-email-auto-row">
        <button type="button" class="icloud-email-auto-download" data-i18n="download"></button>
        <button type="button" class="icloud-email-auto-pick" data-i18n="pick"></button>
        <button type="button" class="icloud-email-auto-clear" data-i18n="clear"></button>
        <span class="icloud-email-auto-file" data-i18n="fileNone"></span>
      </div>
      <div class="icloud-email-auto-status" data-i18n="statusIdle"></div>
      <div class="icloud-email-auto-log"></div>
    </div>
  `;
    document.body.appendChild(panel);
    const header = panel.querySelector(".icloud-email-auto-header");
    const toggle = panel.querySelector(".icloud-email-auto-toggle");
    const body = panel.querySelector(".icloud-email-auto-body");
    const prefixInput = panel.querySelector(".icloud-email-auto-input.prefix");
    const startInput = panel.querySelector(".icloud-email-auto-input.start");
    const endInput = panel.querySelector(".icloud-email-auto-input.end");
    const openBtn = panel.querySelector(".icloud-email-auto-open");
    const runBtn = panel.querySelector(".icloud-email-auto-run");
    const stopBtn = panel.querySelector(".icloud-email-auto-stop");
    const downloadBtn = panel.querySelector(".icloud-email-auto-download");
    const pickBtn = panel.querySelector(".icloud-email-auto-pick");
    const clearBtn = panel.querySelector(".icloud-email-auto-clear");
    const fileLabel = panel.querySelector(".icloud-email-auto-file");
    const status = panel.querySelector(".icloud-email-auto-status");
    const log = panel.querySelector(".icloud-email-auto-log");
    const logEntries = loadLog();
    logEntries.forEach((entry) => appendLogRow(log, entry));
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;
    let running = false;
    let stopRequested = false;
    let fileHandle = null;
    let lang = getLang();
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed.x === "number" && typeof parsed.y === "number") {
          panel.style.left = `${parsed.x}px`;
          panel.style.top = `${parsed.y}px`;
        }
        if (parsed && parsed.collapsed) {
          body.style.display = "none";
        }
        if (parsed && parsed.prefix) {
          prefixInput.value = parsed.prefix;
        }
        if (parsed && typeof parsed.start === "number") {
          startInput.value = parsed.start;
        }
        if (parsed && typeof parsed.end === "number") {
          endInput.value = parsed.end;
        }
        if (parsed && parsed.lang) {
          lang = parsed.lang;
        }
      } catch {
      }
    }
    const persistState = (extra = {}) => {
      const rect = panel.getBoundingClientRect();
      const payload = {
        x: rect.left,
        y: rect.top,
        collapsed: body.style.display === "none",
        prefix: prefixInput.value,
        start: Number(startInput.value),
        end: Number(endInput.value),
        lang,
        ...extra
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    };
    let lastStatus = { key: "statusIdle", vars: {} };
    const setStatus = (keyOrText, vars = {}) => {
      if (I18N[lang] && I18N[lang][keyOrText]) {
        lastStatus = { key: keyOrText, vars };
        status.textContent = t(lang, keyOrText, vars);
      } else {
        lastStatus = { key: null, vars: {}, raw: keyOrText };
        status.textContent = keyOrText;
      }
    };
    const applyI18n = () => {
      panel.querySelector(".icloud-email-auto-title").textContent = t(lang, "title");
      panel.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        el.textContent = t(lang, key);
      });
      fileLabel.textContent = t(lang, fileHandle ? "fileSelected" : "fileNone");
      if (lastStatus.key) {
        status.textContent = t(lang, lastStatus.key, lastStatus.vars);
      }
    };
    const updateLangButtons = () => {
      panel.querySelectorAll(".icloud-email-auto-lang button").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-lang") === lang);
      });
    };
    applyI18n();
    updateLangButtons();
    const onPointerMove = (event) => {
      if (!dragging) {
        return;
      }
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      panel.style.left = `${baseX + dx}px`;
      panel.style.top = `${baseY + dy}px`;
    };
    const onPointerUp = () => {
      if (!dragging) {
        return;
      }
      dragging = false;
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      persistState();
    };
    header.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) {
        return;
      }
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      const rect = panel.getBoundingClientRect();
      baseX = rect.left;
      baseY = rect.top;
      document.addEventListener("pointermove", onPointerMove);
      document.addEventListener("pointerup", onPointerUp);
    });
    toggle.addEventListener("click", () => {
      const collapsed = body.style.display === "none";
      body.style.display = collapsed ? "block" : "none";
      persistState({ collapsed: !collapsed });
    });
    prefixInput.addEventListener("input", () => persistState());
    startInput.addEventListener("input", () => persistState());
    endInput.addEventListener("input", () => persistState());
    openBtn.addEventListener("click", async () => {
      setStatus("statusOpening");
      if (!clickHideMyEmailTile()) {
        setStatus("statusTileMissing");
        return;
      }
      try {
        await waitFor(() => getHmeDoc());
        setStatus("statusDialog");
      } catch {
        setStatus("statusDialogFail");
      }
    });
    pickBtn.addEventListener("click", async () => {
      if (!window.showSaveFilePicker) {
        setStatus("statusFileUnsupported");
        return;
      }
      try {
        fileHandle = await window.showSaveFilePicker({
          suggestedName: "icloud-email-auto.txt",
          types: [{ description: "Text", accept: { "text/plain": [".txt"] } }]
        });
        fileLabel.textContent = t(lang, "fileSelected");
        setStatus("statusFileReady");
      } catch (err) {
        setStatus(err && err.message ? err.message : "File picker canceled");
      }
    });
    downloadBtn.addEventListener("click", () => {
      const text = loadLog().map((e) => `${e.label}	${e.email}	${e.createdAt}`).join("\n");
      if (!text) {
        setStatus("statusLogEmpty");
        return;
      }
      downloadBlob(text);
      setStatus("statusLogDownloaded");
    });
    clearBtn.addEventListener("click", () => {
      stopRequested = true;
      running = false;
      runBtn.disabled = false;
      stopBtn.disabled = true;
      clearLog();
      log.innerHTML = "";
      setStatus("statusTasksCleared");
    });
    const appendEntry = async (entry) => {
      const entries = loadLog();
      entries.push(entry);
      saveLog(entries);
      appendLogRow(log, entry);
      if (fileHandle) {
        try {
          await writeToHandle(fileHandle, `${entry.label}	${entry.email}	${entry.createdAt}
`);
        } catch (err) {
          setStatus("statusWriteFail", { message: err && err.message ? err.message : err });
        }
      }
    };
    const runBatch = async () => {
      if (running) {
        return;
      }
      const prefix = prefixInput.value;
      const start = Number(startInput.value);
      const end = Number(endInput.value);
      if (!prefix) {
        setStatus("statusPrefixRequired");
        return;
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0 || end < start) {
        setStatus("statusRangeInvalid");
        return;
      }
      running = true;
      stopRequested = false;
      runBtn.disabled = true;
      stopBtn.disabled = false;
      setStatus("statusRunning", { count: end - start + 1 });
      for (let i = start; i <= end; i++) {
        if (stopRequested) {
          setStatus("statusStopped");
          break;
        }
        const label = `${prefix}${i}`;
        try {
          const email = await createEmailOnce(label, setStatus);
          const entry = { label, email, createdAt: (/* @__PURE__ */ new Date()).toISOString() };
          await appendEntry(entry);
          setStatus("statusCreate", { label, email });
        } catch (err) {
          setStatus(err && err.message ? err.message : "Failed to create email");
          break;
        }
      }
      running = false;
      stopRequested = false;
      runBtn.disabled = false;
      stopBtn.disabled = true;
    };
    runBtn.addEventListener("click", runBatch);
    stopBtn.addEventListener("click", () => {
      if (!running) {
        return;
      }
      stopRequested = true;
      stopBtn.disabled = true;
      setStatus("statusStopping");
    });
    panel.querySelectorAll(".icloud-email-auto-lang button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.getAttribute("data-lang");
        if (!next || next === lang) {
          return;
        }
        lang = next;
        setLang(lang);
        applyI18n();
        updateLangButtons();
        persistState();
      });
    });
  };

  // src/main.user.js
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
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2xvY2FsZXMvZW4uanNvbiIsICIuLi9zcmMvbG9jYWxlcy96aC5qc29uIiwgIi4uL3NyYy9pMThuLmpzIiwgIi4uL3NyYy91dGlscy5qcyIsICIuLi9zcmMvYXV0b21hdGlvbi5qcyIsICIuLi9zcmMvc3RvcmFnZS5qcyIsICIuLi9zcmMvc3R5bGVzLmpzIiwgIi4uL3NyYy91aS5qcyIsICIuLi9zcmMvbWFpbi51c2VyLmpzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJ7XG4gIFwidGl0bGVcIjogXCJpQ2xvdWQgRW1haWwgQXV0b1wiLFxuICBcInByZWZpeFwiOiBcIlByZWZpeFwiLFxuICBcInJhbmdlXCI6IFwiUmFuZ2VcIixcbiAgXCJ0b1wiOiBcInRvXCIsXG4gIFwib3BlblwiOiBcIk9wZW4gSGlkZSBNeSBFbWFpbFwiLFxuICBcInJ1blwiOiBcIlJ1biBCYXRjaFwiLFxuICBcInN0b3BcIjogXCJTdG9wXCIsXG4gIFwiZG93bmxvYWRcIjogXCJEb3dubG9hZCBMb2dcIixcbiAgXCJwaWNrXCI6IFwiUGljayBPdXRwdXQgRmlsZVwiLFxuICBcImNsZWFyXCI6IFwiQ2xlYXIgVGFza3NcIixcbiAgXCJmaWxlTm9uZVwiOiBcIk5vIGZpbGUgc2VsZWN0ZWRcIixcbiAgXCJmaWxlU2VsZWN0ZWRcIjogXCJGaWxlIHNlbGVjdGVkXCIsXG4gIFwic3RhdHVzSWRsZVwiOiBcIklkbGVcIixcbiAgXCJzdGF0dXNPcGVuaW5nXCI6IFwiT3BlbmluZyBIaWRlIE15IEVtYWlsLi4uXCIsXG4gIFwic3RhdHVzRGlhbG9nXCI6IFwiRGlhbG9nIG9wZW5lZFwiLFxuICBcInN0YXR1c0RpYWxvZ0ZhaWxcIjogXCJGYWlsZWQgdG8gb3BlbiBkaWFsb2dcIixcbiAgXCJzdGF0dXNUaWxlTWlzc2luZ1wiOiBcIkhpZGUgTXkgRW1haWwgdGlsZSBub3QgZm91bmRcIixcbiAgXCJzdGF0dXNGaWxlVW5zdXBwb3J0ZWRcIjogXCJGaWxlIHBpY2tlciBub3Qgc3VwcG9ydGVkIGluIHRoaXMgYnJvd3NlclwiLFxuICBcInN0YXR1c0ZpbGVSZWFkeVwiOiBcIk91dHB1dCBmaWxlIHJlYWR5XCIsXG4gIFwic3RhdHVzTG9nRW1wdHlcIjogXCJMb2cgaXMgZW1wdHlcIixcbiAgXCJzdGF0dXNMb2dEb3dubG9hZGVkXCI6IFwiTG9nIGRvd25sb2FkZWRcIixcbiAgXCJzdGF0dXNUYXNrc0NsZWFyZWRcIjogXCJUYXNrcyBjbGVhcmVkXCIsXG4gIFwic3RhdHVzUmFuZ2VJbnZhbGlkXCI6IFwiSW52YWxpZCByYW5nZVwiLFxuICBcInN0YXR1c1ByZWZpeFJlcXVpcmVkXCI6IFwiUHJlZml4IGlzIHJlcXVpcmVkXCIsXG4gIFwic3RhdHVzUnVubmluZ1wiOiBcIlJ1bm5pbmcge2NvdW50fSBqb2JzLi4uXCIsXG4gIFwic3RhdHVzU3RvcHBlZFwiOiBcIlN0b3BwZWRcIixcbiAgXCJzdGF0dXNTdG9wcGluZ1wiOiBcIlN0b3BwaW5nIGFmdGVyIGN1cnJlbnQgam9iLi4uXCIsXG4gIFwic3RhdHVzQ3JlYXRlXCI6IFwiQ3JlYXRlZCB7bGFiZWx9IC0+IHtlbWFpbH1cIixcbiAgXCJzdGF0dXNXcml0ZUZhaWxcIjogXCJXcml0ZSBmYWlsZWQ6IHttZXNzYWdlfVwiXG59XG4iLCAie1xuICBcInRpdGxlXCI6IFwiaUNsb3VkIFx1OTBBRVx1N0JCMVx1ODFFQVx1NTJBOFx1NTMxNlwiLFxuICBcInByZWZpeFwiOiBcIlx1NTI0RFx1N0YwMFwiLFxuICBcInJhbmdlXCI6IFwiXHU4MzAzXHU1NkY0XCIsXG4gIFwidG9cIjogXCJcdTUyMzBcIixcbiAgXCJvcGVuXCI6IFwiXHU2MjUzXHU1RjAwXHU5NjkwXHU4NUNGXHU5MEFFXHU0RUY2XHU1NzMwXHU1NzQwXCIsXG4gIFwicnVuXCI6IFwiXHU2Mjc5XHU5MUNGXHU1MjFCXHU1RUZBXCIsXG4gIFwic3RvcFwiOiBcIlx1NTA1Q1x1NkI2MlwiLFxuICBcImRvd25sb2FkXCI6IFwiXHU0RTBCXHU4RjdEXHU2NUU1XHU1RkQ3XCIsXG4gIFwicGlja1wiOiBcIlx1OTAwOVx1NjJFOVx1OEY5M1x1NTFGQVx1NjU4N1x1NEVGNlwiLFxuICBcImNsZWFyXCI6IFwiXHU2RTA1XHU3QTdBXHU0RUZCXHU1MkExXCIsXG4gIFwiZmlsZU5vbmVcIjogXCJcdTY3MkFcdTkwMDlcdTYyRTlcdTY1ODdcdTRFRjZcIixcbiAgXCJmaWxlU2VsZWN0ZWRcIjogXCJcdTVERjJcdTkwMDlcdTYyRTlcdTY1ODdcdTRFRjZcIixcbiAgXCJzdGF0dXNJZGxlXCI6IFwiXHU3QTdBXHU5NUYyXCIsXG4gIFwic3RhdHVzT3BlbmluZ1wiOiBcIlx1NkI2M1x1NTcyOFx1NjI1M1x1NUYwMFx1OTY5MFx1ODVDRlx1OTBBRVx1NEVGNlx1NTczMFx1NTc0MFx1MjAyNlwiLFxuICBcInN0YXR1c0RpYWxvZ1wiOiBcIlx1NUYzOVx1N0E5N1x1NURGMlx1NjI1M1x1NUYwMFwiLFxuICBcInN0YXR1c0RpYWxvZ0ZhaWxcIjogXCJcdTYyNTNcdTVGMDBcdTVGMzlcdTdBOTdcdTU5MzFcdThEMjVcIixcbiAgXCJzdGF0dXNUaWxlTWlzc2luZ1wiOiBcIlx1NjcyQVx1NjI3RVx1NTIzMFx1OTY5MFx1ODVDRlx1OTBBRVx1NEVGNlx1NTczMFx1NTc0MFx1OEQzNFx1NzI0N1wiLFxuICBcInN0YXR1c0ZpbGVVbnN1cHBvcnRlZFwiOiBcIlx1NUY1M1x1NTI0RFx1NkQ0Rlx1ODlDOFx1NTY2OFx1NEUwRFx1NjUyRlx1NjMwMVx1NjU4N1x1NEVGNlx1OTAwOVx1NjJFOVx1NTY2OFwiLFxuICBcInN0YXR1c0ZpbGVSZWFkeVwiOiBcIlx1OEY5M1x1NTFGQVx1NjU4N1x1NEVGNlx1NURGMlx1NUMzMVx1N0VFQVwiLFxuICBcInN0YXR1c0xvZ0VtcHR5XCI6IFwiXHU2NUU1XHU1RkQ3XHU0RTNBXHU3QTdBXCIsXG4gIFwic3RhdHVzTG9nRG93bmxvYWRlZFwiOiBcIlx1NjVFNVx1NUZEN1x1NURGMlx1NEUwQlx1OEY3RFwiLFxuICBcInN0YXR1c1Rhc2tzQ2xlYXJlZFwiOiBcIlx1NEVGQlx1NTJBMVx1NURGMlx1NkUwNVx1N0E3QVwiLFxuICBcInN0YXR1c1JhbmdlSW52YWxpZFwiOiBcIlx1ODMwM1x1NTZGNFx1NjVFMFx1NjU0OFwiLFxuICBcInN0YXR1c1ByZWZpeFJlcXVpcmVkXCI6IFwiXHU1RkM1XHU5ODdCXHU1ODZCXHU1MTk5XHU1MjREXHU3RjAwXCIsXG4gIFwic3RhdHVzUnVubmluZ1wiOiBcIlx1NkI2M1x1NTcyOFx1NjI2N1x1ODg0QyB7Y291bnR9IFx1NEUyQVx1NEVGQlx1NTJBMVx1MjAyNlwiLFxuICBcInN0YXR1c1N0b3BwZWRcIjogXCJcdTVERjJcdTUwNUNcdTZCNjJcIixcbiAgXCJzdGF0dXNTdG9wcGluZ1wiOiBcIlx1NUMwNlx1NTcyOFx1NUY1M1x1NTI0RFx1NEVGQlx1NTJBMVx1NUI4Q1x1NjIxMFx1NTQwRVx1NTA1Q1x1NkI2Mlx1MjAyNlwiLFxuICBcInN0YXR1c0NyZWF0ZVwiOiBcIlx1NURGMlx1NTIxQlx1NUVGQSB7bGFiZWx9IC0+IHtlbWFpbH1cIixcbiAgXCJzdGF0dXNXcml0ZUZhaWxcIjogXCJcdTUxOTlcdTUxNjVcdTU5MzFcdThEMjVcdUZGMUF7bWVzc2FnZX1cIlxufVxuIiwgImltcG9ydCBlbiBmcm9tIFwiLi9sb2NhbGVzL2VuLmpzb25cIjtcbmltcG9ydCB6aCBmcm9tIFwiLi9sb2NhbGVzL3poLmpzb25cIjtcblxuY29uc3QgTEFOR19LRVkgPSBcImljbG91ZC1lbWFpbC1hdXRvLWxhbmdcIjtcblxuZXhwb3J0IGNvbnN0IEkxOE4gPSB7IGVuLCB6aCB9O1xuXG5leHBvcnQgY29uc3QgZ2V0RGVmYXVsdExhbmcgPSAoKSA9PiAobmF2aWdhdG9yLmxhbmd1YWdlIHx8IFwiXCIpLnN0YXJ0c1dpdGgoXCJ6aFwiKSA/IFwiemhcIiA6IFwiZW5cIjtcbmV4cG9ydCBjb25zdCBnZXRMYW5nID0gKCkgPT4gbG9jYWxTdG9yYWdlLmdldEl0ZW0oTEFOR19LRVkpIHx8IGdldERlZmF1bHRMYW5nKCk7XG5leHBvcnQgY29uc3Qgc2V0TGFuZyA9IChsYW5nKSA9PiBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShMQU5HX0tFWSwgbGFuZyk7XG5cbmV4cG9ydCBjb25zdCB0ID0gKGxhbmcsIGtleSwgdmFycyA9IHt9KSA9PiB7XG4gIGNvbnN0IHRlbXBsYXRlID0gSTE4TltsYW5nXT8uW2tleV0gfHwgSTE4Ti5lbltrZXldIHx8IGtleTtcbiAgcmV0dXJuIHRlbXBsYXRlLnJlcGxhY2UoL1xceyhcXHcrKVxcfS9nLCAoXywgaykgPT4gdmFyc1trXSA/PyBcIlwiKTtcbn07XG4iLCAiZXhwb3J0IGNvbnN0IHNsZWVwID0gKG1zKSA9PiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4gc2V0VGltZW91dChyZXNvbHZlLCBtcykpO1xuXG5leHBvcnQgY29uc3Qgd2FpdEZvciA9IGFzeW5jIChmbiwgeyB0aW1lb3V0ID0gMzAwMDAsIGludGVydmFsID0gMzAwIH0gPSB7fSkgPT4ge1xuICBjb25zdCBzdGFydCA9IERhdGUubm93KCk7XG4gIC8vIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSBuby1jb25zdGFudC1jb25kaXRpb25cbiAgd2hpbGUgKHRydWUpIHtcbiAgICBjb25zdCB2YWx1ZSA9IGZuKCk7XG4gICAgaWYgKHZhbHVlKSB7XG4gICAgICByZXR1cm4gdmFsdWU7XG4gICAgfVxuICAgIGlmIChEYXRlLm5vdygpIC0gc3RhcnQgPiB0aW1lb3V0KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoXCJUaW1lb3V0IHdhaXRpbmcgZm9yIGNvbmRpdGlvblwiKTtcbiAgICB9XG4gICAgYXdhaXQgc2xlZXAoaW50ZXJ2YWwpO1xuICB9XG59O1xuXG5leHBvcnQgY29uc3QgZmluZFRleHROb2RlID0gKHJvb3QsIG1hdGNoZXIpID0+IHtcbiAgY29uc3QgZG9jID0gcm9vdC5ub2RlVHlwZSA9PT0gTm9kZS5ET0NVTUVOVF9OT0RFID8gcm9vdCA6IHJvb3Qub3duZXJEb2N1bWVudCB8fCBkb2N1bWVudDtcbiAgY29uc3Qgd2Fsa2VyID0gZG9jLmNyZWF0ZVRyZWVXYWxrZXIocm9vdCwgTm9kZUZpbHRlci5TSE9XX1RFWFQsIHtcbiAgICBhY2NlcHROb2RlOiAobm9kZSkgPT4gKG1hdGNoZXIobm9kZS5ub2RlVmFsdWUpID8gTm9kZUZpbHRlci5GSUxURVJfQUNDRVBUIDogTm9kZUZpbHRlci5GSUxURVJfUkVKRUNUKVxuICB9KTtcbiAgcmV0dXJuIHdhbGtlci5uZXh0Tm9kZSgpO1xufTtcblxuZXhwb3J0IGNvbnN0IGZpbmRFbGVtZW50QnlUZXh0ID0gKHJvb3QsIHNlbGVjdG9yLCBtYXRjaGVyKSA9PiB7XG4gIGNvbnN0IGVsZW1lbnRzID0gQXJyYXkuZnJvbShyb290LnF1ZXJ5U2VsZWN0b3JBbGwoc2VsZWN0b3IpKTtcbiAgcmV0dXJuIGVsZW1lbnRzLmZpbmQoKGVsKSA9PiBtYXRjaGVyKGVsLnRleHRDb250ZW50IHx8IFwiXCIpKTtcbn07XG4iLCAiaW1wb3J0IHsgc2xlZXAsIHdhaXRGb3IsIGZpbmRUZXh0Tm9kZSwgZmluZEVsZW1lbnRCeVRleHQgfSBmcm9tIFwiLi91dGlscy5qc1wiO1xuXG5leHBvcnQgY29uc3QgZ2V0SG1lRnJhbWUgPSAoKSA9PiB7XG4gIGNvbnN0IGZyYW1lcyA9IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbChcImlmcmFtZVwiKSk7XG4gIHJldHVybiBmcmFtZXMuZmluZCgoZnJhbWUpID0+IGZyYW1lLnNyYyAmJiBmcmFtZS5zcmMuaW5jbHVkZXMoXCIvYXBwbGljYXRpb25zL2hpZGVteWVtYWlsL1wiKSk7XG59O1xuXG5leHBvcnQgY29uc3QgZ2V0SG1lRG9jID0gKCkgPT4ge1xuICBjb25zdCBmcmFtZSA9IGdldEhtZUZyYW1lKCk7XG4gIGlmICghZnJhbWUgfHwgIWZyYW1lLmNvbnRlbnREb2N1bWVudCkge1xuICAgIHJldHVybiBudWxsO1xuICB9XG4gIHJldHVybiBmcmFtZS5jb250ZW50RG9jdW1lbnQ7XG59O1xuXG5leHBvcnQgY29uc3QgY2xpY2tIaWRlTXlFbWFpbFRpbGUgPSAoKSA9PiB7XG4gIGNvbnN0IG1haW4gPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKFwibWFpblwiKSB8fCBkb2N1bWVudDtcbiAgY29uc3QgbGFiZWxzID0gW1wiSGlkZSBNeSBFbWFpbFwiLCBcIlx1OTY5MFx1ODVDRlx1OTBBRVx1NEVGNlx1NTczMFx1NTc0MFwiXTtcblxuICBjb25zdCBieUJ1dHRvbiA9IEFycmF5LmZyb20obWFpbi5xdWVyeVNlbGVjdG9yQWxsKFwiYnV0dG9uLCBbcm9sZT0nYnV0dG9uJ10sIGFcIikpLmZpbmQoKGVsKSA9PiB7XG4gICAgY29uc3QgdGV4dCA9IChlbC50ZXh0Q29udGVudCB8fCBcIlwiKS50cmltKCk7XG4gICAgY29uc3QgYXJpYSA9IChlbC5nZXRBdHRyaWJ1dGUoXCJhcmlhLWxhYmVsXCIpIHx8IFwiXCIpLnRyaW0oKTtcbiAgICByZXR1cm4gbGFiZWxzLnNvbWUoKGxhYmVsKSA9PiB0ZXh0LmluY2x1ZGVzKGxhYmVsKSB8fCBhcmlhLmluY2x1ZGVzKGxhYmVsKSk7XG4gIH0pO1xuICBpZiAoYnlCdXR0b24pIHtcbiAgICBieUJ1dHRvbi5jbGljaygpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgY29uc3QgaGVhZGluZyA9IEFycmF5LmZyb20obWFpbi5xdWVyeVNlbGVjdG9yQWxsKFwiaDIsIGgzLCBoNFwiKSkuZmluZCgoZWwpID0+XG4gICAgbGFiZWxzLmluY2x1ZGVzKChlbC50ZXh0Q29udGVudCB8fCBcIlwiKS50cmltKCkpXG4gICk7XG4gIGlmICghaGVhZGluZykge1xuICAgIHJldHVybiBmYWxzZTtcbiAgfVxuXG4gIGNvbnN0IHRpbGUgPSBoZWFkaW5nLmNsb3Nlc3QoXCJzZWN0aW9uLCBhcnRpY2xlLCBkaXZcIik7XG4gIGlmICh0aWxlKSB7XG4gICAgY29uc3QgYWN0aW9uID0gQXJyYXkuZnJvbSh0aWxlLnF1ZXJ5U2VsZWN0b3JBbGwoXCJidXR0b24sIFtyb2xlPSdidXR0b24nXVwiKSlcbiAgICAgIC5maW5kKChlbCkgPT4ge1xuICAgICAgICBjb25zdCB0ZXh0ID0gKGVsLnRleHRDb250ZW50IHx8IFwiXCIpLnRyaW0oKTtcbiAgICAgICAgY29uc3QgYXJpYSA9IChlbC5nZXRBdHRyaWJ1dGUoXCJhcmlhLWxhYmVsXCIpIHx8IFwiXCIpLnRyaW0oKTtcbiAgICAgICAgcmV0dXJuIGxhYmVscy5zb21lKChsYWJlbCkgPT4gdGV4dC5pbmNsdWRlcyhsYWJlbCkgfHwgYXJpYS5pbmNsdWRlcyhsYWJlbCkpO1xuICAgICAgfSk7XG4gICAgaWYgKGFjdGlvbikge1xuICAgICAgYWN0aW9uLmNsaWNrKCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gIH1cblxuICBoZWFkaW5nLmRpc3BhdGNoRXZlbnQobmV3IE1vdXNlRXZlbnQoXCJjbGlja1wiLCB7IGJ1YmJsZXM6IHRydWUgfSkpO1xuICBjb25zdCBwYXJlbnQgPSBoZWFkaW5nLmNsb3Nlc3QoXCJidXR0b24sIFtyb2xlPSdidXR0b24nXSwgYSwgZGl2XCIpO1xuICBpZiAocGFyZW50ICYmIHBhcmVudCAhPT0gaGVhZGluZykge1xuICAgIHBhcmVudC5kaXNwYXRjaEV2ZW50KG5ldyBNb3VzZUV2ZW50KFwiY2xpY2tcIiwgeyBidWJibGVzOiB0cnVlIH0pKTtcbiAgfVxuICByZXR1cm4gdHJ1ZTtcbn07XG5cbmV4cG9ydCBjb25zdCBjbGlja0FkZEJ1dHRvbiA9IChkb2MpID0+IHtcbiAgY29uc3QgZGlhbG9nID0gZG9jLnF1ZXJ5U2VsZWN0b3IoXCJbcm9sZT0nZGlhbG9nJ11cIikgfHwgZG9jO1xuICBjb25zdCBjYW5kaWRhdGVzID0gQXJyYXkuZnJvbShkaWFsb2cucXVlcnlTZWxlY3RvckFsbChcImJ1dHRvblwiKSk7XG4gIGNvbnN0IGFkZEJ1dHRvbiA9IGNhbmRpZGF0ZXMuZmluZCgoYnRuKSA9PiB7XG4gICAgY29uc3QgdGV4dCA9IChidG4udGV4dENvbnRlbnQgfHwgXCJcIikudHJpbSgpO1xuICAgIGNvbnN0IHRpdGxlID0gKGJ0bi5nZXRBdHRyaWJ1dGUoXCJ0aXRsZVwiKSB8fCBcIlwiKS50cmltKCk7XG4gICAgY29uc3QgYXJpYSA9IChidG4uZ2V0QXR0cmlidXRlKFwiYXJpYS1sYWJlbFwiKSB8fCBcIlwiKS50cmltKCk7XG4gICAgcmV0dXJuIHRleHQgPT09IFwiQWRkXCIgfHwgdGl0bGUgPT09IFwiQWRkXCIgfHwgYXJpYSA9PT0gXCJBZGRcIjtcbiAgfSkgfHwgZGlhbG9nLnF1ZXJ5U2VsZWN0b3IoXCIuQWRkQnV0dG9uIGJ1dHRvbiwgLkljb25CdXR0b24uQWRkQnV0dG9uIGJ1dHRvblwiKTtcbiAgaWYgKCFhZGRCdXR0b24pIHtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbiAgYWRkQnV0dG9uLmNsaWNrKCk7XG4gIHJldHVybiB0cnVlO1xufTtcblxuZXhwb3J0IGNvbnN0IHdhaXRGb3JHZW5lcmF0ZWRFbWFpbCA9IChkb2MpID0+IHtcbiAgcmV0dXJuIHdhaXRGb3IoKCkgPT4ge1xuICAgIGNvbnN0IGRpYWxvZyA9IGRvYy5xdWVyeVNlbGVjdG9yKFwiW3JvbGU9J2RpYWxvZyddXCIpIHx8IGRvYztcbiAgICBjb25zdCBub2RlID0gZmluZFRleHROb2RlKGRpYWxvZywgKHRleHQpID0+IC9AaWNsb3VkXFwuY29tLy50ZXN0KHRleHQpKTtcbiAgICBpZiAoIW5vZGUpIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICBjb25zdCB2YWx1ZSA9IG5vZGUubm9kZVZhbHVlLnRyaW0oKTtcbiAgICByZXR1cm4gdmFsdWUuaW5jbHVkZXMoXCJAaWNsb3VkLmNvbVwiKSA/IHZhbHVlIDogbnVsbDtcbiAgfSk7XG59O1xuXG5leHBvcnQgY29uc3QgZmluZExhYmVsSW5wdXQgPSAoZG9jKSA9PiB7XG4gIGNvbnN0IGRpcmVjdCA9IGRvYy5xdWVyeVNlbGVjdG9yKFwiaW5wdXRbbmFtZT0naG1lLWxhYmVsJ11cIik7XG4gIGlmIChkaXJlY3QpIHtcbiAgICByZXR1cm4gZGlyZWN0O1xuICB9XG5cbiAgY29uc3QgbGFiZWxsZWQgPSBkb2MucXVlcnlTZWxlY3RvcihcImlucHV0W2FyaWEtbGFiZWxsZWRieV1cIik7XG4gIGlmIChsYWJlbGxlZCkge1xuICAgIGNvbnN0IGxhYmVsSWQgPSBsYWJlbGxlZC5nZXRBdHRyaWJ1dGUoXCJhcmlhLWxhYmVsbGVkYnlcIik7XG4gICAgY29uc3QgbGFiZWwgPSBsYWJlbElkID8gZG9jLmdldEVsZW1lbnRCeUlkKGxhYmVsSWQpIDogbnVsbDtcbiAgICBpZiAobGFiZWwgJiYgL0xhYmVsIHlvdXIgZW1haWwgYWRkcmVzcy8udGVzdChsYWJlbC50ZXh0Q29udGVudCB8fCBcIlwiKSkge1xuICAgICAgcmV0dXJuIGxhYmVsbGVkO1xuICAgIH1cbiAgfVxuXG4gIGNvbnN0IHBsYWNlaG9sZGVyID0gZG9jLnF1ZXJ5U2VsZWN0b3IoXCJpbnB1dFtwbGFjZWhvbGRlcl1cIik7XG4gIGlmIChwbGFjZWhvbGRlciAmJiAvTGFiZWwgeW91ciBlbWFpbCBhZGRyZXNzLy50ZXN0KHBsYWNlaG9sZGVyLmdldEF0dHJpYnV0ZShcInBsYWNlaG9sZGVyXCIpIHx8IFwiXCIpKSB7XG4gICAgcmV0dXJuIHBsYWNlaG9sZGVyO1xuICB9XG5cbiAgcmV0dXJuIG51bGw7XG59O1xuXG5leHBvcnQgY29uc3Qgc2V0SW5wdXRWYWx1ZSA9IGFzeW5jIChpbnB1dCwgdmFsdWUpID0+IHtcbiAgaW5wdXQuc2Nyb2xsSW50b1ZpZXcoeyBibG9jazogXCJjZW50ZXJcIiB9KTtcbiAgaW5wdXQuZGlzcGF0Y2hFdmVudChuZXcgUG9pbnRlckV2ZW50KFwicG9pbnRlcmRvd25cIiwgeyBidWJibGVzOiB0cnVlIH0pKTtcbiAgaW5wdXQuZGlzcGF0Y2hFdmVudChuZXcgUG9pbnRlckV2ZW50KFwicG9pbnRlcnVwXCIsIHsgYnViYmxlczogdHJ1ZSB9KSk7XG4gIGlucHV0LmRpc3BhdGNoRXZlbnQobmV3IE1vdXNlRXZlbnQoXCJtb3VzZWRvd25cIiwgeyBidWJibGVzOiB0cnVlIH0pKTtcbiAgaW5wdXQuZGlzcGF0Y2hFdmVudChuZXcgTW91c2VFdmVudChcIm1vdXNldXBcIiwgeyBidWJibGVzOiB0cnVlIH0pKTtcbiAgaW5wdXQuZGlzcGF0Y2hFdmVudChuZXcgTW91c2VFdmVudChcImNsaWNrXCIsIHsgYnViYmxlczogdHJ1ZSB9KSk7XG4gIGlucHV0LmZvY3VzKCk7XG5cbiAgY29uc3QgbmF0aXZlU2V0dGVyID0gT2JqZWN0LmdldE93blByb3BlcnR5RGVzY3JpcHRvcihcbiAgICB3aW5kb3cuSFRNTElucHV0RWxlbWVudC5wcm90b3R5cGUsXG4gICAgXCJ2YWx1ZVwiXG4gICk/LnNldDtcbiAgaWYgKCFuYXRpdmVTZXR0ZXIpIHtcbiAgICBpbnB1dC52YWx1ZSA9IFwiXCI7XG4gIH0gZWxzZSB7XG4gICAgbmF0aXZlU2V0dGVyLmNhbGwoaW5wdXQsIFwiXCIpO1xuICB9XG4gIGlucHV0LmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KFwiaW5wdXRcIiwgeyBidWJibGVzOiB0cnVlIH0pKTtcblxuICBmb3IgKGNvbnN0IGNoYXIgb2YgdmFsdWUpIHtcbiAgICBpbnB1dC5kaXNwYXRjaEV2ZW50KG5ldyBLZXlib2FyZEV2ZW50KFwia2V5ZG93blwiLCB7IGtleTogY2hhciwgYnViYmxlczogdHJ1ZSB9KSk7XG4gICAgaW5wdXQuZGlzcGF0Y2hFdmVudChuZXcgSW5wdXRFdmVudChcImJlZm9yZWlucHV0XCIsIHsgZGF0YTogY2hhciwgaW5wdXRUeXBlOiBcImluc2VydFRleHRcIiwgYnViYmxlczogdHJ1ZSB9KSk7XG4gICAgaWYgKG5hdGl2ZVNldHRlcikge1xuICAgICAgbmF0aXZlU2V0dGVyLmNhbGwoaW5wdXQsIGlucHV0LnZhbHVlICsgY2hhcik7XG4gICAgfSBlbHNlIHtcbiAgICAgIGlucHV0LnZhbHVlICs9IGNoYXI7XG4gICAgfVxuICAgIGlucHV0LmRpc3BhdGNoRXZlbnQobmV3IElucHV0RXZlbnQoXCJpbnB1dFwiLCB7IGRhdGE6IGNoYXIsIGlucHV0VHlwZTogXCJpbnNlcnRUZXh0XCIsIGJ1YmJsZXM6IHRydWUgfSkpO1xuICAgIGlucHV0LmRpc3BhdGNoRXZlbnQobmV3IEtleWJvYXJkRXZlbnQoXCJrZXl1cFwiLCB7IGtleTogY2hhciwgYnViYmxlczogdHJ1ZSB9KSk7XG4gICAgYXdhaXQgc2xlZXAoMjApO1xuICB9XG5cbiAgaW5wdXQuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoXCJjaGFuZ2VcIiwgeyBidWJibGVzOiB0cnVlIH0pKTtcbiAgaW5wdXQuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoXCJibHVyXCIsIHsgYnViYmxlczogdHJ1ZSB9KSk7XG59O1xuXG5leHBvcnQgY29uc3QgZmluZENyZWF0ZUJ1dHRvbiA9IChkb2MpID0+IHtcbiAgcmV0dXJuIGZpbmRFbGVtZW50QnlUZXh0KGRvYywgXCJidXR0b25cIiwgKHRleHQpID0+IHRleHQudHJpbSgpID09PSBcIkNyZWF0ZSBlbWFpbCBhZGRyZXNzXCIpO1xufTtcblxuZXhwb3J0IGNvbnN0IHdhaXRGb3JEZXRhaWxzRW1haWwgPSAoZG9jKSA9PiB7XG4gIHJldHVybiB3YWl0Rm9yKCgpID0+IHtcbiAgICBjb25zdCBkaWFsb2cgPSBkb2MucXVlcnlTZWxlY3RvcihcIltyb2xlPSdkaWFsb2cnXVwiKSB8fCBkb2M7XG4gICAgY29uc3QgbGFiZWxOb2RlID0gZmluZFRleHROb2RlKGRpYWxvZywgKHRleHQpID0+IHRleHQudHJpbSgpID09PSBcIkhpZGUgTXkgRW1haWw6XCIpO1xuICAgIGlmICghbGFiZWxOb2RlIHx8ICFsYWJlbE5vZGUucGFyZW50RWxlbWVudCkge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIGNvbnN0IHJvdyA9IGxhYmVsTm9kZS5wYXJlbnRFbGVtZW50LnBhcmVudEVsZW1lbnQgfHwgbGFiZWxOb2RlLnBhcmVudEVsZW1lbnQ7XG4gICAgY29uc3QgZW1haWxOb2RlID0gZmluZFRleHROb2RlKHJvdywgKHRleHQpID0+IC9AaWNsb3VkXFwuY29tLy50ZXN0KHRleHQpKTtcbiAgICBpZiAoIWVtYWlsTm9kZSkge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICAgIHJldHVybiBlbWFpbE5vZGUubm9kZVZhbHVlLnRyaW0oKTtcbiAgfSk7XG59O1xuXG5leHBvcnQgY29uc3QgY2xpY2tCYWNrQnV0dG9uID0gKGRvYykgPT4ge1xuICBjb25zdCBkaWFsb2cgPSBkb2MucXVlcnlTZWxlY3RvcihcIltyb2xlPSdkaWFsb2cnXVwiKSB8fCBkb2M7XG4gIGNvbnN0IGJhY2tCdXR0b24gPSBmaW5kRWxlbWVudEJ5VGV4dChkaWFsb2csIFwiYnV0dG9uXCIsICh0ZXh0KSA9PiB0ZXh0LnRyaW0oKSA9PT0gXCJCYWNrXCIpO1xuICBpZiAoIWJhY2tCdXR0b24pIHtcbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cbiAgYmFja0J1dHRvbi5jbGljaygpO1xuICByZXR1cm4gdHJ1ZTtcbn07XG5cbmV4cG9ydCBjb25zdCBjcmVhdGVFbWFpbE9uY2UgPSBhc3luYyAobGFiZWwsIHNldFN0YXR1cykgPT4ge1xuICBzZXRTdGF0dXMoXCJzdGF0dXNPcGVuaW5nXCIpO1xuICBhd2FpdCB3YWl0Rm9yKCgpID0+IGNsaWNrSGlkZU15RW1haWxUaWxlKCksIHsgdGltZW91dDogMjAwMDAsIGludGVydmFsOiA1MDAgfSk7XG5cbiAgY29uc3QgZG9jID0gYXdhaXQgd2FpdEZvcigoKSA9PiBnZXRIbWVEb2MoKSwgeyB0aW1lb3V0OiAyMDAwMCwgaW50ZXJ2YWw6IDUwMCB9KTtcblxuICBzZXRTdGF0dXMoXCJzdGF0dXNPcGVuaW5nXCIpO1xuICBhd2FpdCB3YWl0Rm9yKCgpID0+IGNsaWNrQWRkQnV0dG9uKGRvYyksIHsgdGltZW91dDogMjAwMDAsIGludGVydmFsOiA1MDAgfSk7XG5cbiAgc2V0U3RhdHVzKFwic3RhdHVzT3BlbmluZ1wiKTtcbiAgYXdhaXQgd2FpdEZvckdlbmVyYXRlZEVtYWlsKGRvYyk7XG5cbiAgY29uc3QgbGFiZWxJbnB1dCA9IGZpbmRMYWJlbElucHV0KGRvYyk7XG4gIGlmICghbGFiZWxJbnB1dCkge1xuICAgIHRocm93IG5ldyBFcnJvcihcIkxhYmVsIGlucHV0IG5vdCBmb3VuZFwiKTtcbiAgfVxuICBhd2FpdCBzZXRJbnB1dFZhbHVlKGxhYmVsSW5wdXQsIGxhYmVsKTtcblxuICBjb25zdCBjcmVhdGVCdXR0b24gPSBhd2FpdCB3YWl0Rm9yKCgpID0+IGZpbmRDcmVhdGVCdXR0b24oZG9jKSk7XG4gIGF3YWl0IHdhaXRGb3IoKCkgPT4gIWNyZWF0ZUJ1dHRvbi5kaXNhYmxlZCwgeyB0aW1lb3V0OiAxMDAwMCwgaW50ZXJ2YWw6IDIwMCB9KTtcbiAgY3JlYXRlQnV0dG9uLmNsaWNrKCk7XG5cbiAgc2V0U3RhdHVzKFwic3RhdHVzT3BlbmluZ1wiKTtcbiAgY29uc3QgZW1haWwgPSBhd2FpdCB3YWl0Rm9yRGV0YWlsc0VtYWlsKGRvYyk7XG5cbiAgYXdhaXQgd2FpdEZvcigoKSA9PiBjbGlja0JhY2tCdXR0b24oZG9jKSwgeyB0aW1lb3V0OiAxNTAwMCwgaW50ZXJ2YWw6IDUwMCB9KTtcbiAgYXdhaXQgd2FpdEZvcigoKSA9PiBjbGlja0FkZEJ1dHRvbihkb2MpLCB7IHRpbWVvdXQ6IDE1MDAwLCBpbnRlcnZhbDogNTAwIH0pO1xuICByZXR1cm4gZW1haWw7XG59O1xuIiwgImNvbnN0IExPR19LRVkgPSBcImljbG91ZC1lbWFpbC1hdXRvLWxvZ1wiO1xuXG5leHBvcnQgY29uc3QgbG9hZExvZyA9ICgpID0+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBsb2NhbFN0b3JhZ2UuZ2V0SXRlbShMT0dfS0VZKTtcbiAgICByZXR1cm4gcmF3ID8gSlNPTi5wYXJzZShyYXcpIDogW107XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBbXTtcbiAgfVxufTtcblxuZXhwb3J0IGNvbnN0IHNhdmVMb2cgPSAoZW50cmllcykgPT4ge1xuICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShMT0dfS0VZLCBKU09OLnN0cmluZ2lmeShlbnRyaWVzLnNsaWNlKC0zMDApKSk7XG59O1xuXG5leHBvcnQgY29uc3QgY2xlYXJMb2cgPSAoKSA9PiB7XG4gIGxvY2FsU3RvcmFnZS5yZW1vdmVJdGVtKExPR19LRVkpO1xufTtcblxuZXhwb3J0IGNvbnN0IGFwcGVuZExvZ1JvdyA9IChjb250YWluZXIsIGVudHJ5KSA9PiB7XG4gIGNvbnN0IHJvdyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoXCJkaXZcIik7XG4gIHJvdy5jbGFzc05hbWUgPSBcImljbG91ZC1lbWFpbC1hdXRvLWxvZy1yb3dcIjtcbiAgcm93LnRleHRDb250ZW50ID0gYCR7ZW50cnkubGFiZWx9IC0+ICR7ZW50cnkuZW1haWx9YDtcbiAgY29udGFpbmVyLnByZXBlbmQocm93KTtcbn07XG5cbmV4cG9ydCBjb25zdCB3cml0ZVRvSGFuZGxlID0gYXN5bmMgKGhhbmRsZSwgY29udGVudCkgPT4ge1xuICBjb25zdCBmaWxlID0gYXdhaXQgaGFuZGxlLmdldEZpbGUoKTtcbiAgY29uc3QgZXhpc3RpbmcgPSBhd2FpdCBmaWxlLnRleHQoKTtcbiAgY29uc3Qgd3JpdGFibGUgPSBhd2FpdCBoYW5kbGUuY3JlYXRlV3JpdGFibGUoKTtcbiAgYXdhaXQgd3JpdGFibGUud3JpdGUoZXhpc3RpbmcgKyBjb250ZW50KTtcbiAgYXdhaXQgd3JpdGFibGUuY2xvc2UoKTtcbn07XG5cbmV4cG9ydCBjb25zdCBkb3dubG9hZEJsb2IgPSAodGV4dCwgZmlsZW5hbWUgPSBcImljbG91ZC1lbWFpbC1hdXRvLnR4dFwiKSA9PiB7XG4gIGNvbnN0IGJsb2IgPSBuZXcgQmxvYihbdGV4dF0sIHsgdHlwZTogXCJ0ZXh0L3BsYWluXCIgfSk7XG4gIGNvbnN0IHVybCA9IFVSTC5jcmVhdGVPYmplY3RVUkwoYmxvYik7XG4gIGNvbnN0IGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KFwiYVwiKTtcbiAgYS5ocmVmID0gdXJsO1xuICBhLmRvd25sb2FkID0gZmlsZW5hbWU7XG4gIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQoYSk7XG4gIGEuY2xpY2soKTtcbiAgZG9jdW1lbnQuYm9keS5yZW1vdmVDaGlsZChhKTtcbiAgVVJMLnJldm9rZU9iamVjdFVSTCh1cmwpO1xufTtcbiIsICJleHBvcnQgY29uc3QgUEFORUxfQ1NTID0gYFxuICAjaWNsb3VkLWVtYWlsLWF1dG8tcGFuZWwge1xuICAgIHBvc2l0aW9uOiBmaXhlZDtcbiAgICB0b3A6IDEyMHB4O1xuICAgIHJpZ2h0OiAyNHB4O1xuICAgIHotaW5kZXg6IDk5OTk5O1xuICAgIHdpZHRoOiAzNDBweDtcbiAgICBiYWNrZ3JvdW5kOiBsaW5lYXItZ3JhZGllbnQoMTYwZGVnLCAjMGExZDNhIDAlLCAjMTAyYzVjIDEwMCUpO1xuICAgIGNvbG9yOiAjZjJmNmZmO1xuICAgIGJvcmRlci1yYWRpdXM6IDE0cHg7XG4gICAgYm94LXNoYWRvdzogMCAxNnB4IDM2cHggcmdiYSgwLCAwLCAwLCAwLjM1KTtcbiAgICBmb250LWZhbWlseTogXCJBdmVuaXIgTmV4dFwiLCBcIlNlZ29lIFVJXCIsIHNhbnMtc2VyaWY7XG4gICAgYm9yZGVyOiAxcHggc29saWQgcmdiYSgyNTUsIDI1NSwgMjU1LCAwLjA4KTtcbiAgICBvdmVyZmxvdzogaGlkZGVuO1xuICB9XG4gIC5pY2xvdWQtZW1haWwtYXV0by1oZWFkZXIge1xuICAgIGRpc3BsYXk6IGZsZXg7XG4gICAgYWxpZ24taXRlbXM6IGNlbnRlcjtcbiAgICBqdXN0aWZ5LWNvbnRlbnQ6IHNwYWNlLWJldHdlZW47XG4gICAgcGFkZGluZzogMTJweCAxNHB4O1xuICAgIGN1cnNvcjogZ3JhYjtcbiAgICBiYWNrZ3JvdW5kOiByZ2JhKDE1LCA0OSwgMTA1LCAwLjg1KTtcbiAgfVxuICAuaWNsb3VkLWVtYWlsLWF1dG8tdGl0bGUge1xuICAgIGZvbnQtc2l6ZTogMTJweDtcbiAgICBmb250LXdlaWdodDogNzAwO1xuICAgIGxldHRlci1zcGFjaW5nOiAwLjZweDtcbiAgICB0ZXh0LXRyYW5zZm9ybTogdXBwZXJjYXNlO1xuICB9XG4gIC5pY2xvdWQtZW1haWwtYXV0by1hY3Rpb25zIHtcbiAgICBkaXNwbGF5OiBmbGV4O1xuICAgIGFsaWduLWl0ZW1zOiBjZW50ZXI7XG4gICAgZ2FwOiA4cHg7XG4gIH1cbiAgLmljbG91ZC1lbWFpbC1hdXRvLWxhbmcge1xuICAgIGRpc3BsYXk6IGZsZXg7XG4gICAgZ2FwOiA2cHg7XG4gIH1cbiAgLmljbG91ZC1lbWFpbC1hdXRvLWxhbmcgYnV0dG9uIHtcbiAgICBib3JkZXI6IG5vbmU7XG4gICAgYmFja2dyb3VuZDogcmdiYSgyNTUsIDI1NSwgMjU1LCAwLjEyKTtcbiAgICBjb2xvcjogI2YyZjZmZjtcbiAgICBib3JkZXItcmFkaXVzOiA2cHg7XG4gICAgcGFkZGluZzogNHB4IDZweDtcbiAgICBmb250LXNpemU6IDExcHg7XG4gICAgY3Vyc29yOiBwb2ludGVyO1xuICB9XG4gIC5pY2xvdWQtZW1haWwtYXV0by1sYW5nIGJ1dHRvbi5hY3RpdmUge1xuICAgIGJhY2tncm91bmQ6ICNmMGI0Mjk7XG4gICAgY29sb3I6ICMwYjFkM2E7XG4gICAgZm9udC13ZWlnaHQ6IDcwMDtcbiAgfVxuICAuaWNsb3VkLWVtYWlsLWF1dG8tdG9nZ2xlIHtcbiAgICBib3JkZXI6IG5vbmU7XG4gICAgYmFja2dyb3VuZDogcmdiYSgwLCAwLCAwLCAwLjM1KTtcbiAgICBjb2xvcjogI2YyZjZmZjtcbiAgICB3aWR0aDogMjZweDtcbiAgICBoZWlnaHQ6IDI2cHg7XG4gICAgYm9yZGVyLXJhZGl1czogN3B4O1xuICAgIGN1cnNvcjogcG9pbnRlcjtcbiAgfVxuICAuaWNsb3VkLWVtYWlsLWF1dG8tYm9keSB7XG4gICAgcGFkZGluZzogMTRweDtcbiAgICBkaXNwbGF5OiBibG9jaztcbiAgfVxuICAuaWNsb3VkLWVtYWlsLWF1dG8tcm93IHtcbiAgICBkaXNwbGF5OiBmbGV4O1xuICAgIGFsaWduLWl0ZW1zOiBjZW50ZXI7XG4gICAgZ2FwOiA4cHg7XG4gICAgbWFyZ2luLWJvdHRvbTogMTBweDtcbiAgICBmbGV4LXdyYXA6IHdyYXA7XG4gIH1cbiAgLmljbG91ZC1lbWFpbC1hdXRvLXJvdyBsYWJlbCB7XG4gICAgZm9udC1zaXplOiAxMnB4O1xuICAgIGNvbG9yOiAjYzdkNmZmO1xuICB9XG4gIC5pY2xvdWQtZW1haWwtYXV0by1pbnB1dCB7XG4gICAgZmxleDogMTtcbiAgICBtaW4td2lkdGg6IDYwcHg7XG4gICAgcGFkZGluZzogN3B4IDlweDtcbiAgICBib3JkZXItcmFkaXVzOiA4cHg7XG4gICAgYm9yZGVyOiBub25lO1xuICAgIG91dGxpbmU6IG5vbmU7XG4gIH1cbiAgLmljbG91ZC1lbWFpbC1hdXRvLWlucHV0LnN0YXJ0LFxuICAuaWNsb3VkLWVtYWlsLWF1dG8taW5wdXQuZW5kIHtcbiAgICB3aWR0aDogNzBweDtcbiAgICBmbGV4OiAwIDAgYXV0bztcbiAgfVxuICAuaWNsb3VkLWVtYWlsLWF1dG8tc2VwIHtcbiAgICBjb2xvcjogI2JjZDNmZjtcbiAgICBmb250LXNpemU6IDEycHg7XG4gIH1cbiAgLmljbG91ZC1lbWFpbC1hdXRvLXJvdyBidXR0b24ge1xuICAgIGJvcmRlcjogbm9uZTtcbiAgICBib3JkZXItcmFkaXVzOiA4cHg7XG4gICAgcGFkZGluZzogOHB4IDEwcHg7XG4gICAgYmFja2dyb3VuZDogIzJjNmJlZDtcbiAgICBjb2xvcjogd2hpdGU7XG4gICAgZm9udC1zaXplOiAxMnB4O1xuICAgIGN1cnNvcjogcG9pbnRlcjtcbiAgfVxuICAuaWNsb3VkLWVtYWlsLWF1dG8tcm93IGJ1dHRvbjpkaXNhYmxlZCB7XG4gICAgb3BhY2l0eTogMC42O1xuICAgIGN1cnNvcjogbm90LWFsbG93ZWQ7XG4gIH1cbiAgLmljbG91ZC1lbWFpbC1hdXRvLWZpbGUge1xuICAgIGZvbnQtc2l6ZTogMTFweDtcbiAgICBjb2xvcjogI2JjZDNmZjtcbiAgICBmbGV4OiAxO1xuICAgIG1pbi13aWR0aDogMTIwcHg7XG4gIH1cbiAgLmljbG91ZC1lbWFpbC1hdXRvLXN0YXR1cyB7XG4gICAgZm9udC1zaXplOiAxMnB4O1xuICAgIG1hcmdpbi1ib3R0b206IDhweDtcbiAgICBjb2xvcjogI2JjZDNmZjtcbiAgfVxuICAuaWNsb3VkLWVtYWlsLWF1dG8tbG9nIHtcbiAgICBtYXgtaGVpZ2h0OiAyMDBweDtcbiAgICBvdmVyZmxvdzogYXV0bztcbiAgICBmb250LXNpemU6IDExcHg7XG4gICAgYmFja2dyb3VuZDogcmdiYSgyNTUsIDI1NSwgMjU1LCAwLjA4KTtcbiAgICBwYWRkaW5nOiA4cHg7XG4gICAgYm9yZGVyLXJhZGl1czogOHB4O1xuICB9XG4gIC5pY2xvdWQtZW1haWwtYXV0by1sb2ctcm93IHtcbiAgICBtYXJnaW4tYm90dG9tOiA2cHg7XG4gICAgd29yZC1icmVhazogYnJlYWstYWxsO1xuICB9XG5gO1xuIiwgImltcG9ydCB7IEkxOE4sIGdldExhbmcsIHNldExhbmcsIHQgfSBmcm9tIFwiLi9pMThuLmpzXCI7XG5pbXBvcnQgeyB3YWl0Rm9yIH0gZnJvbSBcIi4vdXRpbHMuanNcIjtcbmltcG9ydCB7IGNsaWNrSGlkZU15RW1haWxUaWxlLCBjcmVhdGVFbWFpbE9uY2UsIGdldEhtZURvYyB9IGZyb20gXCIuL2F1dG9tYXRpb24uanNcIjtcbmltcG9ydCB7IGxvYWRMb2csIHNhdmVMb2csIGNsZWFyTG9nLCBhcHBlbmRMb2dSb3csIHdyaXRlVG9IYW5kbGUsIGRvd25sb2FkQmxvYiB9IGZyb20gXCIuL3N0b3JhZ2UuanNcIjtcbmltcG9ydCB7IFBBTkVMX0NTUyB9IGZyb20gXCIuL3N0eWxlcy5qc1wiO1xuXG5jb25zdCBTVE9SQUdFX0tFWSA9IFwiaWNsb3VkLWVtYWlsLWF1dG8tcGFuZWxcIjtcblxuY29uc3QgaW5qZWN0U3R5bGVzID0gKCkgPT4ge1xuICBjb25zdCBzdHlsZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoXCJzdHlsZVwiKTtcbiAgc3R5bGUudGV4dENvbnRlbnQgPSBQQU5FTF9DU1M7XG4gIGRvY3VtZW50LmhlYWQuYXBwZW5kQ2hpbGQoc3R5bGUpO1xufTtcblxuZXhwb3J0IGNvbnN0IGNyZWF0ZVBhbmVsID0gKCkgPT4ge1xuICBpbmplY3RTdHlsZXMoKTtcblxuICBjb25zdCBwYW5lbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoXCJkaXZcIik7XG4gIHBhbmVsLmlkID0gXCJpY2xvdWQtZW1haWwtYXV0by1wYW5lbFwiO1xuICBwYW5lbC5pbm5lckhUTUwgPSBgXG4gICAgPGRpdiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLWhlYWRlclwiPlxuICAgICAgPGRpdiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLXRpdGxlXCI+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tYWN0aW9uc1wiPlxuICAgICAgICA8ZGl2IGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tbGFuZ1wiPlxuICAgICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGRhdGEtbGFuZz1cImVuXCI+RU48L2J1dHRvbj5cbiAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBkYXRhLWxhbmc9XCJ6aFwiPlx1NEUyRFx1NjU4NzwvYnV0dG9uPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJpY2xvdWQtZW1haWwtYXV0by10b2dnbGVcIj5fPC9idXR0b24+XG4gICAgICA8L2Rpdj5cbiAgICA8L2Rpdj5cbiAgICA8ZGl2IGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tYm9keVwiPlxuICAgICAgPGRpdiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLXJvd1wiPlxuICAgICAgICA8bGFiZWwgZGF0YS1pMThuPVwicHJlZml4XCI+PC9sYWJlbD5cbiAgICAgICAgPGlucHV0IHR5cGU9XCJ0ZXh0XCIgY2xhc3M9XCJpY2xvdWQtZW1haWwtYXV0by1pbnB1dCBwcmVmaXhcIiB2YWx1ZT1cIndlZXgtXCIgLz5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLXJvd1wiPlxuICAgICAgICA8bGFiZWwgZGF0YS1pMThuPVwicmFuZ2VcIj48L2xhYmVsPlxuICAgICAgICA8aW5wdXQgdHlwZT1cIm51bWJlclwiIGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8taW5wdXQgc3RhcnRcIiB2YWx1ZT1cIjFcIiBtaW49XCIxXCIgLz5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJpY2xvdWQtZW1haWwtYXV0by1zZXBcIiBkYXRhLWkxOG49XCJ0b1wiPjwvc3Bhbj5cbiAgICAgICAgPGlucHV0IHR5cGU9XCJudW1iZXJcIiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLWlucHV0IGVuZFwiIHZhbHVlPVwiMVwiIG1pbj1cIjFcIiAvPlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tcm93XCI+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tb3BlblwiIGRhdGEtaTE4bj1cIm9wZW5cIj48L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJpY2xvdWQtZW1haWwtYXV0by1ydW5cIiBkYXRhLWkxOG49XCJydW5cIj48L2J1dHRvbj5cbiAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJpY2xvdWQtZW1haWwtYXV0by1zdG9wXCIgZGF0YS1pMThuPVwic3RvcFwiIGRpc2FibGVkPjwvYnV0dG9uPlxuICAgICAgPC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tcm93XCI+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tZG93bmxvYWRcIiBkYXRhLWkxOG49XCJkb3dubG9hZFwiPjwvYnV0dG9uPlxuICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLXBpY2tcIiBkYXRhLWkxOG49XCJwaWNrXCI+PC9idXR0b24+XG4gICAgICAgIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiaWNsb3VkLWVtYWlsLWF1dG8tY2xlYXJcIiBkYXRhLWkxOG49XCJjbGVhclwiPjwvYnV0dG9uPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLWZpbGVcIiBkYXRhLWkxOG49XCJmaWxlTm9uZVwiPjwvc3Bhbj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cImljbG91ZC1lbWFpbC1hdXRvLXN0YXR1c1wiIGRhdGEtaTE4bj1cInN0YXR1c0lkbGVcIj48L2Rpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJpY2xvdWQtZW1haWwtYXV0by1sb2dcIj48L2Rpdj5cbiAgICA8L2Rpdj5cbiAgYDtcblxuICBkb2N1bWVudC5ib2R5LmFwcGVuZENoaWxkKHBhbmVsKTtcblxuICBjb25zdCBoZWFkZXIgPSBwYW5lbC5xdWVyeVNlbGVjdG9yKFwiLmljbG91ZC1lbWFpbC1hdXRvLWhlYWRlclwiKTtcbiAgY29uc3QgdG9nZ2xlID0gcGFuZWwucXVlcnlTZWxlY3RvcihcIi5pY2xvdWQtZW1haWwtYXV0by10b2dnbGVcIik7XG4gIGNvbnN0IGJvZHkgPSBwYW5lbC5xdWVyeVNlbGVjdG9yKFwiLmljbG91ZC1lbWFpbC1hdXRvLWJvZHlcIik7XG4gIGNvbnN0IHByZWZpeElucHV0ID0gcGFuZWwucXVlcnlTZWxlY3RvcihcIi5pY2xvdWQtZW1haWwtYXV0by1pbnB1dC5wcmVmaXhcIik7XG4gIGNvbnN0IHN0YXJ0SW5wdXQgPSBwYW5lbC5xdWVyeVNlbGVjdG9yKFwiLmljbG91ZC1lbWFpbC1hdXRvLWlucHV0LnN0YXJ0XCIpO1xuICBjb25zdCBlbmRJbnB1dCA9IHBhbmVsLnF1ZXJ5U2VsZWN0b3IoXCIuaWNsb3VkLWVtYWlsLWF1dG8taW5wdXQuZW5kXCIpO1xuICBjb25zdCBvcGVuQnRuID0gcGFuZWwucXVlcnlTZWxlY3RvcihcIi5pY2xvdWQtZW1haWwtYXV0by1vcGVuXCIpO1xuICBjb25zdCBydW5CdG4gPSBwYW5lbC5xdWVyeVNlbGVjdG9yKFwiLmljbG91ZC1lbWFpbC1hdXRvLXJ1blwiKTtcbiAgY29uc3Qgc3RvcEJ0biA9IHBhbmVsLnF1ZXJ5U2VsZWN0b3IoXCIuaWNsb3VkLWVtYWlsLWF1dG8tc3RvcFwiKTtcbiAgY29uc3QgZG93bmxvYWRCdG4gPSBwYW5lbC5xdWVyeVNlbGVjdG9yKFwiLmljbG91ZC1lbWFpbC1hdXRvLWRvd25sb2FkXCIpO1xuICBjb25zdCBwaWNrQnRuID0gcGFuZWwucXVlcnlTZWxlY3RvcihcIi5pY2xvdWQtZW1haWwtYXV0by1waWNrXCIpO1xuICBjb25zdCBjbGVhckJ0biA9IHBhbmVsLnF1ZXJ5U2VsZWN0b3IoXCIuaWNsb3VkLWVtYWlsLWF1dG8tY2xlYXJcIik7XG4gIGNvbnN0IGZpbGVMYWJlbCA9IHBhbmVsLnF1ZXJ5U2VsZWN0b3IoXCIuaWNsb3VkLWVtYWlsLWF1dG8tZmlsZVwiKTtcbiAgY29uc3Qgc3RhdHVzID0gcGFuZWwucXVlcnlTZWxlY3RvcihcIi5pY2xvdWQtZW1haWwtYXV0by1zdGF0dXNcIik7XG4gIGNvbnN0IGxvZyA9IHBhbmVsLnF1ZXJ5U2VsZWN0b3IoXCIuaWNsb3VkLWVtYWlsLWF1dG8tbG9nXCIpO1xuXG4gIGNvbnN0IGxvZ0VudHJpZXMgPSBsb2FkTG9nKCk7XG4gIGxvZ0VudHJpZXMuZm9yRWFjaCgoZW50cnkpID0+IGFwcGVuZExvZ1Jvdyhsb2csIGVudHJ5KSk7XG5cbiAgbGV0IGRyYWdnaW5nID0gZmFsc2U7XG4gIGxldCBzdGFydFggPSAwO1xuICBsZXQgc3RhcnRZID0gMDtcbiAgbGV0IGJhc2VYID0gMDtcbiAgbGV0IGJhc2VZID0gMDtcbiAgbGV0IHJ1bm5pbmcgPSBmYWxzZTtcbiAgbGV0IHN0b3BSZXF1ZXN0ZWQgPSBmYWxzZTtcbiAgbGV0IGZpbGVIYW5kbGUgPSBudWxsO1xuICBsZXQgbGFuZyA9IGdldExhbmcoKTtcblxuICBjb25zdCBzdG9yZWQgPSBsb2NhbFN0b3JhZ2UuZ2V0SXRlbShTVE9SQUdFX0tFWSk7XG4gIGlmIChzdG9yZWQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgcGFyc2VkID0gSlNPTi5wYXJzZShzdG9yZWQpO1xuICAgICAgaWYgKHBhcnNlZCAmJiB0eXBlb2YgcGFyc2VkLnggPT09IFwibnVtYmVyXCIgJiYgdHlwZW9mIHBhcnNlZC55ID09PSBcIm51bWJlclwiKSB7XG4gICAgICAgIHBhbmVsLnN0eWxlLmxlZnQgPSBgJHtwYXJzZWQueH1weGA7XG4gICAgICAgIHBhbmVsLnN0eWxlLnRvcCA9IGAke3BhcnNlZC55fXB4YDtcbiAgICAgIH1cbiAgICAgIGlmIChwYXJzZWQgJiYgcGFyc2VkLmNvbGxhcHNlZCkge1xuICAgICAgICBib2R5LnN0eWxlLmRpc3BsYXkgPSBcIm5vbmVcIjtcbiAgICAgIH1cbiAgICAgIGlmIChwYXJzZWQgJiYgcGFyc2VkLnByZWZpeCkge1xuICAgICAgICBwcmVmaXhJbnB1dC52YWx1ZSA9IHBhcnNlZC5wcmVmaXg7XG4gICAgICB9XG4gICAgICBpZiAocGFyc2VkICYmIHR5cGVvZiBwYXJzZWQuc3RhcnQgPT09IFwibnVtYmVyXCIpIHtcbiAgICAgICAgc3RhcnRJbnB1dC52YWx1ZSA9IHBhcnNlZC5zdGFydDtcbiAgICAgIH1cbiAgICAgIGlmIChwYXJzZWQgJiYgdHlwZW9mIHBhcnNlZC5lbmQgPT09IFwibnVtYmVyXCIpIHtcbiAgICAgICAgZW5kSW5wdXQudmFsdWUgPSBwYXJzZWQuZW5kO1xuICAgICAgfVxuICAgICAgaWYgKHBhcnNlZCAmJiBwYXJzZWQubGFuZykge1xuICAgICAgICBsYW5nID0gcGFyc2VkLmxhbmc7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBJZ25vcmUgaW52YWxpZCBzdG9yYWdlLlxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IHBlcnNpc3RTdGF0ZSA9IChleHRyYSA9IHt9KSA9PiB7XG4gICAgY29uc3QgcmVjdCA9IHBhbmVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHBheWxvYWQgPSB7XG4gICAgICB4OiByZWN0LmxlZnQsXG4gICAgICB5OiByZWN0LnRvcCxcbiAgICAgIGNvbGxhcHNlZDogYm9keS5zdHlsZS5kaXNwbGF5ID09PSBcIm5vbmVcIixcbiAgICAgIHByZWZpeDogcHJlZml4SW5wdXQudmFsdWUsXG4gICAgICBzdGFydDogTnVtYmVyKHN0YXJ0SW5wdXQudmFsdWUpLFxuICAgICAgZW5kOiBOdW1iZXIoZW5kSW5wdXQudmFsdWUpLFxuICAgICAgbGFuZyxcbiAgICAgIC4uLmV4dHJhXG4gICAgfTtcbiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShTVE9SQUdFX0tFWSwgSlNPTi5zdHJpbmdpZnkocGF5bG9hZCkpO1xuICB9O1xuXG4gIGxldCBsYXN0U3RhdHVzID0geyBrZXk6IFwic3RhdHVzSWRsZVwiLCB2YXJzOiB7fSB9O1xuICBjb25zdCBzZXRTdGF0dXMgPSAoa2V5T3JUZXh0LCB2YXJzID0ge30pID0+IHtcbiAgICBpZiAoSTE4TltsYW5nXSAmJiBJMThOW2xhbmddW2tleU9yVGV4dF0pIHtcbiAgICAgIGxhc3RTdGF0dXMgPSB7IGtleToga2V5T3JUZXh0LCB2YXJzIH07XG4gICAgICBzdGF0dXMudGV4dENvbnRlbnQgPSB0KGxhbmcsIGtleU9yVGV4dCwgdmFycyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGxhc3RTdGF0dXMgPSB7IGtleTogbnVsbCwgdmFyczoge30sIHJhdzoga2V5T3JUZXh0IH07XG4gICAgICBzdGF0dXMudGV4dENvbnRlbnQgPSBrZXlPclRleHQ7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFwcGx5STE4biA9ICgpID0+IHtcbiAgICBwYW5lbC5xdWVyeVNlbGVjdG9yKFwiLmljbG91ZC1lbWFpbC1hdXRvLXRpdGxlXCIpLnRleHRDb250ZW50ID0gdChsYW5nLCBcInRpdGxlXCIpO1xuICAgIHBhbmVsLnF1ZXJ5U2VsZWN0b3JBbGwoXCJbZGF0YS1pMThuXVwiKS5mb3JFYWNoKChlbCkgPT4ge1xuICAgICAgY29uc3Qga2V5ID0gZWwuZ2V0QXR0cmlidXRlKFwiZGF0YS1pMThuXCIpO1xuICAgICAgZWwudGV4dENvbnRlbnQgPSB0KGxhbmcsIGtleSk7XG4gICAgfSk7XG4gICAgZmlsZUxhYmVsLnRleHRDb250ZW50ID0gdChsYW5nLCBmaWxlSGFuZGxlID8gXCJmaWxlU2VsZWN0ZWRcIiA6IFwiZmlsZU5vbmVcIik7XG4gICAgaWYgKGxhc3RTdGF0dXMua2V5KSB7XG4gICAgICBzdGF0dXMudGV4dENvbnRlbnQgPSB0KGxhbmcsIGxhc3RTdGF0dXMua2V5LCBsYXN0U3RhdHVzLnZhcnMpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCB1cGRhdGVMYW5nQnV0dG9ucyA9ICgpID0+IHtcbiAgICBwYW5lbC5xdWVyeVNlbGVjdG9yQWxsKFwiLmljbG91ZC1lbWFpbC1hdXRvLWxhbmcgYnV0dG9uXCIpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoXCJhY3RpdmVcIiwgYnRuLmdldEF0dHJpYnV0ZShcImRhdGEtbGFuZ1wiKSA9PT0gbGFuZyk7XG4gICAgfSk7XG4gIH07XG5cbiAgYXBwbHlJMThuKCk7XG4gIHVwZGF0ZUxhbmdCdXR0b25zKCk7XG5cbiAgY29uc3Qgb25Qb2ludGVyTW92ZSA9IChldmVudCkgPT4ge1xuICAgIGlmICghZHJhZ2dpbmcpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgZHggPSBldmVudC5jbGllbnRYIC0gc3RhcnRYO1xuICAgIGNvbnN0IGR5ID0gZXZlbnQuY2xpZW50WSAtIHN0YXJ0WTtcbiAgICBwYW5lbC5zdHlsZS5sZWZ0ID0gYCR7YmFzZVggKyBkeH1weGA7XG4gICAgcGFuZWwuc3R5bGUudG9wID0gYCR7YmFzZVkgKyBkeX1weGA7XG4gIH07XG5cbiAgY29uc3Qgb25Qb2ludGVyVXAgPSAoKSA9PiB7XG4gICAgaWYgKCFkcmFnZ2luZykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBkcmFnZ2luZyA9IGZhbHNlO1xuICAgIGRvY3VtZW50LnJlbW92ZUV2ZW50TGlzdGVuZXIoXCJwb2ludGVybW92ZVwiLCBvblBvaW50ZXJNb3ZlKTtcbiAgICBkb2N1bWVudC5yZW1vdmVFdmVudExpc3RlbmVyKFwicG9pbnRlcnVwXCIsIG9uUG9pbnRlclVwKTtcbiAgICBwZXJzaXN0U3RhdGUoKTtcbiAgfTtcblxuICBoZWFkZXIuYWRkRXZlbnRMaXN0ZW5lcihcInBvaW50ZXJkb3duXCIsIChldmVudCkgPT4ge1xuICAgIGlmIChldmVudC5idXR0b24gIT09IDApIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZHJhZ2dpbmcgPSB0cnVlO1xuICAgIHN0YXJ0WCA9IGV2ZW50LmNsaWVudFg7XG4gICAgc3RhcnRZID0gZXZlbnQuY2xpZW50WTtcbiAgICBjb25zdCByZWN0ID0gcGFuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgYmFzZVggPSByZWN0LmxlZnQ7XG4gICAgYmFzZVkgPSByZWN0LnRvcDtcbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKFwicG9pbnRlcm1vdmVcIiwgb25Qb2ludGVyTW92ZSk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcihcInBvaW50ZXJ1cFwiLCBvblBvaW50ZXJVcCk7XG4gIH0pO1xuXG4gIHRvZ2dsZS5hZGRFdmVudExpc3RlbmVyKFwiY2xpY2tcIiwgKCkgPT4ge1xuICAgIGNvbnN0IGNvbGxhcHNlZCA9IGJvZHkuc3R5bGUuZGlzcGxheSA9PT0gXCJub25lXCI7XG4gICAgYm9keS5zdHlsZS5kaXNwbGF5ID0gY29sbGFwc2VkID8gXCJibG9ja1wiIDogXCJub25lXCI7XG4gICAgcGVyc2lzdFN0YXRlKHsgY29sbGFwc2VkOiAhY29sbGFwc2VkIH0pO1xuICB9KTtcblxuICBwcmVmaXhJbnB1dC5hZGRFdmVudExpc3RlbmVyKFwiaW5wdXRcIiwgKCkgPT4gcGVyc2lzdFN0YXRlKCkpO1xuICBzdGFydElucHV0LmFkZEV2ZW50TGlzdGVuZXIoXCJpbnB1dFwiLCAoKSA9PiBwZXJzaXN0U3RhdGUoKSk7XG4gIGVuZElucHV0LmFkZEV2ZW50TGlzdGVuZXIoXCJpbnB1dFwiLCAoKSA9PiBwZXJzaXN0U3RhdGUoKSk7XG5cbiAgb3BlbkJ0bi5hZGRFdmVudExpc3RlbmVyKFwiY2xpY2tcIiwgYXN5bmMgKCkgPT4ge1xuICAgIHNldFN0YXR1cyhcInN0YXR1c09wZW5pbmdcIik7XG4gICAgaWYgKCFjbGlja0hpZGVNeUVtYWlsVGlsZSgpKSB7XG4gICAgICBzZXRTdGF0dXMoXCJzdGF0dXNUaWxlTWlzc2luZ1wiKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IHdhaXRGb3IoKCkgPT4gZ2V0SG1lRG9jKCkpO1xuICAgICAgc2V0U3RhdHVzKFwic3RhdHVzRGlhbG9nXCIpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgc2V0U3RhdHVzKFwic3RhdHVzRGlhbG9nRmFpbFwiKTtcbiAgICB9XG4gIH0pO1xuXG4gIHBpY2tCdG4uYWRkRXZlbnRMaXN0ZW5lcihcImNsaWNrXCIsIGFzeW5jICgpID0+IHtcbiAgICBpZiAoIXdpbmRvdy5zaG93U2F2ZUZpbGVQaWNrZXIpIHtcbiAgICAgIHNldFN0YXR1cyhcInN0YXR1c0ZpbGVVbnN1cHBvcnRlZFwiKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdHJ5IHtcbiAgICAgIGZpbGVIYW5kbGUgPSBhd2FpdCB3aW5kb3cuc2hvd1NhdmVGaWxlUGlja2VyKHtcbiAgICAgICAgc3VnZ2VzdGVkTmFtZTogXCJpY2xvdWQtZW1haWwtYXV0by50eHRcIixcbiAgICAgICAgdHlwZXM6IFt7IGRlc2NyaXB0aW9uOiBcIlRleHRcIiwgYWNjZXB0OiB7IFwidGV4dC9wbGFpblwiOiBbXCIudHh0XCJdIH0gfV1cbiAgICAgIH0pO1xuICAgICAgZmlsZUxhYmVsLnRleHRDb250ZW50ID0gdChsYW5nLCBcImZpbGVTZWxlY3RlZFwiKTtcbiAgICAgIHNldFN0YXR1cyhcInN0YXR1c0ZpbGVSZWFkeVwiKTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgIHNldFN0YXR1cyhlcnIgJiYgZXJyLm1lc3NhZ2UgPyBlcnIubWVzc2FnZSA6IFwiRmlsZSBwaWNrZXIgY2FuY2VsZWRcIik7XG4gICAgfVxuICB9KTtcblxuICBkb3dubG9hZEJ0bi5hZGRFdmVudExpc3RlbmVyKFwiY2xpY2tcIiwgKCkgPT4ge1xuICAgIGNvbnN0IHRleHQgPSBsb2FkTG9nKCkubWFwKChlKSA9PiBgJHtlLmxhYmVsfVxcdCR7ZS5lbWFpbH1cXHQke2UuY3JlYXRlZEF0fWApLmpvaW4oXCJcXG5cIik7XG4gICAgaWYgKCF0ZXh0KSB7XG4gICAgICBzZXRTdGF0dXMoXCJzdGF0dXNMb2dFbXB0eVwiKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgZG93bmxvYWRCbG9iKHRleHQpO1xuICAgIHNldFN0YXR1cyhcInN0YXR1c0xvZ0Rvd25sb2FkZWRcIik7XG4gIH0pO1xuXG4gIGNsZWFyQnRuLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB7XG4gICAgc3RvcFJlcXVlc3RlZCA9IHRydWU7XG4gICAgcnVubmluZyA9IGZhbHNlO1xuICAgIHJ1bkJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgIHN0b3BCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIGNsZWFyTG9nKCk7XG4gICAgbG9nLmlubmVySFRNTCA9IFwiXCI7XG4gICAgc2V0U3RhdHVzKFwic3RhdHVzVGFza3NDbGVhcmVkXCIpO1xuICB9KTtcblxuICBjb25zdCBhcHBlbmRFbnRyeSA9IGFzeW5jIChlbnRyeSkgPT4ge1xuICAgIGNvbnN0IGVudHJpZXMgPSBsb2FkTG9nKCk7XG4gICAgZW50cmllcy5wdXNoKGVudHJ5KTtcbiAgICBzYXZlTG9nKGVudHJpZXMpO1xuICAgIGFwcGVuZExvZ1Jvdyhsb2csIGVudHJ5KTtcbiAgICBpZiAoZmlsZUhhbmRsZSkge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgd3JpdGVUb0hhbmRsZShmaWxlSGFuZGxlLCBgJHtlbnRyeS5sYWJlbH1cXHQke2VudHJ5LmVtYWlsfVxcdCR7ZW50cnkuY3JlYXRlZEF0fVxcbmApO1xuICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHNldFN0YXR1cyhcInN0YXR1c1dyaXRlRmFpbFwiLCB7IG1lc3NhZ2U6IGVyciAmJiBlcnIubWVzc2FnZSA/IGVyci5tZXNzYWdlIDogZXJyIH0pO1xuICAgICAgfVxuICAgIH1cbiAgfTtcblxuICBjb25zdCBydW5CYXRjaCA9IGFzeW5jICgpID0+IHtcbiAgICBpZiAocnVubmluZykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBwcmVmaXggPSBwcmVmaXhJbnB1dC52YWx1ZTtcbiAgICBjb25zdCBzdGFydCA9IE51bWJlcihzdGFydElucHV0LnZhbHVlKTtcbiAgICBjb25zdCBlbmQgPSBOdW1iZXIoZW5kSW5wdXQudmFsdWUpO1xuICAgIGlmICghcHJlZml4KSB7XG4gICAgICBzZXRTdGF0dXMoXCJzdGF0dXNQcmVmaXhSZXF1aXJlZFwiKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKCFOdW1iZXIuaXNGaW5pdGUoc3RhcnQpIHx8ICFOdW1iZXIuaXNGaW5pdGUoZW5kKSB8fCBzdGFydCA8PSAwIHx8IGVuZCA8IHN0YXJ0KSB7XG4gICAgICBzZXRTdGF0dXMoXCJzdGF0dXNSYW5nZUludmFsaWRcIik7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgcnVubmluZyA9IHRydWU7XG4gICAgc3RvcFJlcXVlc3RlZCA9IGZhbHNlO1xuICAgIHJ1bkJ0bi5kaXNhYmxlZCA9IHRydWU7XG4gICAgc3RvcEJ0bi5kaXNhYmxlZCA9IGZhbHNlO1xuICAgIHNldFN0YXR1cyhcInN0YXR1c1J1bm5pbmdcIiwgeyBjb3VudDogZW5kIC0gc3RhcnQgKyAxIH0pO1xuXG4gICAgZm9yIChsZXQgaSA9IHN0YXJ0OyBpIDw9IGVuZDsgaSsrKSB7XG4gICAgICBpZiAoc3RvcFJlcXVlc3RlZCkge1xuICAgICAgICBzZXRTdGF0dXMoXCJzdGF0dXNTdG9wcGVkXCIpO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICAgIGNvbnN0IGxhYmVsID0gYCR7cHJlZml4fSR7aX1gO1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgZW1haWwgPSBhd2FpdCBjcmVhdGVFbWFpbE9uY2UobGFiZWwsIHNldFN0YXR1cyk7XG4gICAgICAgIGNvbnN0IGVudHJ5ID0geyBsYWJlbCwgZW1haWwsIGNyZWF0ZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpIH07XG4gICAgICAgIGF3YWl0IGFwcGVuZEVudHJ5KGVudHJ5KTtcbiAgICAgICAgc2V0U3RhdHVzKFwic3RhdHVzQ3JlYXRlXCIsIHsgbGFiZWwsIGVtYWlsIH0pO1xuICAgICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICAgIHNldFN0YXR1cyhlcnIgJiYgZXJyLm1lc3NhZ2UgPyBlcnIubWVzc2FnZSA6IFwiRmFpbGVkIHRvIGNyZWF0ZSBlbWFpbFwiKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgfVxuXG4gICAgcnVubmluZyA9IGZhbHNlO1xuICAgIHN0b3BSZXF1ZXN0ZWQgPSBmYWxzZTtcbiAgICBydW5CdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICBzdG9wQnRuLmRpc2FibGVkID0gdHJ1ZTtcbiAgfTtcblxuICBydW5CdG4uYWRkRXZlbnRMaXN0ZW5lcihcImNsaWNrXCIsIHJ1bkJhdGNoKTtcblxuICBzdG9wQnRuLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB7XG4gICAgaWYgKCFydW5uaW5nKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0b3BSZXF1ZXN0ZWQgPSB0cnVlO1xuICAgIHN0b3BCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHNldFN0YXR1cyhcInN0YXR1c1N0b3BwaW5nXCIpO1xuICB9KTtcblxuICBwYW5lbC5xdWVyeVNlbGVjdG9yQWxsKFwiLmljbG91ZC1lbWFpbC1hdXRvLWxhbmcgYnV0dG9uXCIpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKFwiY2xpY2tcIiwgKCkgPT4ge1xuICAgICAgY29uc3QgbmV4dCA9IGJ0bi5nZXRBdHRyaWJ1dGUoXCJkYXRhLWxhbmdcIik7XG4gICAgICBpZiAoIW5leHQgfHwgbmV4dCA9PT0gbGFuZykge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBsYW5nID0gbmV4dDtcbiAgICAgIHNldExhbmcobGFuZyk7XG4gICAgICBhcHBseUkxOG4oKTtcbiAgICAgIHVwZGF0ZUxhbmdCdXR0b25zKCk7XG4gICAgICBwZXJzaXN0U3RhdGUoKTtcbiAgICB9KTtcbiAgfSk7XG59O1xuIiwgImltcG9ydCB7IGNyZWF0ZVBhbmVsIH0gZnJvbSBcIi4vdWkuanNcIjtcblxuKCgpID0+IHtcbiAgaWYgKHdpbmRvdy5fX2ljbG91ZEVtYWlsQXV0b0xvYWRlZCkge1xuICAgIHJldHVybjtcbiAgfVxuICB3aW5kb3cuX19pY2xvdWRFbWFpbEF1dG9Mb2FkZWQgPSB0cnVlO1xuXG4gIGlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSBcImxvYWRpbmdcIikge1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoXCJET01Db250ZW50TG9hZGVkXCIsIGNyZWF0ZVBhbmVsKTtcbiAgfSBlbHNlIHtcbiAgICBjcmVhdGVQYW5lbCgpO1xuICB9XG59KSgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBLElBQ0UsT0FBUztBQUFBLElBQ1QsUUFBVTtBQUFBLElBQ1YsT0FBUztBQUFBLElBQ1QsSUFBTTtBQUFBLElBQ04sTUFBUTtBQUFBLElBQ1IsS0FBTztBQUFBLElBQ1AsTUFBUTtBQUFBLElBQ1IsVUFBWTtBQUFBLElBQ1osTUFBUTtBQUFBLElBQ1IsT0FBUztBQUFBLElBQ1QsVUFBWTtBQUFBLElBQ1osY0FBZ0I7QUFBQSxJQUNoQixZQUFjO0FBQUEsSUFDZCxlQUFpQjtBQUFBLElBQ2pCLGNBQWdCO0FBQUEsSUFDaEIsa0JBQW9CO0FBQUEsSUFDcEIsbUJBQXFCO0FBQUEsSUFDckIsdUJBQXlCO0FBQUEsSUFDekIsaUJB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
