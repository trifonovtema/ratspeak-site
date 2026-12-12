import type { ReactNode } from "react";
import { BrowserRouter } from "react-router-dom";

import { DevicesProvider, type Devices } from "@/shared/lib/device";

export const AppProviders = ({
  devices,
  children,
}: {
  devices: Devices;
  children: ReactNode;
}) => (
  <BrowserRouter>
    <DevicesProvider devices={devices}>{children}</DevicesProvider>
  </BrowserRouter>
);
