/*
 * The part of Web Serial this site uses. `navigator.serial` and its ports
 * satisfy these interfaces; the simulated board (../fakeBoard) implements
 * them for e2e tests and unit tests.
 */
export interface SerialPortInfoLike {
  usbVendorId?: number;
  usbProductId?: number;
}

export interface SerialPortLike {
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  getInfo(): SerialPortInfoLike;
}

export interface SerialApi {
  requestPort(options?: {
    filters?: SerialPortInfoLike[];
  }): Promise<SerialPortLike>;
  getPorts(): Promise<SerialPortLike[]>;
}

/** Espressif's USB VID: the ESP32-S3's own USB (Heltec V4 has no USB-UART chip). */
export const ESPRESSIF_USB_VENDOR_ID = 0x303a;

/** The port picker was closed without a choice: not an error. */
export const isPortPickerCancelled = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "NotFoundError";
