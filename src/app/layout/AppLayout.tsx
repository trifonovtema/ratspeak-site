import { Suspense, type ReactNode } from "react";

import { AppFooter } from "@/widgets/AppFooter";
import { AppHeader } from "@/widgets/AppHeader";
import { useTranslation } from "@/shared/config/i18n";

import { LeaveGuard } from "./LeaveGuard.tsx";

export const AppLayout = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-background p-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        {t("app.skipToContent")}
      </a>
      <AppHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 outline-none sm:py-12"
      >
        <Suspense
          fallback={
            <p className="text-muted-foreground">{t("common.loading")}</p>
          }
        >
          {children}
        </Suspense>
      </main>
      <AppFooter />
      <LeaveGuard />
    </div>
  );
};
