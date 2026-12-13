import { expect, test } from "@playwright/test";

import { useBoard } from "./support.ts";

test.describe("Firefox", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:133.0) Gecko/20100101 Firefox/133.0",
  });
  test("is told to use Chrome or Edge, and gets no flash button", async ({
    page,
  }) => {
    await useBoard(page, { webSerial: false });
    await page.goto("/flash");
    const gate = page.getByTestId("flash-unsupported");
    await expect(gate).toHaveAttribute("data-reason", "no-web-serial");
    await expect(gate).toContainText("Firefox does not support Web Serial");
    await expect(page.getByTestId("firmware-version")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Connect", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Flash", exact: true }),
    ).toHaveCount(0);
  });
});

test.describe("a phone", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
  });
  test("is told flashing needs a computer", async ({ page }) => {
    await useBoard(page, { webSerial: false });
    await page.goto("/flash");
    await expect(page.getByTestId("flash-unsupported")).toHaveAttribute(
      "data-reason",
      "mobile",
    );
  });
});
