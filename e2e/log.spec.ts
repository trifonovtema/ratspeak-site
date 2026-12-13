import { readFile } from "node:fs/promises";

import { expect, test, type Page } from "@playwright/test";

import { connectBoard, startFlash, useBoard } from "./support.ts";

const panel = (page: Page) => page.getByTestId("board-log");
const lines = (page: Page) => page.getByRole("log", { name: "Log lines" });

test("the log follows connect and flash, then copies and downloads", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await useBoard(page);
  await page.goto("/flash");
  await expect(panel(page)).toContainText("Nothing here yet");

  await startFlash(page, "update");
  await expect(page.getByTestId("flash-done")).toBeVisible();
  // Folded after a flash that went well; the user can open it.
  await expect(panel(page)).toHaveAttribute("data-open", "false");
  await expect(lines(page)).toBeHidden();
  const toggle = panel(page).getByRole("button", { name: "Show the log" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(lines(page)).toBeVisible();

  // The connect probe: the port, what was asked and what the board said.
  await expect(lines(page)).toContainText("Port picked: USB 0x303a:0x1001");
  await expect(lines(page)).toContainText(
    "Our build (CMD_FORK_VERSION): 1.85-tema.1",
  );
  // The flash, with esptool's output.
  await expect(lines(page)).toContainText(
    "Flash: update, firmware 1.86-tema.2",
  );
  await expect(lines(page)).toContainText("Connecting...");
  // A "Writing at" line per image, not one per block.
  await expect(
    lines(page)
      .locator("li")
      .filter({ hasText: /Writing at 0x[0-9a-f]+\.\.\./ }),
  ).toHaveCount(4);
  await expect(lines(page)).toContainText(
    "Flash finished: ESP32-S3, device info kept",
  );
  // The board asked again after its restart, now on the release's build.
  await expect(lines(page)).toContainText(
    "Our build (CMD_FORK_VERSION): 1.86-tema.2",
  );
  // Each line carries its local time.
  await expect(lines(page).locator("li time").first()).toHaveText(
    /^\d{2}:\d{2}:\d{2}$/,
  );
  // Scrolled to the newest line.
  expect(
    await lines(page).evaluate(
      (element) =>
        element.scrollHeight - element.scrollTop - element.clientHeight,
    ),
  ).toBeLessThan(30);

  await panel(page).getByRole("button", { name: "Copy" }).click();
  await expect(
    panel(page).getByRole("button", { name: "Copied" }),
  ).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(
    /^\[\d{2}:\d{2}:\d{2}\] Port picked: USB 0x303a:0x1001/,
  );
  expect(copied).toContain("Flash finished: ESP32-S3, device info kept");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    panel(page).getByRole("button", { name: "Download .txt" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^ratspeak-flash-log-\d{8}-\d{6}\.txt$/,
  );
  const saved = await readFile(await download.path(), "utf8");
  expect(saved).toContain("Release: v0.0.0-fixture");
  expect(saved).toContain("Firmware: 1.86-tema.2 (RNode 1.86, commit");
  expect(saved).toMatch(/Browser: Mozilla\/5\.0 .*Chrome/);
  expect(saved).toContain(copied);
  // The board's factory MAC only by its maker part.
  expect(saved).toContain("MAC: 48:ca:43:xx:xx:xx");
  expect(saved).not.toContain("3a:5b:7c");

  await panel(page).getByRole("button", { name: "Clear" }).click();
  await expect(panel(page)).toContainText("Nothing here yet");
});

test("the log is open and filling while a flash runs", async ({ page }) => {
  // The board does not come back by itself: the flash waits half-way.
  await useBoard(page, { usbReturnMs: 600_000 });
  await startFlash(page, "update");
  await expect(page.getByTestId("flash-port-again")).toBeVisible();
  await expect(panel(page)).toHaveAttribute("data-open", "true");
  await expect(lines(page)).toContainText("Restarting into the new firmware");
  await expect(lines(page)).toContainText(
    "waiting for its port to be picked again",
  );
});

test("a failed flash opens the log on its error", async ({ page }) => {
  await useBoard(page, { bootloaderUnreachable: true });
  await startFlash(page, "update");
  const failed = page.getByTestId("flash-failed");
  await expect(failed).toBeVisible();
  await expect(panel(page)).toHaveAttribute("data-open", "true");
  // The failure once, with its detail, not repeated.
  const error = lines(page).locator('li[data-level="error"]');
  await expect(error).toHaveCount(1);
  await expect(failed.getByTestId("flash-failed-code")).toHaveText(
    "Error code: bootloaderUnreachable",
  );
  await expect(error).toContainText(
    'Flash failed at "connect" (bootloaderUnreachable): BootloaderConnectError',
  );
  // The failure keeps its message and points to the log.
  await panel(page).getByRole("button", { name: "Hide the log" }).click();
  await failed.getByRole("button", { name: "Show the log" }).click();
  await expect(lines(page)).toBeVisible();
  await expect(panel(page)).toBeFocused();
});

test("board tools write what they did to the log", async ({ page }) => {
  await useBoard(page, { firmwareHashStored: false });
  await page.goto("/flash");
  await connectBoard(page);
  await page.getByRole("button", { name: "Store firmware hash" }).click();
  await expect(page.getByText("Firmware hash stored;")).toBeVisible();
  await panel(page).getByRole("button", { name: "Show the log" }).click();
  await expect(lines(page)).toContainText(
    "Board tool: store the hash of the firmware the board runs",
  );
  await expect(lines(page)).toContainText(
    /Stored the hash [0-9a-f]{64}, board restarting/,
  );
});

test.describe("in Russian", () => {
  test.use({ locale: "ru-RU" });

  test("the log's own words are Russian, its lines English", async ({
    page,
  }) => {
    await useBoard(page);
    await page.goto("/flash");
    await expect(panel(page)).toContainText("Журнал");
    await expect(panel(page)).toContainText("Пока пусто");
    await page.getByRole("button", { name: "Подключить", exact: true }).click();
    await expect(page.getByTestId("board-card")).toBeVisible();
    await panel(page).getByRole("button", { name: "Показать журнал" }).click();
    await expect(
      page.getByRole("log", { name: "Строки журнала" }),
    ).toContainText("The board answered DETECT");
    await expect(
      panel(page).getByRole("button", { name: "Скачать .txt" }),
    ).toBeVisible();
  });
});
