import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { en } from "./locales/en.ts";
import { ru } from "./locales/ru.ts";
import type { Language } from "./language.ts";

export {
  DEFAULT_LANGUAGE,
  detectLanguage,
  LANGUAGES,
  readSavedLanguage,
  saveLanguage,
  type Language,
} from "./language.ts";

export const resources = {
  en: { translation: en },
  ru: { translation: ru },
} as const;

/** Starts i18next with every string bundled (two small languages). */
export const initI18n = (language: Language) =>
  i18n.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    returnNull: false,
  });

export { i18n };
