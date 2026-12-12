import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import * as path from "node:path";
import type { Plugin } from "vite";

/*
 * Serves a release to the dev and preview servers, the way the `firmware`
 * branch serves it through raw.githubusercontent.com in production:
 *
 *   /releases/local/latest.json      index of the release `make release`
 *                                    staged last (tag in release/out/LATEST)
 *   /releases/local/<tag>/<file>     release/out/<tag>/firmware/<file>
 *   /releases/fixture/<path>         e2e/fixtures/release/<path> (Playwright)
 *
 * Only in Vite's own servers: production builds never contain these files.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".json": "application/json",
  ".bin": "application/octet-stream",
};

export type ReleaseResponse =
  | { kind: "file"; file: string }
  | { kind: "json"; body: string };

const inside = (dir: string, rest: string): string | null => {
  const file = path.resolve(dir, decodeURIComponent(rest));
  if (!file.startsWith(dir + path.sep)) return null; // ../ in the URL
  return existsSync(file) && statSync(file).isFile() ? file : null;
};

export const resolveRelease = (
  root: string,
  url: string,
): ReleaseResponse | null => {
  const match = /^\/releases\/(local|fixture)\/([^?#]+)/.exec(url);
  if (!match) return null;
  const [, source, rest] = match;
  if (source === "fixture") {
    const file = inside(path.join(root, "e2e/fixtures/release"), rest);
    return file ? { kind: "file", file } : null;
  }
  const latest = path.join(root, "release/out/LATEST");
  if (!existsSync(latest)) return null;
  const tag = readFileSync(latest, "utf8").trim();
  if (rest === "latest.json") {
    const body = JSON.stringify({
      schema: 1,
      version: tag,
      manifest: `${tag}/manifest.json`,
    });
    return { kind: "json", body };
  }
  const prefix = `${tag}/`;
  if (!rest.startsWith(prefix)) return null;
  const file = inside(
    path.join(root, "release/out", tag, "firmware"),
    rest.slice(prefix.length),
  );
  return file ? { kind: "file", file } : null;
};

export const releasesPlugin = (root: string): Plugin => {
  const middleware = (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    if (!req.url?.startsWith("/releases/")) return next();
    const found = resolveRelease(root, req.url);
    res.setHeader("Cache-Control", "no-cache");
    if (!found) {
      res.statusCode = 404;
      res.end("Not found");
    } else if (found.kind === "json") {
      res.setHeader("Content-Type", "application/json");
      res.end(found.body);
    } else {
      res.setHeader(
        "Content-Type",
        CONTENT_TYPES[path.extname(found.file)] ?? "application/octet-stream",
      );
      res.setHeader("Content-Length", String(statSync(found.file).size));
      createReadStream(found.file).pipe(res);
    }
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
