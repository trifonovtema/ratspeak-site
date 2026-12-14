import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { initI18n } from "@/shared/config/i18n";

/* Components render English strings in tests unless a test switches. */
await initI18n("en");

afterEach(() => {
  cleanup();
});
