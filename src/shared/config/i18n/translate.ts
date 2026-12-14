import type { en } from "./locales/en.ts";

/** The English strings' shape with every text widened: what each language provides. */
type Strings<T> = {
  [K in keyof T]: T[K] extends string ? string : Strings<T[K]>;
};
export type Dictionary = Strings<typeof en>;

/** Dotted paths to every string: "app.nav.home", "flash.errors.portBusy", ... */
type Leaves<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Leaves<T[K]>}`;
}[keyof T & string];
export type TranslationKey = Leaves<Dictionary>;

export type TranslationValues = Readonly<
  Record<string, string | number | null | undefined>
>;
export type TFunction = (
  key: TranslationKey,
  values?: TranslationValues,
) => string;

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

const lookup = (dictionary: Dictionary, key: string): string | undefined => {
  let node: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
};

/**
 * The string at `key` with its {{placeholders}} filled in, as i18next did:
 * a value given as null or undefined leaves nothing, a placeholder with no
 * value at all stays as it is, and an unknown key comes back as the key.
 * Nothing is escaped: React escapes on render.
 */
export const translate = (
  dictionary: Dictionary,
  key: string,
  values?: TranslationValues,
): string => {
  const text = lookup(dictionary, key);
  if (text === undefined) return key;
  if (!values) return text;
  return text.replace(PLACEHOLDER, (placeholder, name: string) => {
    if (!Object.hasOwn(values, name)) return placeholder;
    const value = values[name];
    return value === null || value === undefined ? "" : String(value);
  });
};

export const createT =
  (dictionary: Dictionary): TFunction =>
  (key, values) =>
    translate(dictionary, key, values);
