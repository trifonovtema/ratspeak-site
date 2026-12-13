import type { ReactNode } from "react";

import { BoardLogProvider } from "@/shared/lib/boardLog";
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
    <BusyProvider>
      <BoardLogProvider>{children}</BoardLogProvider>
    </BusyProvider>
  </DevicesProvider>
);
