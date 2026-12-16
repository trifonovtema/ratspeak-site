/*
 * Reads a Ratspeak setup code (`ratspeak://setup?v=1&d=<base64url JSON>`),
 * the format of Ratspeak's dashboard/static/js/setup_code.js, so the page
 * can list what the code holds. Only what the page shows is read; the app
 * checks the code again, and fully, before anything is applied.
 */
const PREFIX = "ratspeak://setup?";

export type SetupServer = {
  host: string;
  port: number;
  name: string;
  /** Has a private network name or password (shown, never the password). */
  privateNetwork: boolean;
};

export type SetupInbox =
  | { mode: "auto" }
  | { mode: "manual"; node: string; name: string };

export type SetupSettings = {
  servers: SetupServer[];
  inbox: SetupInbox | null;
  keepTrying: boolean | null;
  map: boolean | null;
  /** The decoded JSON, for the "everything in this code" view. */
  raw: Record<string, unknown>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

const optionalBool = (value: unknown): boolean | null =>
  typeof value === "boolean" ? value : null;

const fromBase64Url = (data: string): string => {
  if (!/^[A-Za-z0-9_-]+$/.test(data)) throw new Error("bad base64");
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
};

const server = (raw: unknown): SetupServer => {
  if (!isRecord(raw) || typeof raw.h !== "string" || !raw.h)
    throw new Error("bad server");
  const port = raw.p;
  if (
    typeof port !== "number" ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  )
    throw new Error("bad port");
  return {
    host: raw.h,
    port,
    name: text(raw.n),
    privateNetwork: Boolean(raw.in || raw.ip),
  };
};

const inbox = (raw: unknown): SetupInbox | null => {
  if (raw == null) return null;
  if (isRecord(raw) && raw.m === "auto") return { mode: "auto" };
  if (isRecord(raw) && raw.m === "manual" && /^[0-9a-f]{32}$/.test(text(raw.n)))
    return { mode: "manual", node: text(raw.n), name: text(raw.nn) };
  throw new Error("bad inbox");
};

/** The settings in a setup code; throws if it is not one version 1 reads. */
export const decodeSetupCode = (code: string): SetupSettings => {
  if (!code.startsWith(PREFIX)) throw new Error("not a setup code");
  const params = new URLSearchParams(code.slice(PREFIX.length));
  if (params.get("v") !== "1") throw new Error("unknown version");
  const raw: unknown = JSON.parse(fromBase64Url(params.get("d") ?? ""));
  if (!isRecord(raw)) throw new Error("bad code");
  const servers = raw.s ?? [];
  if (!Array.isArray(servers)) throw new Error("bad servers");
  return {
    servers: servers.map(server),
    inbox: inbox(raw.i),
    keepTrying: optionalBool(raw.k),
    map: optionalBool(raw.m),
    raw,
  };
};
