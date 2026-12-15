import { expect, test } from "@playwright/test";

import { connectBoard, useBoard } from "./support.ts";

const settingsOnBoard = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const board = window.__RATSPEAK_FAKE_BOARD_INSTANCE__;
    if (!board) throw new Error("no simulated board");
    return {
      brightness: board.eeprom[0xb2],
      rotation: board.eeprom[0xb8],
      wifiMode: board.eeprom[0xba],
      bluetooth: board.eeprom[0xb0],
      ssid: new TextDecoder().decode(
        board.config.subarray(0, board.config.indexOf(0)),
      ),
      boots: board.bootCount,
      pickers: board.pickerCount,
      savedRadio: board.savedRadio,
      unpaired: board.unpairCount,
    };
  });

test("reads the board's settings and saves the changed ones", async ({
  page,
}) => {
  await useBoard(page);
  await page.goto("/flash");
  const panel = page.getByTestId("board-settings");
  await expect(panel).toContainText("Connect the board first");
  await connectBoard(page);
  await panel.getByRole("button", { name: "Read settings" }).click();
  const form = page.getByTestId("board-settings-form");
  await expect(form).toBeVisible();

  await form.getByLabel("Rotation").selectOption("180°");
  await form.getByLabel("Mode").selectOption("Own access point");
  await form.getByLabel("Access point name").fill("ratspeak-board");
  // An access point without a password is open to anyone nearby.
  await expect(page.getByTestId("wifi-open-warning")).toBeVisible();
  await form.getByLabel("Password", { exact: true }).fill("short");
  await expect(form.getByText("At least 8 characters")).toBeVisible();
  await expect(
    form.getByRole("button", { name: "Save settings" }),
  ).toBeDisabled();
  await form.getByLabel("Password", { exact: true }).fill("long-enough");
  await expect(page.getByTestId("wifi-open-warning")).toBeHidden();
  await form.getByLabel("Bluetooth on").check();
  await expect(form).toContainText("The board restarts while saving");
  await form.getByRole("button", { name: "Save settings" }).click();

  await expect(page.getByTestId("settings-saved")).toBeVisible();
  expect(await settingsOnBoard(page)).toMatchObject({
    rotation: 2,
    wifiMode: 2,
    bluetooth: 0x73,
    ssid: "ratspeak-board",
    boots: 1,
    // The settings used the connected board: the port was picked once.
    pickers: 1,
  });
  // Read back from the board: the stored password is only reported as set.
  await expect(form.getByText("A password is stored")).toBeVisible();
  await expect(form.getByLabel("Password", { exact: true })).toHaveValue("");
});

test("pairs over Bluetooth and forgets the phones", async ({ page }) => {
  await useBoard(page);
  await page.goto("/flash");
  await connectBoard(page);
  const panel = page.getByTestId("board-settings");
  await panel.getByRole("button", { name: "Read settings" }).click();
  await panel.getByRole("button", { name: "Start pairing" }).click();
  await expect(page.getByTestId("bluetooth-pin")).toContainText("042017");
  await panel.getByRole("button", { name: "Forget paired phones" }).click();
  await expect(
    panel.getByText("The board forgot its paired phones"),
  ).toBeVisible();
  expect((await settingsOnBoard(page)).unpaired).toBe(1);
});

test("saves custom radio settings and warns they are not the standard", async ({
  page,
}) => {
  await useBoard(page);
  await page.goto("/flash");
  await connectBoard(page);
  const panel = page.getByTestId("board-settings");
  // A board with no radio settings yet starts from the network's standard.
  await expect(
    panel.getByRole("button", { name: "Standard values" }),
  ).toBeDisabled();
  await panel.getByLabel("Frequency, MHz").fill("869.525");
  await panel.getByLabel("Spreading factor").selectOption("9");
  await expect(panel).toContainText("not the network's standard values");
  await panel.getByRole("button", { name: "Save radio settings" }).click();
  await expect(page.getByTestId("radio-saved")).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Standard values" }),
  ).toBeEnabled();
  expect((await settingsOnBoard(page)).savedRadio).toMatchObject({
    frequency: 869525000,
    spreadingFactor: 9,
  });
});
