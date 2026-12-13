import type { ReactNode } from "react";

import { BusyProvider } from "@/shared/lib/busy";
import { DevicesProvider, type Devices } from "@/shared/lib/device";

export const AppProviders = ({
  devices,
  children,
}: {
  devices: Devices;
  children: ReactNode;
}) => (
  <DevicesProvider devices={devices}>
    <BusyProvider>{children}</BusyProvider>
  </DevicesProvider>
);
