import { sleep, waitFor, findTextNode, findElementByText } from "./utils.js";

export const getHmeFrame = () => {
  const frames = Array.from(document.querySelectorAll("iframe"));
  return frames.find((frame) => frame.src && frame.src.includes("/applications/hidemyemail/"));
};

export const getHmeDoc = () => {
  const frame = getHmeFrame();
  if (!frame || !frame.contentDocument) {
    return null;
  }
  return frame.contentDocument;
};

export const clickHideMyEmailTile = () => {
  const main = document.querySelector("main") || document;
  const labels = ["Hide My Email", "隐藏邮件地址"];

  const byButton = Array.from(main.querySelectorAll("button, [role='button'], a")).find((el) => {
    const text = (el.textContent || "").trim();
    const aria = (el.getAttribute("aria-label") || "").trim();
    return labels.some((label) => text.includes(label) || aria.includes(label));
  });
  if (byButton) {
    byButton.click();
    return true;
  }

  const heading = Array.from(main.querySelectorAll("h2, h3, h4")).find((el) =>
    labels.includes((el.textContent || "").trim())
  );
  if (!heading) {
    return false;
  }

  const tile = heading.closest("section, article, div");
  if (tile) {
    const action = Array.from(tile.querySelectorAll("button, [role='button']"))
      .find((el) => {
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

export const clickAddButton = (doc) => {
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

export const waitForGeneratedEmail = (doc) => {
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

export const findLabelInput = (doc) => {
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

export const setInputValue = async (input, value) => {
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

export const findCreateButton = (doc) => {
  return findElementByText(doc, "button", (text) => text.trim() === "Create email address");
};

export const waitForDetailsEmail = (doc) => {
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

export const clickBackButton = (doc) => {
  const dialog = doc.querySelector("[role='dialog']") || doc;
  const backButton = findElementByText(dialog, "button", (text) => text.trim() === "Back");
  if (!backButton) {
    return false;
  }
  backButton.click();
  return true;
};

export const createEmailOnce = async (label, setStatus) => {
  setStatus("statusOpening");
  await waitFor(() => clickHideMyEmailTile(), { timeout: 20000, interval: 500 });

  const doc = await waitFor(() => getHmeDoc(), { timeout: 20000, interval: 500 });

  setStatus("statusOpening");
  await waitFor(() => clickAddButton(doc), { timeout: 20000, interval: 500 });

  setStatus("statusOpening");
  await waitForGeneratedEmail(doc);

  const labelInput = findLabelInput(doc);
  if (!labelInput) {
    throw new Error("Label input not found");
  }
  await setInputValue(labelInput, label);

  const createButton = await waitFor(() => findCreateButton(doc));
  await waitFor(() => !createButton.disabled, { timeout: 10000, interval: 200 });
  createButton.click();

  setStatus("statusOpening");
  const email = await waitForDetailsEmail(doc);

  await waitFor(() => clickBackButton(doc), { timeout: 15000, interval: 500 });
  await waitFor(() => clickAddButton(doc), { timeout: 15000, interval: 500 });
  return email;
};
