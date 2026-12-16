import { DownloadsPage } from "@/pages/DownloadsPage";
import { FlashPage } from "@/pages/FlashPage";
import { HelpPage } from "@/pages/HelpPage";
import { HomePage } from "@/pages/HomePage";
import { NetworkPage } from "@/pages/NetworkPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";
import { BrowserRouter, Route, Switch } from "@/shared/lib/router";

import { AppLayout } from "./layout/AppLayout.tsx";

/** The pages by path; anything else is the 404 page. */
export const AppRouter = () => (
  <BrowserRouter>
    <AppLayout>
      <Switch>
        <Route path={RoutePaths[AppRoutes.HOME]}>
          <HomePage />
        </Route>
        <Route path={RoutePaths[AppRoutes.FLASH]}>
          <FlashPage />
        </Route>
        <Route path={RoutePaths[AppRoutes.DOWNLOADS]}>
          <DownloadsPage />
        </Route>
        <Route path={RoutePaths[AppRoutes.NETWORK]}>
          <NetworkPage />
        </Route>
        <Route path={RoutePaths[AppRoutes.HELP]}>
          <HelpPage />
        </Route>
        <Route path={RoutePaths[AppRoutes.NOT_FOUND]}>
          <NotFoundPage />
        </Route>
      </Switch>
    </AppLayout>
  </BrowserRouter>
);
