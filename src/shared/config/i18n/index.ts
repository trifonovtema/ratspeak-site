export {
  DEFAULT_LANGUAGE,
  detectLanguage,
  LANGUAGES,
  readSavedLanguage,
  saveLanguage,
  type Language,
} from "./language.ts";
export { changeLanguage, initI18n, useTranslation } from "./store.ts";
export type {
  TFunction,
  TranslationKey,
  TranslationValues,
} from "./translate.ts";
