import { readFileSync } from "node:fs";

import {
  expect,
  test,
  type Browser,
  type BrowserContextOptions,
  type Locator,
  type Page,
} from "@playwright/test";

/*
 * index.html paints the header's shape and a few blocks before the app's
 * scripts run; React replaces it. The header must not change size on the
 * swap, in either language, on any width.
 */

const MAIN_CHUNK = /\/assets\/index-[\w-]+\.js$/;

/** The page as first painted: the app's main chunk never arrives. */
const openSkeleton = async (
  browser: Browser,
  options: BrowserContextOptions,
) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.route(MAIN_CHUNK, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".sk")).toBeVisible();
  return { context, page };
};

const openApp = async (browser: Browser, options: BrowserContextOptions) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return { context, page };
};

const height = (locator: Locator) =>
  locator.evaluate((element: HTMLElement) => element.offsetHeight);

const WIDTHS = [1280, 412, 393, 375, 360, 320];

for (const locale of ["en-US", "ru-RU"]) {
  for (const width of WIDTHS) {
    test(`the first paint has the header's size (${locale}, ${width} px)`, async ({
      browser,
    }) => {
      const options = { viewport: { width, height: 800 }, locale };
      const before = await openSkeleton(browser, options);
      const skeleton = before.page.locator(".sk");
      await expect(skeleton).toHaveAttribute("aria-hidden", "true");
      await expect(skeleton).toHaveText("Ratspeak LoRa");
      await expect(before.page.locator("html")).toHaveAttribute(
        "lang",
        locale.slice(0, 2),
      );
      const skeletonHeader = await height(before.page.locator(".sk-h"));
      await before.context.close();

      const after = await openApp(browser, options);
      await expect(after.page.locator(".sk")).toHaveCount(0);
      expect(await height(after.page.getByRole("banner"))).toBe(skeletonHeader);
      await after.context.close();
    });
  }
}

test("the first paint follows the saved language over the browser's", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "en-US" });
  await context.addInitScript(() =>
    localStorage.setItem("ratspeak-site.language", "ru"),
  );
  const page = await context.newPage();
  await page.route(MAIN_CHUNK, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await context.close();
});

/** The production CSP, as nginx sends it (docker/security-headers.inc). */
const productionCsp = () =>
  /Content-Security-Policy "([^"]+)"/.exec(
    readFileSync(
      new URL("../docker/security-headers.inc", import.meta.url),
      "utf8",
    ),
  )![1];

const serveWithCsp = async (page: Page) => {
  const csp = productionCsp();
  await page.route(
    (url) => !url.pathname.includes("."),
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": csp },
      });
    },
  );
};

test("the production CSP lets the language script and the app run", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "ru-RU" });
  const page = await context.newPage();
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text()))
      violations.push(message.text());
  });
  await serveWithCsp(page);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Загрузки" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  expect(violations).toEqual([]);
  await context.close();
});

test("the placeholder blocks hold still for reduced motion", async ({
  browser,
}) => {
  const { context, page } = await openSkeleton(browser, {
    reducedMotion: "reduce",
  });
  const animation = await page
    .locator(".sk i")
    .first()
    .evaluate((element) => getComputedStyle(element).animationName);
  expect(animation).toBe("none");
  await context.close();
});
