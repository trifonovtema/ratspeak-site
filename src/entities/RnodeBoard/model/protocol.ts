/*
 * RNode KISS commands the site uses (RNode_Firmware/Framing.h), with the
 * same values as the firmware fork's ratspeak/tools/rnode_kiss.py.
 */
export const CMD_FREQUENCY = 0x01;
export const CMD_BANDWIDTH = 0x02;
export const CMD_TXPOWER = 0x03;
export const CMD_SF = 0x04;
export const CMD_CR = 0x05;
export const CMD_RADIO_STATE = 0x06;
export const CMD_DETECT = 0x08;
export const CMD_LEAVE = 0x0a;
export const CMD_BOARD = 0x47;
export const CMD_PLATFORM = 0x48;
export const CMD_FW_VERSION = 0x50;
export const CMD_ROM_READ = 0x51;
export const CMD_ROM_WRITE = 0x52;
export const CMD_CONF_SAVE = 0x53;
export const CMD_RESET = 0x55;
export const CMD_FW_HASH = 0x58;
export const CMD_HASHES = 0x60;
export const CMD_ERROR = 0x90;
/** Board settings (Framing.h): each takes effect and is stored at once. */
export const CMD_DISP_INT = 0x45;
export const CMD_BT_CTRL = 0x46;
export const CMD_BT_PIN = 0x62;
export const CMD_DISP_BLNK = 0x64;
export const CMD_DISP_ROT = 0x67;
export const CMD_DIS_IA = 0x69;
export const CMD_WIFI_MODE = 0x6a;
export const CMD_WIFI_SSID = 0x6b;
export const CMD_WIFI_PSK = 0x6c;
export const CMD_CFG_READ = 0x6d;
export const CMD_WIFI_CHN = 0x6e;
/** The static IPv4 address, netmask, gateway and DNS server: 4 bytes each. */
export const CMD_WIFI_IP = 0x84;
export const CMD_WIFI_NM = 0x85;
export const CMD_WIFI_GW = 0x8c;
export const CMD_WIFI_DNS = 0x8d;
export const CMD_BT_UNPAIR = 0x70;
/**
 * Our firmware fork only: answers with its build as ASCII, e.g.
 * "1.86-tema.1" (rnode-urns ratspeak/README.md, "Protocol:
 * CMD_FORK_VERSION"). Upstream firmware stays silent.
 */
export const CMD_FORK_VERSION = 0xef;
/**
 * Our firmware fork only, from 1.86-tema.2: reads and
 * changes the settings otherwise only the board's menu sets (rnode-urns
 * RNode_Firmware/ForkSettings.h). Older firmware stays silent.
 */
export const CMD_FORK_SETTINGS = 0xee;
export const FORK_SETTINGS_READ = 0x00;
export const FORK_SETTINGS_WRITE = 0x01;
/** Run a menu action, and read what the menu only shows. */
export const FORK_SETTINGS_ACTION = 0x02;
export const FORK_SETTINGS_STATUS = 0x03;

export const DETECT_REQ = 0x73;
export const DETECT_RESP = 0x46;
/** CMD_LEAVE's payload: the host is gone (clears the link state DETECT set). */
export const LEAVE_BYTE = 0xff;
export const RESET_BYTE = 0xf8;
export const RADIO_ON = 0x01;
export const ERROR_EEPROM_LOCKED = 0x03;
/** CMD_BT_CTRL payloads. */
export const BT_OFF = 0x00;
export const BT_ON = 0x01;
export const BT_PAIR = 0x02;
/** CMD_BT_UNPAIR's payload: forget every bonded phone. */
export const BT_UNPAIR_ALL = 0x01;

/** Board models (Boards.h): the V4 builds report one of these. */
export const BOARD_HELTEC32_V4 = 0x3f;
export const BOARD_HELTEC32_V4_R8 = 0xf8;
export const PLATFORM_ESP32 = 0x80;

/** The radio queries: a zero frequency/bandwidth or 0xFF asks without changing. */
export const QUERY_BYTE = 0xff;

/** CMD_HASHES selectors. */
export const HASH_TARGET = 0x01;
export const HASH_RUNNING = 0x02;
