import type { SerialPortInfoLike } from "@/shared/lib/serial";

import type { BoardProbe } from "./probe.ts";

const hex = (value: number, digits: number) =>
  `0x${value.toString(16).padStart(digits, "0")}`;

/** "USB 0x303a:0x1001" (Espressif's own USB), or what Web Serial does not say. */
export const describePort = (info: SerialPortInfoLike): string =>
  info.usbVendorId === undefined
    ? "not a USB port, or the browser gave no USB ids"
    : `USB ${hex(info.usbVendorId, 4)}:${hex(info.usbProductId ?? 0, 4)}`;

/**
 * What a probe found, for the page's log (English, like esptool's lines):
 * every answer, or that there was none. The device serial is left out.
 */
export const describeProbe = (probe: BoardProbe): string[] => {
  if (!probe.answered)
    return [
      "No answer to DETECT: no RNode firmware runs, or an app holds the board over Bluetooth",
    ];
  const lines = ["The board answered DETECT"];
  lines.push(
    probe.firmware
      ? `Firmware (FW_VERSION): ${probe.firmware.version}${probe.firmware.build === null ? "" : `, build ${probe.firmware.build}`}`
      : "Firmware (FW_VERSION): no answer",
  );
  lines.push(
    probe.forkVersion
      ? `Our build (CMD_FORK_VERSION): ${probe.forkVersion}`
      : "Our build (CMD_FORK_VERSION): no fork version (upstream firmware, or ours before tema.1)",
  );
  lines.push(
    probe.boardModel === null
      ? "Board model: no answer"
      : `Board model: ${hex(probe.boardModel, 2)}${probe.isHeltecV4 ? " (Heltec V4)" : " (not a Heltec V4)"}`,
  );
  lines.push(`Running firmware hash: ${probe.runningHash ?? "no answer"}`);
  lines.push(
    `Stored firmware hash: ${
      probe.storedHash === null
        ? "no answer"
        : probe.storedHash === probe.runningHash
          ? "the same (firmware check in place)"
          : probe.storedHash
    }`,
  );
  const info = probe.deviceInfo;
  lines.push(
    info === null
      ? "Device info: no whole answer"
      : info.state === "valid"
        ? `Device info: valid (product ${hex(info.product, 2)}, model ${hex(info.model, 2)}, hardware revision ${info.hwRevision})`
        : info.state === "missing"
          ? "Device info: missing"
          : `Device info: damaged and locked (product ${hex(info.product, 2)}, model ${hex(info.model, 2)})`,
  );
  const radio = probe.radio;
  lines.push(
    radio === null
      ? "Radio: no answer"
      : radio.frequencyHz === 0
        ? "Radio: not set"
        : `Radio: ${radio.frequencyHz} Hz, bandwidth ${radio.bandwidthHz} Hz, SF${radio.spreadingFactor}, CR 4/${radio.codingRate}, ${radio.txPowerDbm} dBm`,
  );
  return lines;
};
