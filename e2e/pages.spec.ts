import { expect, test } from "@playwright/test";

import { useBoard } from "./support.ts";

test.beforeEach(async ({ page }) => {
  await useBoard(page);
});

test("home says it is an unofficial build and leads to flashing", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("home-unofficial")).toContainText(
    "not the official Reticulum, Ratspeak or URNS project",
  );
  await expect(page.getByTestId("unofficial-notice")).toContainText(
    "based on Reticulum, Ratspeak and URNS",
  );
  await page.getByRole("link", { name: "Flash a board" }).first().click();
  await expect(page).toHaveURL(/\/flash$/);
  await expect(page).toHaveTitle("Flash a Heltec V4 board · Ratspeak LoRa");
});

test("switches to Russian and remembers it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "ru", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("link", { name: "Загрузки" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Загрузки" })).toBeVisible();
  await page.getByRole("button", { name: "en", exact: true }).click();
  await expect(page.getByRole("link", { name: "Downloads" })).toBeVisible();
});

test("fetches the dictionaries alongside the main chunk, not after it", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script")
      requested.push(new URL(request.url()).pathname);
  });
  const fetched = (language: string) =>
    requested.filter((path) =>
      new RegExp(`/assets/${language}-[\\w-]+\\.js$`).test(path),
    ).length;
  // The main chunk is held until both dictionaries have been asked for:
  // only the preload links in index.html can ask for them that early.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/assets\/index-[\w-]+\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect.poll(() => fetched("en") + fetched("ru")).toBe(2);
  release();
  await expect(page.getByRole("link", { name: "Downloads" })).toBeVisible();
  // The switch runs the preloaded dictionary: nothing is fetched again.
  await page.getByRole("button", { name: "ru", exact: true }).click();
  await expect(page.getByRole("link", { name: "Загрузки" })).toBeVisible();
  expect(fetched("en")).toBe(1);
  expect(fetched("ru")).toBe(1);
});

test.describe("in a Russian browser", () => {
  test.use({ locale: "ru-RU" });
  test("opens in Russian", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await expect(
      page.getByRole("link", { name: "Прошивка платы" }),
    ).toBeVisible();
  });
});

test("downloads come from the site, with GitHub as a mirror", async ({
  page,
  request,
}) => {
  await page.goto("/downloads");
  // Our build versions: the firmware's and the apps'.
  await expect(page.getByTestId("downloads-firmware-version")).toContainText(
    "firmware 1.86-tema.2",
  );
  const android = page.getByTestId("download-android");
  await expect(android).toContainText("Version 1.1.1-tema.1");
  await expect(
    android.getByRole("link", { name: "Download APK" }),
  ).toHaveAttribute(
    "href",
    /^http:\/\/localhost:\d+\/files\/v0\.0\.0-fixture\/Tema-Ratspeak-1\.1\.1-tema\.1\.apk$/,
  );
  await expect(
    android.getByRole("link", { name: "Mirror: GitHub" }),
  ).toHaveAttribute(
    "href",
    "https://github.com/trifonovtema/ratspeak-site/releases/download/v0.0.0-fixture/Tema-Ratspeak-1.1.1-tema.1.apk",
  );
  await expect(android).toContainText("Install unknown apps");
  const mac = page.getByTestId("download-macos");
  await expect(
    mac.getByRole("link", { name: "Download for Mac" }),
  ).toHaveAttribute(
    "href",
    /\/files\/v0\.0\.0-fixture\/Tema-Ratspeak-1\.1\.1-tema\.1-macos-debug\.zip$/,
  );
  await expect(mac).toContainText("Open Anyway");
  await expect(mac).toContainText("test build");
  await expect(page.getByTestId("download-ios")).toContainText("TestFlight");
  await expect(
    page
      .getByTestId("download-source")
      .getByRole("link", { name: "Download source" }),
  ).toHaveAttribute(
    "href",
    /\/files\/v0\.0\.0-fixture\/rnode-urns-804fed3-source\.tar\.gz$/,
  );
  const license = page
    .getByTestId("download-license")
    .getByRole("link", { name: "Read the license" });
  await expect(license).toHaveAttribute(
    "href",
    /\/files\/v0\.0\.0-fixture\/Ratspeak-LICENSE\.txt$/,
  );
  const served = await request.get(
    "/files/v0.0.0-fixture/Ratspeak-LICENSE.txt",
  );
  expect(await served.text()).toContain("Fixture license text");
});

test("help answers open and close", async ({ page }) => {
  await page.goto("/help");
  const question = page.getByRole("button", {
    name: "What is the firmware hash?",
  });
  await question.click();
  await expect(
    page.getByText("At every start the firmware checks itself"),
  ).toBeVisible();
});

test("the nav marks the current page, and Back and Forward follow", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await nav.getByRole("link", { name: "Help" }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page).toHaveTitle("Help · Ratspeak LoRa");
  await expect(nav.getByRole("link", { name: "Help" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(nav.getByRole("link", { name: "Home" })).not.toHaveAttribute(
    "aria-current",
  );
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Messages over LoRa radio",
  );
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Help");
});

test("the current page stays on screen until the next one has loaded", async ({
  page,
}) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/HelpPage-[\w-]+\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Messages over LoRa radio",
  );
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Help" })
    .click();
  await expect(page).toHaveURL(/\/help$/);
  await page.waitForTimeout(300);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Messages over LoRa radio",
  );
  await expect(page.getByText("Loading…")).toBeHidden();
  release();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Help");
});

test("a page whose code will not load says so, and the site goes on", async ({
  page,
}) => {
  await page.route(/\/assets\/HelpPage-[\w-]+\.js$/, (route) => route.abort());
  await page.goto("/help");
  const failed = page.getByTestId("page-failed");
  await expect(failed).toContainText("This page could not be shown");
  await expect(
    failed.getByRole("button", { name: "Reload the page" }),
  ).toBeVisible();
  await expect(page).toHaveTitle(
    "This page could not be shown · Ratspeak LoRa",
  );
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Messages over LoRa radio",
  );
});

test("an address with a trailing slash shows its page", async ({ page }) => {
  await page.goto("/downloads/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Downloads");
});

test("unknown addresses show a page, not an error", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);
});
