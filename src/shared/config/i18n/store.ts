import { useSyncExternalStore } from "react";

import type { Language } from "./language.ts";
import { createT, type Dictionary, type TFunction } from "./translate.ts";

/*
 * Each language is a chunk of its own: a visitor downloads only the one
 * the page is shown in, and the other only on a switch.
 */
const loaders: Record<Language, () => Promise<Dictionary>> = {
  en: () => import("./locales/en.ts").then((module) => module.en),
  ru: () => import("./locales/ru.ts").then((module) => module.ru),
};

export interface I18nState {
  language: Language;
  t: TFunction;
}

let state: I18nState | null = null;
let latest = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getState = (): I18nState => {
  if (!state) throw new Error("i18n is not started: await initI18n() first");
  return state;
};

/**
 * Shows the site in `language` once its strings are loaded; a newer call
 * wins over one still loading. Keeps <html lang> in step, for screen
 * readers and hyphenation.
 */
const show = async (language: Language): Promise<void> => {
  const request = ++latest;
  const dictionary = await loaders[language]();
  if (request !== latest) return;
  // A new t for every language: memoised components see the change.
  state = { language, t: createT(dictionary) };
  if (typeof document !== "undefined") document.documentElement.lang = language;
  for (const listener of listeners) listener();
};

/** Loads the first language; the app renders after it. */
export const initI18n = (language: Language) => show(language);

/**
 * The language switch. If the other language cannot be loaded (offline),
 * the page stays as it is and the next click tries again.
 */
export const changeLanguage = (language: Language): Promise<void> =>
  show(language).catch(() => undefined);

/** The current language and its t(); rerenders on a switch. */
export const useTranslation = (): I18nState =>
  useSyncExternalStore(subscribe, getState, getState);
