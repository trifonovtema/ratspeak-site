import { Route, Routes } from "react-router-dom";

import { DownloadsPage } from "@/pages/DownloadsPage";
import { FlashPage } from "@/pages/FlashPage";
import { HelpPage } from "@/pages/HelpPage";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";

import { AppLayout } from "./layout/AppLayout.tsx";

export const AppRouter = () => (
  <Routes>
    <Route element={<AppLayout />}>
      <Route index element={<HomePage />} />
      <Route path={RoutePaths[AppRoutes.FLASH]} element={<FlashPage />} />
      <Route
        path={RoutePaths[AppRoutes.DOWNLOADS]}
        element={<DownloadsPage />}
      />
      <Route path={RoutePaths[AppRoutes.HELP]} element={<HelpPage />} />
      <Route
        path={RoutePaths[AppRoutes.NOT_FOUND]}
        element={<NotFoundPage />}
      />
    </Route>
  </Routes>
);
