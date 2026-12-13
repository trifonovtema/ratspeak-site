import { expect, test, type Page } from "@playwright/test";

import { boardState, connectBoard, flashButton, useBoard } from "./support.ts";

const card = (page: Page) => page.getByTestId("board-card");
const recommendation = (page: Page) => page.getByTestId("flash-recommendation");

test("connect shows the board, then flash updates it in the same session", async ({
  page,
}) => {
  await useBoard(page, {
    radio: {
      frequency: 868_825_000,
      bandwidth: 125_000,
      txPower: 14,
      spreadingFactor: 7,
      codingRate: 7,
    },
  });
  await page.goto("/flash");
  // Nothing to flash or tune before a board is connected.
  await expect(flashButton(page)).toBeDisabled();
  await expect(page.getByTestId("flash-connect-first")).toBeVisible();
  await expect(page.getByTestId("tools-connect-first")).toBeVisible();

  await connectBoard(page);
  await expect(card(page)).toHaveAttribute("data-answered", "true");
  await expect(page.getByTestId("board-model")).toHaveText(
    "Heltec WiFi LoRa 32 V4",
  );
  // An older build of ours than the release on offer.
  await expect(page.getByTestId("board-firmware-version")).toHaveText(
    "1.85-tema.1",
  );
  await expect(page.getByTestId("board-firmware")).toContainText(
    "older build than this release (1.86-tema.2)",
  );
  await expect(page.getByTestId("board-device-info")).toContainText("in place");
  await expect(page.getByTestId("board-radio")).toContainText(
    "868.825 MHz, 125 kHz, SF7, CR 4/7, 14 dBm",
  );
  await expect(page.getByTestId("board-radio")).toContainText(
    "network standard",
  );
  // Only asked: no restart, nothing saved.
  expect(await boardState(page)).toMatchObject({
    boots: 0,
    portOpen: true,
    erased: 0,
    savedRadio: null,
  });

  await expect(recommendation(page)).toHaveAttribute("data-mode", "update");
  await expect(recommendation(page)).toHaveAttribute(
    "data-reason",
    "olderBuild",
  );
  await expect(recommendation(page)).toContainText(
    "our build 1.85-tema.1, older than this release (1.86-tema.2)",
  );
  await expect(
    page.getByRole("radio", { name: /update firmware/i }),
  ).toBeChecked();

  await flashButton(page).click();
  await expect(page.getByTestId("flash-done")).toBeVisible();
  // The port was picked once, for Connect; the flash reused it.
  expect((await boardState(page)).pickers).toBe(1);
  // Afterwards the card shows the board as it is now.
  await expect(page.getByTestId("connect-step")).toHaveAttribute(
    "data-status",
    "connected",
  );
  await expect(page.getByTestId("board-firmware-version")).toHaveText(
    "1.86-tema.2",
  );
  await expect(page.getByTestId("board-firmware")).toContainText(
    "this release",
  );
  await expect(page.getByTestId("board-firmware")).not.toContainText("older");
  await expect(page.getByTestId("board-check")).toContainText("in place");
  await expect(recommendation(page)).toHaveAttribute(
    "data-reason",
    "sameFirmware",
  );

  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByTestId("connect-step")).toHaveAttribute(
    "data-status",
    "idle",
  );
  await expect(card(page)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Flash again" }),
  ).toBeDisabled();
  expect((await boardState(page)).portOpen).toBe(false);
});

test("a blank board does not answer and is still flashed, fresh", async ({
  page,
}) => {
  await useBoard(page, { blank: true, provisioned: false });
  await page.goto("/flash");
  await connectBoard(page);
  await expect(card(page)).toHaveAttribute("data-answered", "false");
  await expect(card(page)).toContainText("never answers: that is fine");
  // The tools talk to the running firmware: nothing to do on a blank board.
  await expect(page.getByTestId("tools-no-answer")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Store firmware hash" }),
  ).toBeDisabled();
  await expect(recommendation(page)).toHaveAttribute("data-mode", "fresh");
  await expect(recommendation(page)).toHaveAttribute("data-reason", "noAnswer");
  await expect(
    page.getByRole("radio", { name: /fresh install/i }),
  ).toBeChecked();

  await flashButton(page).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Erase and install" })
    .click();
  await expect(page.getByTestId("flash-done")).toBeVisible();
  await expect(page.getByTestId("flash-done")).toContainText("got a new one");
  await expect(card(page)).toHaveAttribute("data-answered", "true");
  await expect(page.getByTestId("board-device-info")).toContainText("in place");
  await expect(page.getByTestId("board-radio")).toContainText(
    "network standard",
  );
  expect(await boardState(page)).toMatchObject({
    hwReady: true,
    deviceInfoValid: true,
    erased: 1,
  });
});

test("a board held by the app over Bluetooth is explained, and checked again", async ({
  page,
}) => {
  await useBoard(page, { bluetoothHostConnected: true });
  await page.goto("/flash");
  await connectBoard(page);
  await expect(card(page)).toHaveAttribute("data-answered", "false");
  await expect(card(page)).toContainText("disconnect the app");
  await expect(
    page.getByRole("button", { name: "Apply standard settings" }),
  ).toBeDisabled();

  // The user disconnects the app; the board answers USB again.
  await page.evaluate(() => {
    const board = window.__RATSPEAK_FAKE_BOARD_INSTANCE__;
    if (board) board.scenario.bluetoothHostConnected = false;
  });
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(card(page)).toHaveAttribute("data-answered", "true");
  await expect(recommendation(page)).toHaveAttribute("data-mode", "update");
  await expect(page.getByTestId("tools-no-answer")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Apply standard settings" }),
  ).toBeEnabled();
});

test("firmware that is not ours shows RNode's version and is updated", async ({
  page,
}) => {
  // Upstream URNS 1.86: no answer to CMD_FORK_VERSION.
  await useBoard(page, { firmwareVersion: "1.86", forkVersion: null });
  await page.goto("/flash");
  await connectBoard(page);
  await expect(page.getByTestId("board-firmware-version")).toHaveText("1.86");
  await expect(page.getByTestId("board-firmware")).toContainText(
    "not our build",
  );
  await expect(recommendation(page)).toHaveAttribute("data-mode", "update");
  await expect(recommendation(page)).toHaveAttribute(
    "data-reason",
    "notOurBuild",
  );
  await expect(recommendation(page)).toContainText(
    "a fresh install is not needed",
  );

  await flashButton(page).click();
  await expect(page.getByTestId("flash-done")).toBeVisible();
  await expect(page.getByTestId("board-firmware-version")).toHaveText(
    "1.86-tema.2",
  );
  await expect(page.getByTestId("board-firmware")).toContainText(
    "this release",
  );
  expect((await boardState(page)).erased).toBe(0);
});

test("another board model is not flashed without asking twice", async ({
  page,
}) => {
  await useBoard(page, { boardModel: 0x10 });
  await page.goto("/flash");
  await connectBoard(page);
  await expect(recommendation(page)).toHaveAttribute("data-mode", "none");
  await expect(recommendation(page)).toHaveAttribute(
    "data-reason",
    "otherBoard",
  );
  await expect(recommendation(page)).toContainText("do not flash this board");
  // Nothing is chosen for it, so there is nothing to flash yet.
  await expect(page.locator("#flash-mode-update")).not.toBeChecked();
  await expect(page.locator("#flash-mode-fresh")).not.toBeChecked();
  await expect(flashButton(page)).toBeDisabled();

  // A fresh install asks about the board, then about erasing.
  await page.locator("#flash-mode-fresh").check();
  await flashButton(page).click();
  const other = page.getByTestId("confirm-other-board");
  await expect(other).toContainText("Heltec WiFi LoRa 32 V4 only");
  await other.getByRole("button", { name: "Flash it anyway" }).click();
  const erase = page.getByRole("alertdialog");
  await expect(erase).toContainText("cannot be undone");
  await erase.getByRole("button", { name: "Cancel" }).click();

  await page.locator("#flash-mode-update").check();
  await flashButton(page).click();
  await other.getByRole("button", { name: "Don't flash" }).click();
  await expect(other).toBeHidden();
  await expect(page.getByTestId("flash-steps")).toHaveCount(0);
  expect(await boardState(page)).toMatchObject({ erased: 0, boots: 0 });
});

test("the board is told the site has gone when it lets go", async ({
  page,
}) => {
  await useBoard(page);
  await page.goto("/flash");
  await connectBoard(page);
  expect((await boardState(page)).hostLinked).toBe(true);
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByTestId("connect-step")).toHaveAttribute(
    "data-status",
    "idle",
  );
  expect(await boardState(page)).toMatchObject({
    hostLinked: false,
    portOpen: false,
  });

  // Leaving the page lets go the same way.
  await connectBoard(page);
  expect((await boardState(page)).hostLinked).toBe(true);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Home" })
    .click();
  await expect
    .poll(async () => (await boardState(page)).hostLinked)
    .toBe(false);
  expect((await boardState(page)).portOpen).toBe(false);
});

test("a cable pulled while connecting is told plainly, with no script error", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await useBoard(page, { unplugOnDetect: true });
  await page.goto("/flash");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByTestId("connect-step")).toHaveAttribute(
    "data-status",
    "idle",
  );
  await expect(page.getByTestId("connect-step")).toContainText("unplugged");
  // Give a stray promise time to surface.
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test("the Russian page speaks of steps and the board", async ({ page }) => {
  await useBoard(page, {
    radio: {
      frequency: 868_825_000,
      bandwidth: 125_000,
      txPower: 14,
      spreadingFactor: 7,
      codingRate: 7,
    },
  });
  await page.addInitScript(() =>
    localStorage.setItem("ratspeak-site.language", "ru"),
  );
  await page.goto("/flash");
  await page.getByRole("button", { name: "Подключить", exact: true }).click();
  await expect(card(page)).toContainText("Heltec WiFi LoRa 32 V4");
  await expect(recommendation(page)).toContainText("Рекомендуем");
  await expect(
    page.getByRole("button", { name: "Прошить", exact: true }),
  ).toBeEnabled();
  // Numbers in Russian: a decimal comma, here and in the tools.
  await expect(page.getByTestId("board-radio")).toContainText(
    "868,825 МГц, 125 кГц, SF7, CR 4/7, 14 дБм",
  );
  await expect(page.getByText("868,825 МГц", { exact: true })).toBeVisible();
  // "Раньше", not "старше": an older build of ours, not a newer one.
  await expect(page.getByTestId("board-firmware")).toContainText(
    "сборка раньше этого выпуска (1.86-tema.2)",
  );
  await expect(recommendation(page)).toContainText(
    "более ранняя, чем этот выпуск (1.86-tema.2)",
  );
});
