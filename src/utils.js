export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const waitFor = async (fn, { timeout = 30000, interval = 300 } = {}) => {
  const start = Date.now();
  // eslint-disable-next-line no-constant-condition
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

export const findTextNode = (root, matcher) => {
  const doc = root.nodeType === Node.DOCUMENT_NODE ? root : root.ownerDocument || document;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (matcher(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
  });
  return walker.nextNode();
};

export const findElementByText = (root, selector, matcher) => {
  const elements = Array.from(root.querySelectorAll(selector));
  return elements.find((el) => matcher(el.textContent || ""));
};
