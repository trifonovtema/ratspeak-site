import { expect, test } from "@playwright/test";

import {
  boardState,
  connectBoard,
  flashButton,
  startFlash,
  useBoard,
} from "./support.ts";

const nav = (page: import("@playwright/test").Page) =>
  page.getByRole("navigation");

test("asks before leaving the page during a flash, and stays if told to", async ({
  page,
}) => {
  // The board never comes back by itself: the flash waits, busy, for the port.
  await useBoard(page, { usbReturnMs: 600_000 });
  await startFlash(page, "update");
  await expect(page.getByTestId("flash-port-again")).toBeVisible();

  await nav(page).getByRole("link", { name: "Downloads" }).click();
  const guard = page.getByTestId("leave-guard");
  await expect(guard).toContainText("working with the board");
  await guard.getByRole("button", { name: "Stay on this page" }).click();
  await expect(guard).toBeHidden();
  await expect(page).toHaveURL(/\/flash$/);
  await expect(page.getByTestId("flash-port-again")).toBeVisible();

  // The flash and the board tools never run at once.
  await expect(page.getByTestId("tools-board-busy")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Store firmware hash" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Apply standard settings" }),
  ).toBeDisabled();

  // The flash finishes by itself: nothing to guard, nothing disabled.
  await page
    .getByTestId("flash-port-again")
    .getByRole("button", { name: "Pick the port again" })
    .click();
  await page
    .getByTestId("flash-port-again")
    .getByRole("button", { name: "Pick the port again" })
    .click();
  await expect(page.getByTestId("flash-done")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Store firmware hash" }),
  ).toBeEnabled();
  await nav(page).getByRole("link", { name: "Downloads" }).click();
  await expect(page).toHaveURL(/\/downloads$/);
});

test("leaving anyway ends the flash and frees the board", async ({ page }) => {
  await useBoard(page, { usbReturnMs: 600_000 });
  await page.goto("/");
  await nav(page).getByRole("link", { name: "Flash" }).click();
  await expect(page.getByTestId("firmware-version")).toContainText("1.86");
  await connectBoard(page);
  await flashButton(page).click();
  await expect(page.getByTestId("flash-port-again")).toBeVisible();

  // The Back button is guarded too.
  await page.goBack();
  const guard = page.getByTestId("leave-guard");
  await expect(guard).toBeVisible();
  await guard.getByRole("button", { name: "Leave anyway" }).click();
  await expect(page).toHaveURL(/\/$/);

  // Back on the page, the old flash has stopped waiting and let go.
  await nav(page).getByRole("link", { name: "Flash" }).click();
  await expect(page.getByTestId("leave-guard")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Connect", exact: true }),
  ).toBeEnabled();
  await expect(page.getByTestId("flash-board-busy")).toBeHidden();
  await connectBoard(page);
  await expect(flashButton(page)).toBeEnabled();
});

test("the browser's own prompt guards a reload during a flash", async ({
  page,
}) => {
  await useBoard(page, { usbReturnMs: 600_000 });
  await startFlash(page, "update");
  await expect(page.getByTestId("flash-port-again")).toBeVisible();
  const dialog = new Promise<string>((resolve) =>
    page.once("dialog", (d) => {
      resolve(d.type());
      void d.dismiss();
    }),
  );
  await page.evaluate(() => {
    // A user gesture is needed for beforeunload: the click above counts.
    location.reload();
  });
  expect(await dialog).toBe("beforeunload");
});

test("a refused port picker is explained, not swallowed", async ({ page }) => {
  await useBoard(page, { portPickerError: "SecurityError" });
  await page.goto("/flash");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  const failed = page.getByTestId("connect-failed");
  await expect(failed).toContainText("would not show the list of ports");
  await expect(failed).toContainText("SecurityError");
  await expect(
    page.getByRole("button", { name: "Connect", exact: true }),
  ).toBeEnabled();
  await expect(flashButton(page)).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Store firmware hash" }),
  ).toBeDisabled();
  expect((await boardState(page)).portOpen).toBe(false);
});

test("without the dialog's chunk the browser's confirm still asks", async ({
  page,
}) => {
  // A deploy replaced the site's files while the tab was open.
  await page.route(/\/assets\/LeaveDialog-[\w-]+\.js$/, (route) =>
    route.abort(),
  );
  await useBoard(page, { usbReturnMs: 600_000 });
  await startFlash(page, "update");
  await expect(page.getByTestId("flash-port-again")).toBeVisible();

  const answers = [false, true];
  const questions: string[] = [];
  page.on("dialog", (dialog) => {
    questions.push(`${dialog.type()}: ${dialog.message()}`);
    void (answers.shift() ? dialog.accept() : dialog.dismiss());
  });
  await nav(page).getByRole("link", { name: "Downloads" }).click();
  await expect.poll(() => questions.length).toBe(1);
  expect(questions[0]).toMatch(
    /^confirm: Leave while the site is working with the board\?/,
  );
  await expect(page).toHaveURL(/\/flash$/);
  await expect(page.getByTestId("flash-port-again")).toBeVisible();

  await nav(page).getByRole("link", { name: "Downloads" }).click();
  await expect(page).toHaveURL(/\/downloads$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Downloads");
});
