import "i18next";

import type { en } from "./locales/en.ts";

/* Translation keys are type-checked: t("missing.key") does not compile. */
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof en };
  }
}
