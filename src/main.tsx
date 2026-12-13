import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";

import { createAppRouter } from "@/app/AppRouter.tsx";
import { AppProviders } from "@/app/providers/AppProviders.tsx";
import { createDevices } from "@/app/providers/createDevices.ts";
import "@/app/styles/index.css";
import {
  detectLanguage,
  initI18n,
  readSavedLanguage,
} from "@/shared/config/i18n";

const start = async () => {
  const language = detectLanguage(readSavedLanguage(), navigator.languages);
  const [devices] = await Promise.all([createDevices(), initI18n(language)]);
  const router = createAppRouter();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AppProviders devices={devices}>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
};

void start();
