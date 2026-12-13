import { describe, expect, it } from "vitest";

import { restartIntoFirmware } from "./restartIntoFirmware.ts";

const recorder = (failOn?: string) => {
  const calls: string[] = [];
  const lines = {
    setDTR: async (state: boolean) => {
      calls.push(`D${state ? 1 : 0}`);
    },
    setRTS: async (state: boolean) => {
      const call = `R${state ? 1 : 0}`;
      calls.push(call);
      if (call === failOn) throw new Error("port lost");
    },
  };
  const wait = async (ms: number) => {
    calls.push(`W${ms}`);
  };
  return { calls, lines, wait };
};

describe("restartIntoFirmware", () => {
  it("holds EN low with IO0 released, then lets the chip run", async () => {
    const { calls, lines, wait } = recorder();
    await restartIntoFirmware(lines, wait);
    expect(calls).toEqual(["D0", "R1", "W200", "R0", "W200"]);
  });

  it("reports the port vanishing as the chip restarts, without failing", async () => {
    const { calls, lines, wait } = recorder("R0");
    const logged: string[] = [];
    await expect(
      restartIntoFirmware(lines, wait, (line) => logged.push(line)),
    ).resolves.toBeUndefined();
    expect(calls).toEqual(["D0", "R1", "W200", "R0", "W200"]);
    expect(logged).toEqual(["restart signal not sent fully (port lost)"]);
  });
});
