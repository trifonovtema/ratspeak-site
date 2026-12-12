import { DEVICE_MOCK } from "@/shared/config/env.ts";
import type { Devices } from "@/shared/lib/device";
import { esptoolWriter } from "@/shared/lib/esptool";
import type { SerialApi } from "@/shared/lib/serial";

declare global {
  interface Window {
    /** e2e only: the simulated board's scenario (see FakeBoardScenario). */
    __RATSPEAK_FAKE_BOARD__?: import("@/shared/lib/fakeBoard").FakeBoardScenario;
    /** e2e only: the simulated board, to inspect after a flow. */
    __RATSPEAK_FAKE_BOARD_INSTANCE__?: import("@/shared/lib/fakeBoard").FakeBoard;
  }
}

/**
 * Real hardware (Web Serial and esptool-js), or, in the e2e build, a
 * simulated Heltec V4 that the tests set up through a window global.
 * The fake is imported only in that build, so it is not in the site.
 */
export const createDevices = async (): Promise<Devices> => {
  if (DEVICE_MOCK) {
    const { FakeBoard, createFakeImageWriter, createFakeSerialApi } =
      await import("@/shared/lib/fakeBoard");
    const scenario = window.__RATSPEAK_FAKE_BOARD__ ?? {};
    const board = new FakeBoard({ bootMs: 2000, ...scenario });
    window.__RATSPEAK_FAKE_BOARD_INSTANCE__ = board;
    return {
      serial: scenario.webSerial === false ? null : createFakeSerialApi(board),
      writer: createFakeImageWriter(board),
      timeScale: 0.01,
      simulated: true,
    };
  }
  const serial = "serial" in navigator ? (navigator.serial as SerialApi) : null;
  return { serial, writer: esptoolWriter, timeScale: 1, simulated: false };
};
