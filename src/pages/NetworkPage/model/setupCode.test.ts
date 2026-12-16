import { describe, expect, it } from "vitest";

import { NETWORK_SETUP_CODE } from "@/shared/config/networkSetup.ts";

import { decodeSetupCode } from "./setupCode.ts";

const code = (wire: unknown, version = "1") =>
  `ratspeak://setup?v=${version}&d=${btoa(JSON.stringify(wire))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")}`;

describe("decodeSetupCode", () => {
  it("reads the site's own code", () => {
    const settings = decodeSetupCode(NETWORK_SETUP_CODE);
    expect(settings.servers).toEqual([
      {
        host: "89.127.217.182",
        port: 4242,
        name: "tema",
        privateNetwork: false,
      },
    ]);
    expect(settings.inbox).toEqual({
      mode: "manual",
      node: "c8ec02c49bf07cfb0d1c7e110392c872",
      name: "Family Mail",
    });
    expect(settings.keepTrying).toBe(true);
    expect(settings.map).toBe(true);
  });

  it("reads a code without servers, with an automatic inbox", () => {
    const settings = decodeSetupCode(code({ i: { m: "auto" }, k: false }));
    expect(settings.servers).toEqual([]);
    expect(settings.inbox).toEqual({ mode: "auto" });
    expect(settings.keepTrying).toBe(false);
    expect(settings.map).toBeNull();
  });

  it("marks a private network without showing its password", () => {
    const [server] = decodeSetupCode(
      code({ s: [{ h: "example.org", p: 4242, in: "home", ip: "secret" }] }),
    ).servers;
    expect(server).toEqual({
      host: "example.org",
      port: 4242,
      name: "",
      privateNetwork: true,
    });
  });

  it.each([
    ["another link", "lxm://abc"],
    ["a newer version", code({}, "2")],
    ["damaged data", "ratspeak://setup?v=1&d=!!!"],
    ["a bad port", code({ s: [{ h: "a", p: 70000 }] })],
    ["a bad inbox node", code({ i: { m: "manual", n: "xyz" } })],
  ])("refuses %s", (_, text) => {
    expect(() => decodeSetupCode(text)).toThrow();
  });
});
