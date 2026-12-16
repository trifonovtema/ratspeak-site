export const AppRoutes = {
  HOME: "home",
  FLASH: "flash",
  DOWNLOADS: "downloads",
  NETWORK: "network",
  HELP: "help",
  NOT_FOUND: "notFound",
} as const;

export type AppRoute = (typeof AppRoutes)[keyof typeof AppRoutes];

export const RoutePaths: Record<AppRoute, string> = {
  home: "/",
  flash: "/flash",
  downloads: "/downloads",
  network: "/network",
  help: "/help",
  notFound: "*",
};
