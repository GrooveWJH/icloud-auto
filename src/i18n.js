import en from "./locales/en.json";
import zh from "./locales/zh.json";

const LANG_KEY = "icloud-email-auto-lang";

export const I18N = { en, zh };

export const getDefaultLang = () => (navigator.language || "").startsWith("zh") ? "zh" : "en";
export const getLang = () => localStorage.getItem(LANG_KEY) || getDefaultLang();
export const setLang = (lang) => localStorage.setItem(LANG_KEY, lang);

export const t = (lang, key, vars = {}) => {
  const template = I18N[lang]?.[key] || I18N.en[key] || key;
  return template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
};
