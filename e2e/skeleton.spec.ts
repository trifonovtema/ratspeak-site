import { expect, test, type Browser, type Locator } from "@playwright/test";

/*
 * index.html paints the header's shape and a few blocks before any script
 * runs; React replaces it. The header must not change size on the swap.
 */

const open = async (
  browser: Browser,
  options: Parameters<Browser["newContext"]>[0],
) => {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto("/");
  return { context, page };
};

const height = (locator: Locator) =>
  locator.evaluate((element: HTMLElement) => element.offsetHeight);

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 800 }],
  ["phone", { width: 375, height: 812 }],
] as const) {
  test(`the first paint has the header's size (${name})`, async ({
    browser,
  }) => {
    const before = await open(browser, {
      viewport,
      locale: "ru-RU",
      javaScriptEnabled: false,
    });
    const skeleton = before.page.locator(".sk");
    await expect(skeleton).toBeVisible();
    await expect(skeleton).toHaveAttribute("aria-hidden", "true");
    await expect(skeleton).toHaveText("Ratspeak LoRa");
    const skeletonHeader = await height(before.page.locator(".sk-h"));
    await before.context.close();

    const after = await open(browser, { viewport, locale: "ru-RU" });
    await expect(after.page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(after.page.locator(".sk")).toHaveCount(0);
    expect(await height(after.page.getByRole("banner"))).toBe(skeletonHeader);
    await after.context.close();
  });
}

test("the placeholder blocks hold still for reduced motion", async ({
  browser,
}) => {
  const { context, page } = await open(browser, {
    javaScriptEnabled: false,
    reducedMotion: "reduce",
  });
  const animation = await page
    .locator(".sk i")
    .first()
    .evaluate((element) => getComputedStyle(element).animationName);
  expect(animation).toBe("none");
  await context.close();
});
