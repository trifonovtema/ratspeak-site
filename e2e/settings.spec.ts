import { expect, test } from "@playwright/test";

import { connectBoard, useBoard } from "./support.ts";

const settingsOnBoard = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const board = window.__RATSPEAK_FAKE_BOARD_INSTANCE__;
    if (!board) throw new Error("no simulated board");
    return {
      brightness: board.eeprom[0xb2],
      timeoutSet: board.eeprom[0xb7],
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

  // A board that never had them set: the screen stays on, the rotation is
  // the V4's own.
  await expect(form.getByLabel("Screen turns off after")).toHaveValue("0");
  await expect(form.getByLabel("Rotation")).toHaveValue("default");
  await expect(
    form.getByLabel("Rotation").locator("option:checked"),
  ).toHaveText("Board default (90°)");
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
    // Left alone: never written.
    brightness: 0xff,
    timeoutSet: 0xff,
    boots: 1,
    // The settings used the connected board: the port was picked once.
    pickers: 1,
  });
  // Read back from the board: the stored password is only reported as set.
  await expect(form.getByText("A password is stored")).toBeVisible();
  await expect(form.getByLabel("Password", { exact: true })).toHaveValue("");
});

test("changes the node, GNSS, the time zone and the messenger name", async ({
  page,
}) => {
  await useBoard(page);
  await page.goto("/flash");
  await connectBoard(page);
  const panel = page.getByTestId("board-settings");
  await panel.getByRole("button", { name: "Read settings" }).click();
  const form = page.getByTestId("board-settings-form");
  await expect(form.getByLabel("Name in the messenger")).toHaveValue(
    "RNode 1A2B",
  );
  await form.getByLabel("Name in the messenger").fill("");
  await expect(form.getByText("Enter a name.")).toBeVisible();
  await form.getByLabel("Name in the messenger").fill("Base camp");
  await form.getByLabel("Time zone").selectOption("UTC+05:30");
  await form.getByLabel("Position fix").selectOption("every 1 h");
  await form.getByLabel(/^Transport/).check();
  await expect(form).toContainText("The board restarts while saving");
  await form.getByRole("button", { name: "Save settings" }).click();

  await expect(page.getByTestId("settings-saved")).toBeVisible();
  const onBoard = await page.evaluate(() => ({
    fork: window.__RATSPEAK_FAKE_BOARD_INSTANCE__?.forkSettings,
    boots: window.__RATSPEAK_FAKE_BOARD_INSTANCE__?.bootCount,
  }));
  expect(onBoard).toMatchObject({
    fork: {
      urns: true,
      transport: true,
      gnss: true,
      gnssIntervalS: 3600,
      utcOffset: 22,
      messengerName: "Base camp",
    },
    boots: 1,
  });
});

test("changes the messenger, stamps and a static address, and runs the menu's actions", async ({
  page,
}) => {
  await useBoard(page);
  await page.goto("/flash");
  await connectBoard(page);
  const panel = page.getByTestId("board-settings");
  await panel.getByRole("button", { name: "Read settings" }).click();
  const form = page.getByTestId("board-settings-form");

  // What the menu only shows.
  const status = page.getByTestId("board-status");
  await expect(status).toContainText("01:02:05");
  await expect(status).toContainText("87%");
  await expect(status).toContainText("not set");
  await expect(form.getByTestId("pin-protection")).toContainText(
    "PIN protection is off.",
  );

  await form.getByLabel("Delivery retries").selectOption("5");
  await form.getByLabel("Preset messages").fill("On my way\nHere");
  await form.getByLabel("Required of link requests").fill("13.05");
  await form.getByLabel("Pairing without a PIN (Just Works)").check();
  await form.getByLabel("IP address").fill("192.168.1.20");
  await expect(
    form.getByText("Fill in both the IP address and the netmask"),
  ).toBeVisible();
  await form.getByLabel("Netmask").fill("255.255.255.0");
  // Probe Destination needs Transport.
  await expect(form.getByLabel("Answer reachability probes")).toBeDisabled();
  await form.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByTestId("settings-saved")).toBeVisible();
  const onBoard = await page.evaluate(() => {
    const board = window.__RATSPEAK_FAKE_BOARD_INSTANCE__;
    return {
      fork: board?.forkSettings,
      ip: [...(board?.config.subarray(0x42, 0x4a) ?? [])],
      boots: board?.bootCount,
    };
  });
  expect(onBoard).toMatchObject({
    fork: {
      messageRetries: 5,
      presets: ["On my way", "Here"],
      stampLinkRequestCost: 1305,
      btJustWorks: true,
    },
    ip: [192, 168, 1, 20, 255, 255, 255, 0],
    boots: 0,
  });

  // NTP needs WiFi; the board says so.
  await form.getByRole("button", { name: "From NTP" }).click();
  await expect(page.getByTestId("action-syncNtp")).toContainText("No network");

  // Clearing the radio asks first.
  await panel.getByRole("button", { name: "Clear the radio settings" }).click();
  await expect(page.getByTestId("radio-clear-confirm")).toBeVisible();
  await panel.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByTestId("action-clearRadio")).toContainText(
    "The radio settings are cleared",
  );
});

test("leaves the menu-only settings to the menu on older firmware", async ({
  page,
}) => {
  await useBoard(page, { forkSettings: false });
  await page.goto("/flash");
  await connectBoard(page);
  const panel = page.getByTestId("board-settings");
  await panel.getByRole("button", { name: "Read settings" }).click();
  const form = page.getByTestId("board-settings-form");
  await expect(form.getByLabel("Bluetooth on")).toBeVisible();
  await expect(form.getByText("older than 1.86-tema.2")).toHaveCount(2);
  await expect(form.getByLabel("Name in the messenger")).toHaveCount(0);
});

test("pairs over Bluetooth and forgets the phones", async ({ page }) => {
  await useBoard(page);
  await page.goto("/flash");
  await connectBoard(page);
  const panel = page.getByTestId("board-settings");
  await panel.getByRole("button", { name: "Read settings" }).click();
  const form = page.getByTestId("board-settings-form");
  await expect(form.getByLabel("Bluetooth on")).not.toBeChecked();
  await form.getByLabel("Network name").fill("kept while pairing");
  await panel.getByRole("button", { name: "Start pairing" }).click();
  await expect(page.getByTestId("bluetooth-pin")).toContainText("042017");
  // Pairing switched Bluetooth on and left the unsaved edit alone.
  await expect(form.getByLabel("Bluetooth on")).toBeChecked();
  await expect(form.getByLabel("Network name")).toHaveValue(
    "kept while pairing",
  );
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
  // The radio card is one of the settings cards: it shows after a read.
  await panel.getByRole("button", { name: "Read settings" }).click();
  // Every setting explains itself in full under "More".
  const more = panel.locator('[data-more="spreadingFactor"]');
  await expect(more).not.toHaveAttribute("open");
  await more.getByText("More").click();
  await expect(more).toContainText("SF7 is this network's standard");
  // A board with no radio settings yet starts from the network's standard.
  await expect(
    panel.getByRole("button", { name: "Standard values" }),
  ).toBeDisabled();
  await panel.getByLabel("Frequency, MHz").fill("869.525");
  await panel.getByLabel("Spreading factor").selectOption("9");
  await expect(panel).toContainText("not the network's standard values");
  // Enter in a radio field saves the radio, not the settings form.
  await panel.getByLabel("Frequency, MHz").press("Enter");
  await expect(page.getByTestId("radio-saved")).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Standard values" }),
  ).toBeEnabled();
  expect((await settingsOnBoard(page)).savedRadio).toMatchObject({
    frequency: 869525000,
    spreadingFactor: 9,
  });
});

test("forgets the settings shown once another job had the board", async ({
  page,
}) => {
  await useBoard(page, { firmwareHashStored: false });
  await page.goto("/flash");
  await connectBoard(page);
  const panel = page.getByTestId("board-settings");
  await panel.getByRole("button", { name: "Read settings" }).click();
  await expect(page.getByTestId("board-settings-form")).toBeVisible();
  // A board tool restarts the board: what was read may be stale now.
  await page.getByRole("button", { name: "Store firmware hash" }).click();
  await expect(page.getByText("Firmware hash stored;")).toBeVisible();
  await expect(page.getByTestId("board-settings-form")).toBeHidden();
  await expect(
    panel.getByRole("button", { name: "Read settings" }),
  ).toBeEnabled();
});
