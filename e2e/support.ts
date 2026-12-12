import { expect, type Page } from "@playwright/test";

import type {
  FakeBoard,
  FakeBoardScenario,
} from "../src/shared/lib/fakeBoard/fakeBoard.ts";

/* The same globals src/app/providers/createDevices.ts reads and sets. */
declare global {
  interface Window {
    __RATSPEAK_FAKE_BOARD__?: FakeBoardScenario;
    __RATSPEAK_FAKE_BOARD_INSTANCE__?: FakeBoard;
  }
}

/** Sets the simulated board up before the app starts. */
export const useBoard = async (
  page: Page,
  scenario: FakeBoardScenario = {},
) => {
  await page.addInitScript((value) => {
    window.__RATSPEAK_FAKE_BOARD__ = value;
  }, scenario);
};

/** What the simulated board looks like after a flow. */
export const boardState = (page: Page) =>
  page.evaluate(() => {
    const board = window.__RATSPEAK_FAKE_BOARD_INSTANCE__;
    if (!board) throw new Error("no simulated board");
    return {
      hwReady: board.hwReady,
      deviceInfoValid: board.deviceInfoValid,
      erased: board.erasedCount,
      savedRadio: board.savedRadio,
    };
  });

export const startFlash = async (page: Page, mode: "update" | "fresh") => {
  await page.goto("/flash");
  await expect(page.getByTestId("firmware-version")).toContainText("1.86");
  if (mode === "fresh") {
    await page.getByRole("radio", { name: /fresh install/i }).check();
  }
  await page.getByRole("button", { name: "Connect and flash" }).click();
  if (mode === "fresh") {
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Erase and install" })
      .click();
  }
};
