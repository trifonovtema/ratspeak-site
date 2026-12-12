import { createContext, useContext, type ReactNode } from "react";

import type { Devices } from "./types.ts";

const DevicesContext = createContext<Devices | null>(null);

export const DevicesProvider = ({
  devices,
  children,
}: {
  devices: Devices;
  children: ReactNode;
}) => (
  <DevicesContext.Provider value={devices}>{children}</DevicesContext.Provider>
);

export const useDevices = (): Devices => {
  const devices = useContext(DevicesContext);
  if (!devices) throw new Error("useDevices needs a DevicesProvider");
  return devices;
};
