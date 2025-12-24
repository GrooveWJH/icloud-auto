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
  var closeDialog = (doc) => {
    const closeButton = doc.querySelector("button[aria-label='Close']") || findElementByText(doc, "button", (text) => text.trim() === "Close");
    if (!closeButton) {
      return false;
    }
    closeButton.click();
    return true;
  };
  var createEmailOnce = async (label, setStatus) => {
    setStatus("statusOpening");
    if (!clickHideMyEmailTile()) {
      throw new Error("statusTileMissing");
    }
    const doc = await waitFor(() => getHmeDoc());
    setStatus("statusOpening");
    await waitFor(() => clickAddButton(doc));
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
    closeDialog(doc);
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
