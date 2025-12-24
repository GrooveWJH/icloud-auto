import { I18N, getLang, setLang, t } from "./i18n.js";
import { waitFor } from "./utils.js";
import { clickHideMyEmailTile, createEmailOnce, getHmeDoc } from "./automation.js";
import { loadLog, saveLog, clearLog, appendLogRow, writeToHandle, downloadBlob } from "./storage.js";
import { PANEL_CSS } from "./styles.js";

const STORAGE_KEY = "icloud-email-auto-panel";

const injectStyles = () => {
  const style = document.createElement("style");
  style.textContent = PANEL_CSS;
  document.head.appendChild(style);
};

export const createPanel = () => {
  injectStyles();

  const panel = document.createElement("div");
  panel.id = "icloud-email-auto-panel";
  panel.innerHTML = `
    <div class="icloud-email-auto-header">
      <div class="icloud-email-auto-title"></div>
      <div class="icloud-email-auto-actions">
        <div class="icloud-email-auto-lang">
          <button type="button" data-lang="en">EN</button>
          <button type="button" data-lang="zh">中文</button>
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
      // Ignore invalid storage.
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
    const text = loadLog().map((e) => `${e.label}\t${e.email}\t${e.createdAt}`).join("\n");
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
        await writeToHandle(fileHandle, `${entry.label}\t${entry.email}\t${entry.createdAt}\n`);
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
        const entry = { label, email, createdAt: new Date().toISOString() };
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
