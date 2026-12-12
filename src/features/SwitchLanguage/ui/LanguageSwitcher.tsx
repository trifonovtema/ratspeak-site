import { useTranslation } from "react-i18next";

import { LANGUAGES, saveLanguage, type Language } from "@/shared/config/i18n";
import { cn } from "@/shared/lib/utils.ts";

/** Two-button toggle; the choice is remembered on this device. */
export const LanguageSwitcher = () => {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage as Language;

  const choose = (language: Language) => {
    saveLanguage(language);
    void i18n.changeLanguage(language);
  };

  return (
    <div
      role="group"
      aria-label={t("app.language.label")}
      className="inline-flex rounded-md border p-0.5"
    >
      {LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={current === language}
          title={t(`app.language.${language}`)}
          onClick={() => choose(language)}
          className={cn(
            "min-w-10 cursor-pointer rounded px-2 py-1 text-xs font-semibold uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring",
            current === language
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
          )}
        >
          {language}
        </button>
      ))}
    </div>
  );
};
