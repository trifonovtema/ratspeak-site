import { expect, test } from "@playwright/test";

import { useBoard } from "./support.ts";

const CODE_PREFIX = "ratspeak://setup?v=1&d=";

test.beforeEach(async ({ page }) => {
  await useBoard(page);
});

test("the network page shares the setup code and says what it holds", async ({
  page,
  context,
}) => {
  await page.goto("/network");
  await expect(page).toHaveTitle("Join the network · Ratspeak LoRa");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Join the network",
  );

  const code = page.getByTestId("network-code");
  const qr = code.getByRole("img", { name: "Ratspeak setup QR code" });
  await expect(qr).toHaveAttribute("src", /^data:image\/svg\+xml;base64,/);
  expect(
    await qr.evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  const open = code.getByRole("link", { name: "Open in Ratspeak" });
  await expect(open).toHaveAttribute(
    "href",
    new RegExp(`^${CODE_PREFIX.replace(/[?.]/g, "\\$&")}`),
  );
  await expect(code.getByRole("link", { name: "Save QR" })).toHaveAttribute(
    "download",
    "ratspeak-setup.png",
  );

  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await code.getByRole("button", { name: "Copy link" }).click();
  await expect(code.getByRole("button", { name: "Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await open.getAttribute("href"),
  );

  // Read from the code itself: what the app will offer to apply.
  const contents = page.getByTestId("network-contents");
  await expect(contents).toContainText("Server “tema”");
  await expect(contents).toContainText("89.127.217.182:4242");
  await expect(contents).toContainText("Offline Inbox “Family Mail”");
  await expect(contents).toContainText("c8ec02c49bf07cfb0d1c7e110392c872");
  await expect(contents).toContainText("Keep trying to send: on");
  await expect(contents).toContainText("Map page: on");
  await expect(page.getByTestId("network-privacy")).toContainText(
    "no keys, passwords or messages",
  );
  await contents.getByText("Everything in this code").click();
  await expect(contents.locator("pre")).toContainText('"h": "89.127.217.182"');

  await expect(
    page.getByRole("region", { name: "How to apply it" }),
  ).toContainText("Settings → Network → Set up from a code");
});

test("the nav, home and downloads lead to the network page", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("link", { name: /^Join the network with one code/ })
    .click();
  await expect(page).toHaveURL(/\/network$/);
  await page.goto("/downloads");
  await page
    .getByTestId("downloads-join")
    .getByRole("link", { name: "Join the network" })
    .click();
  await expect(page).toHaveURL(/\/network$/);
  await page.getByRole("button", { name: "ru", exact: true }).click();
  await expect(
    page
      .getByRole("navigation")
      .getByRole("link", { name: "Подключиться к сети" }),
  ).toBeVisible();
  await expect(page.getByTestId("network-contents")).toContainText(
    "Сервер «tema»",
  );
  await page.getByRole("button", { name: "en", exact: true }).click();
});
