import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import * as path from "node:path";
import type { Plugin } from "vite";

/*
 * Serves a release to the dev and preview servers under the same paths the
 * production server uses (infra/ansible copies it there):
 *
 *   /firmware/latest.json        { schema, version, manifest: "<tag>/manifest.json" }
 *   /firmware/<tag>/<file>       manifest.json and the firmware images
 *   /files/<tag>/<file>          APK, macOS zip, firmware source, license
 *
 * Normal modes serve the release `make release` staged last (tag in
 * release/out/LATEST, files in release/out/<tag>/firmware and /assets).
 * The e2e mode serves e2e/fixtures/release/{firmware,files} instead.
 * Only in Vite's own servers: production builds never contain these files.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".json": "application/json",
  ".bin": "application/octet-stream",
  ".apk": "application/vnd.android.package-archive",
  ".zip": "application/zip",
  ".gz": "application/gzip",
  ".txt": "text/plain; charset=utf-8",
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
  mode: string,
): ReleaseResponse | null => {
  const match = /^\/(firmware|files)\/([^?#]+)/.exec(url);
  if (!match) return null;
  const [, area, rest] = match;
  if (mode === "e2e") {
    const file = inside(path.join(root, "e2e/fixtures/release", area), rest);
    return file ? { kind: "file", file } : null;
  }
  const latest = path.join(root, "release/out/LATEST");
  if (!existsSync(latest)) return null;
  const tag = readFileSync(latest, "utf8").trim();
  if (area === "firmware" && rest === "latest.json") {
    const body = JSON.stringify({
      schema: 1,
      version: tag,
      manifest: `${tag}/manifest.json`,
    });
    return { kind: "json", body };
  }
  const prefix = `${tag}/`;
  if (!rest.startsWith(prefix)) return null;
  const folder = area === "firmware" ? "firmware" : "assets";
  const file = inside(
    path.join(root, "release/out", tag, folder),
    rest.slice(prefix.length),
  );
  return file ? { kind: "file", file } : null;
};

export const releasesPlugin = (root: string): Plugin => {
  let mode = "development";
  const middleware = (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    if (!req.url || !/^\/(firmware|files)\//.test(req.url)) return next();
    const found = resolveRelease(root, req.url, mode);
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
    configResolved(config) {
      mode = config.mode;
    },
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
};
