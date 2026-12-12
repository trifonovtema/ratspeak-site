import type { FirmwareFile, FirmwareRelease } from "@/entities/Release";

/**
 * "update" is the fork's `make rs-flash`: bootloader, partition table, boot
 * selector and app are written over what is there, without erasing, so the
 * board keeps its settings (EEPROM) and Bluetooth pairings. All four, not
 * the app alone: boot_app0 resets the OTA selector to app0, or a board that
 * last booted app1 after a network update would keep running the old app.
 *
 * "fresh" is `make rs-bootstrap`: erase the whole flash first. Settings,
 * pairings, the node's identity and messages, and the device info are gone;
 * the device info is written again (without rnodeconf's signature). Then
 * the standard radio settings are applied, the radio is checked to start,
 * and they are saved (`make rs-radio`): a fresh board is ready for the
 * network. An update keeps whatever radio settings the board has saved.
 */
export type FlashMode = "update" | "fresh";

export type FlashStepId =
  | "download"
  | "connect"
  | "erase"
  | "write"
  | "restart"
  | "deviceInfo"
  | "firmwareHash"
  | "radio";

export interface FlashPlan {
  mode: FlashMode;
  eraseAll: boolean;
  /** In flash order (by offset), as flash.sh passes them to esptool. */
  images: FirmwareFile[];
  steps: FlashStepId[];
}

export const buildFlashPlan = (
  firmware: FirmwareRelease,
  mode: FlashMode,
): FlashPlan => {
  const eraseAll = mode === "fresh";
  const steps: FlashStepId[] = [
    "download",
    "connect",
    ...(eraseAll ? (["erase"] as const) : []),
    "write",
    "restart",
    "deviceInfo",
    "firmwareHash",
    ...(eraseAll ? (["radio"] as const) : []),
  ];
  return {
    mode,
    eraseAll,
    images: [...firmware.files].sort((a, b) => a.offset - b.offset),
    steps,
  };
};
