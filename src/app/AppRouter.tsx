import { createBrowserRouter } from "react-router-dom";

import { DownloadsPage } from "@/pages/DownloadsPage";
import { FlashPage } from "@/pages/FlashPage";
import { HelpPage } from "@/pages/HelpPage";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { AppRoutes, RoutePaths } from "@/shared/config/routes.ts";

import { AppLayout } from "./layout/AppLayout.tsx";

/** A data router: only it lets the layout hold navigation during a flash (useBlocker). */
export const createAppRouter = () =>
  createBrowserRouter([
    {
      element: <AppLayout />,
      children: [
        { index: true, element: <HomePage /> },
        { path: RoutePaths[AppRoutes.FLASH], element: <FlashPage /> },
        { path: RoutePaths[AppRoutes.DOWNLOADS], element: <DownloadsPage /> },
        { path: RoutePaths[AppRoutes.HELP], element: <HelpPage /> },
        { path: RoutePaths[AppRoutes.NOT_FOUND], element: <NotFoundPage /> },
      ],
    },
  ]);
