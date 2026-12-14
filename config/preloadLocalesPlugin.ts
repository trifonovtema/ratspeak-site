import type { Plugin } from "vite";

/*
 * The app loads its strings (src/shared/config/i18n/locales/<lang>.ts) as
 * chunks of their own, after the main chunk has run. A modulepreload link
 * for each of them in index.html lets the browser fetch the dictionaries
 * together with the main chunk instead of one round trip later; the one not
 * shown is only fetched, never run, until the language switch needs it.
 * The links use the bundle's real (hashed) file names.
 */
const LOCALE = /\/src\/shared\/config\/i18n\/locales\/(\w+)\.ts$/;

export interface ChunkInfo {
  type: string;
  fileName: string;
  facadeModuleId?: string | null;
}

/** The dictionary chunks' file names, in language order. */
export const localeChunks = (bundle: Record<string, ChunkInfo>): string[] =>
  Object.values(bundle)
    .flatMap((chunk) => {
      const match =
        chunk.type === "chunk" && chunk.facadeModuleId
          ? LOCALE.exec(chunk.facadeModuleId.replaceAll("\\", "/"))
          : null;
      return match ? [[match[1], chunk.fileName] as const] : [];
    })
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, fileName]) => fileName);

export const preloadLocalesPlugin = (): Plugin => {
  let base = "/";
  return {
    name: "ratspeak-preload-locales",
    apply: "build",
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: "post",
      handler(_html, context) {
        const files = context.bundle ? localeChunks(context.bundle) : [];
        if (files.length === 0)
          throw new Error("preloadLocalesPlugin: no dictionary chunks found");
        return files.map((file) => ({
          tag: "link",
          attrs: { rel: "modulepreload", crossorigin: true, href: base + file },
          injectTo: "head",
        }));
      },
    },
  };
};
