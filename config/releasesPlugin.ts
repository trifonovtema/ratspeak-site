import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import * as path from "node:path";
import type { Plugin } from "vite";

/*
 * Serves release files to the dev and preview servers, the way nginx serves
 * the mirrored GitHub release in production (README, "Deploy"):
 *
 *   /releases/local/<file>    the release `make release` staged last,
 *                             release/out/<tag>/ with <tag> from release/out/LATEST
 *   /releases/fixture/<file>  e2e/fixtures/release/ (Playwright; fake firmware)
 *
 * Only in Vite's own servers: production images never contain these files.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".json": "application/json",
  ".bin": "application/octet-stream",
  ".apk": "application/vnd.android.package-archive",
  ".zip": "application/zip",
};

export const resolveReleaseFile = (
  root: string,
  url: string,
): string | null => {
  const match = /^\/releases\/(local|fixture)\/([^?#]+)/.exec(url);
  if (!match) return null;
  const [, source, rest] = match;
  let dir: string;
  if (source === "fixture") {
    dir = path.join(root, "e2e/fixtures/release");
  } else {
    const latest = path.join(root, "release/out/LATEST");
    if (!existsSync(latest)) return null;
    dir = path.join(root, "release/out", readFileSync(latest, "utf8").trim());
  }
  const file = path.resolve(dir, decodeURIComponent(rest));
  // No way out of the release folder (../ in the URL).
  if (!file.startsWith(dir + path.sep)) return null;
  return existsSync(file) && statSync(file).isFile() ? file : null;
};

export const releasesPlugin = (root: string): Plugin => {
  const middleware = (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    if (!req.url?.startsWith("/releases/")) return next();
    const file = resolveReleaseFile(root, req.url);
    if (!file) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }
    res.setHeader(
      "Content-Type",
      CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
    );
    res.setHeader("Content-Length", String(statSync(file).size));
    res.setHeader("Cache-Control", "no-cache");
    createReadStream(file).pipe(res);
  };
  return {
    name: "ratspeak-releases",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
};
