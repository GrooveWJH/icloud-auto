const LOG_KEY = "icloud-email-auto-log";

export const loadLog = () => {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveLog = (entries) => {
  localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(-300)));
};

export const clearLog = () => {
  localStorage.removeItem(LOG_KEY);
};

export const appendLogRow = (container, entry) => {
  const row = document.createElement("div");
  row.className = "icloud-email-auto-log-row";
  row.textContent = `${entry.label} -> ${entry.email}`;
  container.prepend(row);
};

export const writeToHandle = async (handle, content) => {
  const file = await handle.getFile();
  const existing = await file.text();
  const writable = await handle.createWritable();
  await writable.write(existing + content);
  await writable.close();
};

export const downloadBlob = (text, filename = "icloud-email-auto.txt") => {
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
