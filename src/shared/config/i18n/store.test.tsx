import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { changeLanguage, useTranslation } from "./store.ts";

const Nav = () => {
  const { t, language } = useTranslation();
  return (
    <p data-language={language}>
      {t("app.nav.downloads")} · {t("common.version", { version: "1.2" })}
    </p>
  );
};

afterEach(async () => {
  await changeLanguage("en");
});

describe("i18n store", () => {
  it("starts in the language the setup loaded, with <html lang>", () => {
    render(<Nav />);
    expect(screen.getByText("Downloads · Version 1.2")).toHaveAttribute(
      "data-language",
      "en",
    );
    expect(document.documentElement.lang).toBe("en");
  });

  it("switches the page and <html lang> once the other language loads", async () => {
    render(<Nav />);
    await act(() => changeLanguage("ru"));
    expect(screen.getByText("Загрузки · Версия 1.2")).toHaveAttribute(
      "data-language",
      "ru",
    );
    expect(document.documentElement.lang).toBe("ru");

    await act(() => changeLanguage("en"));
    expect(screen.getByText("Downloads · Version 1.2")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("lets the last click win when two switches overlap", async () => {
    render(<Nav />);
    await act(() =>
      Promise.all([changeLanguage("ru"), changeLanguage("en")]).then(
        () => undefined,
      ),
    );
    expect(screen.getByText("Downloads · Version 1.2")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("gives a new t() for a new language, so memoised parts rerender", async () => {
    const seen: unknown[] = [];
    const Probe = () => {
      seen.push(useTranslation().t);
      return null;
    };
    render(<Probe />);
    await act(() => changeLanguage("ru"));
    expect(new Set(seen).size).toBe(2);
  });
});
