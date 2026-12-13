import { expect, test } from "@playwright/test";

import {
  boardState,
  connectBoard,
  flashButton,
  startFlash,
  useBoard,
} from "./support.ts";

const steps = (page: import("@playwright/test").Page) =>
  page.getByTestId("flash-steps");

test("updates a board without erasing it", async ({ page }) => {
  await useBoard(page);
  await startFlash(page, "update");
  await expect(page.getByTestId("flash-done")).toBeVisible();
  await expect(page.getByTestId("flash-done")).toContainText(
    "pair it in the Ratspeak app",
  );
  await expect(steps(page).locator('[data-step="erase"]')).toHaveCount(0);
  await expect(steps(page).locator('[data-status="done"]')).toHaveCount(6);
  for (const name of [
    "bootloader.bin",
    "partitions.bin",
    "boot_app0.bin",
    "firmware.bin",
  ]) {
    await expect(
      page.getByRole("progressbar", { name: new RegExp(name) }),
    ).toHaveAttribute("aria-valuenow", "100");
  }
  expect(await boardState(page)).toMatchObject({ hwReady: true, erased: 0 }); // Handing the port to esptool says no goodbye (CMD_LEAVE, 0x0a): the
  // board restarts anyway, and the site asked it about itself first.
  const before = (await boardState(page)).commandsBeforeWrite;
  expect(before).toContain(0x08);
  expect(before).not.toContain(0x0a);
});

test("fresh install asks first, erases, and gives the board device info", async ({
  page,
}) => {
  await useBoard(page, { provisioned: false });
  await page.goto("/flash");
  await connectBoard(page);
  // No device info: fresh install is recommended and already chosen.
  await expect(
    page.getByRole("radio", { name: /fresh install/i }),
  ).toBeChecked();
  await flashButton(page).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("cannot be undone");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("flash-steps")).toHaveCount(0);

  await flashButton(page).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Erase and install" })
    .click();
  await expect(page.getByTestId("flash-done")).toBeVisible();
  await expect(page.getByTestId("flash-done")).toContainText("got a new one");
  await expect(page.getByTestId("flash-done")).toContainText(
    "delete the old pairing",
  );
  await expect(page.getByTestId("flash-done")).toContainText(
    "standard radio settings",
  );
  expect(await boardState(page)).toMatchObject({
    hwReady: true,
    deviceInfoValid: true,
    erased: 1,
    savedRadio: { frequency: 868825000, txPower: 14 },
  }); // Handing the port to esptool says no goodbye (CMD_LEAVE, 0x0a): the
  // board restarts anyway, and the site asked it about itself first.
  const before = (await boardState(page)).commandsBeforeWrite;
  expect(before).toContain(0x08);
  expect(before).not.toContain(0x0a);
});

test("a chosen fresh install stays chosen while it runs and after", async ({
  page,
}) => {
  await useBoard(page);
  await page.goto("/flash");
  await connectBoard(page);
  // Update is recommended; the user picks a fresh install instead.
  const fresh = page.locator("#flash-mode-fresh");
  await expect(page.locator("#flash-mode-update")).toBeChecked();
  await fresh.check();
  // Note every state the page goes through, frame by frame.
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const sample = () => {
      const status = document
        .querySelector("[data-testid=connect-step]")
        ?.getAttribute("data-status");
      const checked = document
        .querySelector("#flash-mode-fresh")
        ?.getAttribute("aria-checked");
      seen.push(`${status}/${checked}`);
      requestAnimationFrame(sample);
    };
    sample();
  });
  await flashButton(page).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Erase and install" })
    .click();
  await expect(page.getByTestId("flash-done")).toBeVisible();
  await expect(page.getByTestId("connect-step")).toHaveAttribute(
    "data-status",
    "connected",
  );
  await expect(fresh).toBeChecked();
  const seen = await page.evaluate(
    () => (window as unknown as { seen: string[] }).seen,
  );
  // Through taking the board, its restart and the new answer.
  expect(seen).toContain("inUse/true");
  expect(seen).toContain("connecting/true");
  expect(seen.filter((entry) => entry.endsWith("/false"))).toEqual([]);
  expect((await boardState(page)).erased).toBe(1);

  // Asking the board again brings the recommendation back.
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.locator("#flash-mode-update")).toBeChecked();
});

test("asks to pick the port again when the board comes back as a new port", async ({
  page,
}) => {
  await useBoard(page, { usbReturnMs: 600_000 });
  await startFlash(page, "update");
  const again = page.getByTestId("flash-port-again");
  await expect(again).toBeVisible();
  await again.getByRole("button", { name: "Pick the port again" }).click();
  // The hash store restarts the board once more.
  await expect(again).toBeVisible();
  await again.getByRole("button", { name: "Pick the port again" }).click();
  await expect(page.getByTestId("flash-done")).toBeVisible();
});

test("closing the port picker changes nothing", async ({ page }) => {
  await useBoard(page, { cancelPortPicker: true });
  await page.goto("/flash");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByTestId("connect-step")).toHaveAttribute(
    "data-status",
    "idle",
  );
  await expect(page.getByTestId("board-card")).toHaveCount(0);
  await expect(page.getByTestId("connect-failed")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Connect", exact: true }),
  ).toBeEnabled();
  await expect(flashButton(page)).toBeDisabled();
});

const failures = [
  {
    name: "a cable pulled while writing",
    scenario: { disconnectWhileWritingAt: 0.5 },
    code: "disconnected",
    text: "disconnected while working",
    // The board is gone: connect it again before flashing again.
    reconnect: true,
  },
  {
    name: "a board with another chip",
    scenario: { chip: "ESP32" },
    code: "wrongChip",
    text: "has a ESP32 chip",
  },
  {
    name: "a board not in download mode",
    scenario: { bootloaderUnreachable: true },
    code: "bootloaderUnreachable",
    text: "hold BOOT",
  },
  {
    name: "a board held by a Bluetooth app",
    scenario: { bluetoothHostConnected: true },
    code: "boardSilent",
    text: "disconnect it",
  },
] as const;

for (const failure of failures) {
  const { name, scenario, code, text } = failure;
  test(`explains ${name}`, async ({ page }) => {
    await useBoard(page, scenario);
    await startFlash(page, "update");
    const failed = page.getByTestId("flash-failed");
    await expect(failed).toBeVisible({ timeout: 15_000 });
    await expect(failed).toHaveAttribute("data-code", code);
    await expect(failed).toContainText(text);
    if ("reconnect" in failure) {
      await expect(page.getByTestId("connect-step")).toHaveAttribute(
        "data-status",
        "idle",
      );
      await expect(
        page.getByRole("button", { name: "Flash again" }),
      ).toBeDisabled();
      await expect(
        page.getByRole("button", { name: "Connect", exact: true }),
      ).toBeEnabled();
    } else {
      await expect(
        page.getByRole("button", { name: "Flash again" }),
      ).toBeEnabled();
    }
  });
}

test("a damaged firmware file is refused before anything is written", async ({
  page,
}) => {
  await useBoard(page);
  await page.route("**/firmware/v0.0.0-fixture/firmware.bin", (route) =>
    route.fulfill({ body: Buffer.alloc(4128, 0x42) }),
  );
  await startFlash(page, "update");
  await expect(page.getByTestId("flash-failed")).toHaveAttribute(
    "data-code",
    "fileCorrupt",
  );
  await expect(steps(page).locator('[data-step="write"]')).toHaveAttribute(
    "data-status",
    "pending",
  );
});

test("board tools store the hash and apply the radio settings", async ({
  page,
}) => {
  await useBoard(page, { firmwareHashStored: false });
  await page.goto("/flash");
  await connectBoard(page);
  await expect(page.getByTestId("board-check")).toContainText("missing");
  await page.getByRole("button", { name: "Apply standard settings" }).click();
  await expect(page.getByText("The radio did not start")).toBeVisible();
  await page.getByRole("button", { name: "Store firmware hash" }).click();
  await expect(page.getByText("Firmware hash stored")).toBeVisible();
  await page.getByRole("button", { name: "Apply standard settings" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  expect((await boardState(page)).savedRadio).toMatchObject({
    frequency: 868825000,
    bandwidth: 125000,
  });
  // The tools used the connected board: the port was picked once.
  expect((await boardState(page)).pickers).toBe(1);
  await expect(page.getByTestId("board-check")).toContainText("in place");
  await expect(page.getByTestId("board-radio")).toContainText(
    "network standard",
  );
});
