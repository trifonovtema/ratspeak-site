import { RadioTowerIcon } from "lucide-react";

import { LanguageSwitcher } from "@/features/SwitchLanguage";
import { useTranslation } from "@/shared/config/i18n";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";
import { Link, NavLink } from "@/shared/lib/router";
import { cn } from "@/shared/lib/utils.ts";

const NAV = [
  [AppRoutes.HOME, "app.nav.home"],
  [AppRoutes.FLASH, "app.nav.flash"],
  [AppRoutes.DOWNLOADS, "app.nav.downloads"],
  [AppRoutes.NETWORK, "app.nav.network"],
  [AppRoutes.HELP, "app.nav.help"],
] as const;

export const AppHeader = () => {
  const { t } = useTranslation();
  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link
          to={RoutePaths[AppRoutes.HOME]}
          className="flex items-center gap-2 rounded font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RadioTowerIcon aria-hidden className="size-5 text-brand" />
          {t("app.name")}
        </Link>
        <div className="ml-auto sm:order-last">
          <LanguageSwitcher />
        </div>
        <nav
          aria-label={t("app.nav.label")}
          className="-mx-2 w-full sm:mx-0 sm:w-auto"
        >
          <ul className="flex flex-wrap gap-x-1">
            {NAV.map(([route, label]) => (
              <li key={route}>
                <NavLink
                  to={RoutePaths[route]}
                  end={route === AppRoutes.HOME}
                  className={({ isActive }) =>
                    cn(
                      "block rounded-md px-2 py-1.5 text-sm whitespace-nowrap outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground",
                    )
                  }
                >
                  {t(label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
};
