// Official Bluetooth SIG 16-bit UUIDs normalized to 128-bit lowercase strings.
// No vendor-specific UUIDs or commands are defined here — those must be discovered from the watch.

export const SIG_UUIDS = {
  // Services
  GENERIC_ACCESS: '00001800-0000-1000-8000-00805f9b34fb',
  GENERIC_ATTRIBUTE: '00001801-0000-1000-8000-00805f9b34fb',
  CURRENT_TIME: '00001805-0000-1000-8000-00805f9b34fb',
  DEVICE_INFORMATION: '0000180a-0000-1000-8000-00805f9b34fb',
  HEART_RATE: '0000180d-0000-1000-8000-00805f9b34fb',
  BATTERY_SERVICE: '0000180f-0000-1000-8000-00805f9b34fb',

  // Characteristics
  DEVICE_NAME: '00002a00-0000-1000-8000-00805f9b34fb',
  BATTERY_LEVEL: '00002a19-0000-1000-8000-00805f9b34fb',
  MODEL_NUMBER: '00002a24-0000-1000-8000-00805f9b34fb',
  SERIAL_NUMBER: '00002a25-0000-1000-8000-00805f9b34fb',
  FIRMWARE_REVISION: '00002a26-0000-1000-8000-00805f9b34fb',
  HARDWARE_REVISION: '00002a27-0000-1000-8000-00805f9b34fb',
  SOFTWARE_REVISION: '00002a28-0000-1000-8000-00805f9b34fb',
  MANUFACTURER_NAME: '00002a29-0000-1000-8000-00805f9b34fb',
  CURRENT_TIME_CHAR: '00002a2b-0000-1000-8000-00805f9b34fb',
  HEART_RATE_MEASUREMENT: '00002a37-0000-1000-8000-00805f9b34fb',
} as const;

// Nordic UART Service (NUS) used by LY736D / LJ736 / HiWatch Plus watches
export const NORDIC_UART_UUIDS = {
  SERVICE: '6e400001-b5a3-f393-e0a9-e50e24dcca9d',
  TX_WRITE: '6e400002-b5a3-f393-e0a9-e50e24dcca9d',
  RX_NOTIFY: '6e400003-b5a3-f393-e0a9-e50e24dcca9d',
  EXTRA_6E400004: '6e400004-b5a3-f393-e0a9-e50e24dcca9d',
} as const;

const KNOWN_SIG_LABELS: Record<string, string> = {
  [SIG_UUIDS.GENERIC_ACCESS]: 'Generic Access',
  [SIG_UUIDS.GENERIC_ATTRIBUTE]: 'Generic Attribute',
  [SIG_UUIDS.CURRENT_TIME]: 'Current Time Service',
  [SIG_UUIDS.DEVICE_INFORMATION]: 'Device Information',
  [SIG_UUIDS.HEART_RATE]: 'Heart Rate',
  [SIG_UUIDS.BATTERY_SERVICE]: 'Battery Service',
  [SIG_UUIDS.DEVICE_NAME]: 'Device Name',
  [SIG_UUIDS.BATTERY_LEVEL]: 'Battery Level',
  [SIG_UUIDS.MODEL_NUMBER]: 'Model Number',
  [SIG_UUIDS.SERIAL_NUMBER]: 'Serial Number',
  [SIG_UUIDS.FIRMWARE_REVISION]: 'Firmware Revision',
  [SIG_UUIDS.HARDWARE_REVISION]: 'Hardware Revision',
  [SIG_UUIDS.SOFTWARE_REVISION]: 'Software Revision',
  [SIG_UUIDS.MANUFACTURER_NAME]: 'Manufacturer Name',
  [SIG_UUIDS.CURRENT_TIME_CHAR]: 'Current Time',
  [SIG_UUIDS.HEART_RATE_MEASUREMENT]: 'Heart Rate Measurement',
  [NORDIC_UART_UUIDS.SERVICE]: 'Nordic UART',
  [NORDIC_UART_UUIDS.TX_WRITE]: 'Nordic UART TX (Write)',
  [NORDIC_UART_UUIDS.RX_NOTIFY]: 'Nordic UART RX (Notify)',
  [NORDIC_UART_UUIDS.EXTRA_6E400004]: 'Nordic UART Char (6e400004)',
};

export function getUuidLabel(uuid: string): string | null {
  return KNOWN_SIG_LABELS[uuid.toLowerCase()] ?? null;
}

export function shortUuid(uuid: string): string {
  const lower = uuid.toLowerCase();
  if (lower.startsWith('0000') && lower.endsWith('-0000-1000-8000-00805f9b34fb')) {
    return `0x${lower.slice(4, 8).toUpperCase()}`;
  }
  return lower;
}

export interface FormattedBytes {
  hex: string;
  ascii: string;
  decimal: string;
  bytes: number[];
}

export function formatBytes(data: DataView | Uint8Array): FormattedBytes {
  const arr =
    data instanceof Uint8Array
      ? data
      : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

  const bytes = Array.from(arr);
  const hex = bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
  const ascii = bytes
    .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
    .join('');
  const decimal = bytes.join(' ');

  return { hex, ascii, decimal, bytes };
}

export function parseHexInput(input: string): { bytes: Uint8Array | null; error: string | null } {
  const cleaned = input
    .trim()
    .replace(/0x/gi, '')
    .replace(/[,;:\-\s]+/g, ' ')
    .trim();

  if (!cleaned) {
    return { bytes: null, error: 'Enter at least one HEX byte (example: 09 0E 1E 00).' };
  }

  // Allow either space-separated bytes ("09 0E") or continuous hex ("090E")
  const tokens = cleaned.includes(' ')
    ? cleaned.split(' ')
    : cleaned.match(/.{1,2}/g) ?? [];

  const parsed: number[] = [];
  for (const token of tokens) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(token)) {
      return { bytes: null, error: `Invalid HEX byte "${token}". Use 00-FF.` };
    }
    parsed.push(parseInt(token, 16));
  }

  return { bytes: new Uint8Array(parsed), error: null };
}

export function decodeBatteryLevel(dv: DataView): number | null {
  if (dv.byteLength < 1) return null;
  const val = dv.getUint8(0);
  return val <= 100 ? val : null;
}

export function decodeUtf8(dv: DataView): string {
  const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/\0+$/, '').trim();
}

export function decodeHeartRate(dv: DataView): number | null {
  if (dv.byteLength < 2) return null;
  const flags = dv.getUint8(0);
  const is16Bit = (flags & 0x01) !== 0;
  if (is16Bit) {
    return dv.byteLength >= 3 ? dv.getUint16(1, true) : null;
  }
  return dv.getUint8(1);
}

// Standard Bluetooth SIG Current Time Service (0x2A2B) 10-byte payload
export function encodeCurrentTime(date: Date): Uint8Array {
  const buf = new ArrayBuffer(10);
  const dv = new DataView(buf);
  dv.setUint16(0, date.getFullYear(), true);
  dv.setUint8(2, date.getMonth() + 1);
  dv.setUint8(3, date.getDate());
  dv.setUint8(4, date.getHours());
  dv.setUint8(5, date.getMinutes());
  dv.setUint8(6, date.getSeconds());
  // Day of week: 1=Monday .. 7=Sunday in BLE CTS
  const jsDay = date.getDay();
  dv.setUint8(7, jsDay === 0 ? 7 : jsDay);
  dv.setUint8(8, Math.floor((date.getMilliseconds() / 1000) * 256));
  dv.setUint8(9, 0x01); // Manual time update
  return new Uint8Array(buf);
}

// Confirmed LY736D / LJ736 / HiWatch Plus protocol helpers
// Source: https://github.com/mehranshahmiri/openwatch-LY736D (Protocol.kt)
function buildLy736dPacket(cmd: number, key: number, payload: Uint8Array): Uint8Array {
  const totalLen = 8 + payload.length;
  const pkt = new Uint8Array(totalLen);
  const lengthField = totalLen - 3;
  pkt[0] = 0xcd;
  pkt[1] = (lengthField >> 8) & 0xff;
  pkt[2] = lengthField & 0xff;
  pkt[3] = cmd & 0xff;
  pkt[4] = 0x01;
  pkt[5] = key & 0xff;
  pkt[6] = (payload.length >> 8) & 0xff;
  pkt[7] = payload.length & 0xff;
  pkt.set(payload, 8);
  return pkt;
}

export function encodeLy736dPair(): Uint8Array {
  return new Uint8Array([0xcd, 0x00, 0x06, 0x12, 0x01, 0x0a, 0x00, 0x01, 0x02]);
}

export function encodeLy736dBind(): Uint8Array {
  return new Uint8Array([0xcd, 0x00, 0x02, 0x13, 0x01]);
}

export function encodeLy736dTime(date: Date = new Date(), use12Hour = false): Uint8Array {
  const second = date.getSeconds();
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const rawHour = date.getHours();
  const hour = use12Hour ? rawHour % 12 || 12 : rawHour;
  const minute = date.getMinutes();
  const value =
    (second |
      ((year - 2000) << 26) |
      (month << 22) |
      (day << 17) |
      (hour << 12) |
      (minute << 6)) >>>
    0;
  const payload = new Uint8Array([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
  ]);
  return buildLy736dPacket(0x12, 0x01, payload);
}

export function encodeLy736dNotification(text: string, iconCode = 1): Uint8Array {
  const body = new TextEncoder().encode(text);
  const payload = new Uint8Array(3 + body.length);
  payload[0] = iconCode & 0xff;
  payload[1] = 0x00;
  payload[2] = 0x00;
  payload.set(body, 3);
  return buildLy736dPacket(0x12, 0x12, payload);
}

export function encodeLy736dFindWatch(enable = true): Uint8Array {
  return new Uint8Array([
    0xcd,
    0x00,
    0x06,
    0x12,
    0x01,
    0x0b,
    0x00,
    0x01,
    enable ? 0x01 : 0x00,
  ]);
}

// Read Dial Info (cmd 0x20) from OpenWatch README
export function encodeLy736dDialInfo(): Uint8Array {
  return new Uint8Array([0xcd, 0x00, 0x05, 0x20, 0x01, 0x02, 0x00, 0x00]);
}

// Candidate cmd 0x12 key/value probe: CD 00 06 12 01 <KEY> 00 01 <VALUE>
export function encodeLy736dCmd12Key(key: number, value: number): Uint8Array {
  return new Uint8Array([0xcd, 0x00, 0x06, 0x12, 0x01, key & 0xff, 0x00, 0x01, value & 0xff]);
}

export const CANDIDATE_TIME_FORMAT_KEYS = [
  0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09,
  0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11, 0x13, 0x14, 0x15,
] as const;

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

// Protocol Map persistence (discovered services + user-mapped commands)
export type CommandSlotKey =
  | 'timeSync'
  | 'timeFormat12h'
  | 'timeFormat24h'
  | 'findWatch'
  | 'brightness'
  | 'alarm'
  | 'watchFace'
  | 'notification';

export const COMMAND_SLOT_LABELS: Record<CommandSlotKey, string> = {
  timeSync: 'Sync Time',
  timeFormat12h: 'Time Format 12h',
  timeFormat24h: 'Time Format 24h',
  findWatch: 'Find Watch (Vibrate / Ring)',
  brightness: 'Brightness Control',
  alarm: 'Alarm List / Set',
  watchFace: 'Watch Face Upload',
  notification: 'Send Notification',
};

export interface MappedCommand {
  serviceUuid: string;
  characteristicUuid: string;
  commandHex: string;
  encoder?: 'encodeLy736dTime';
  writeWithoutResponse?: boolean;
  notes?: string;
}

export interface DiscoveredCharSnapshot {
  uuid: string;
  label: string | null;
  properties: string[];
}

export interface DiscoveredServiceSnapshot {
  uuid: string;
  label: string | null;
  characteristics: DiscoveredCharSnapshot[];
}

export interface ProtocolMap {
  deviceName: string;
  deviceId: string;
  updatedAt: string;
  services: DiscoveredServiceSnapshot[];
  commands: Partial<Record<CommandSlotKey, MappedCommand>>;
}

const STORAGE_KEY = 'watch_control_protocol_map_v1';

export function createEmptyProtocolMap(): ProtocolMap {
  return {
    deviceName: '',
    deviceId: '',
    updatedAt: new Date().toISOString(),
    services: [],
    commands: {},
  };
}

export function normalizeProtocolMap(map: ProtocolMap): ProtocolMap {
  const hasNordicTx = map.services.some(
    (s) =>
      s.uuid.toLowerCase() === NORDIC_UART_UUIDS.SERVICE &&
      s.characteristics.some((c) => c.uuid.toLowerCase() === NORDIC_UART_UUIDS.TX_WRITE),
  );

  const commands = { ...map.commands };

  if (hasNordicTx || commands.timeSync?.characteristicUuid.toLowerCase() === NORDIC_UART_UUIDS.TX_WRITE) {
    commands.timeSync = {
      serviceUuid: commands.timeSync?.serviceUuid || NORDIC_UART_UUIDS.SERVICE,
      characteristicUuid: commands.timeSync?.characteristicUuid || NORDIC_UART_UUIDS.TX_WRITE,
      commandHex: '',
      encoder: 'encodeLy736dTime',
      writeWithoutResponse: commands.timeSync?.writeWithoutResponse ?? true,
      notes: 'LY736D Protocol.kt setTime (rebuilt from current time)',
    };
  }

  if (hasNordicTx || commands.findWatch?.characteristicUuid.toLowerCase() === NORDIC_UART_UUIDS.TX_WRITE) {
    const existingHex = commands.findWatch?.commandHex?.trim();
    commands.findWatch = {
      serviceUuid: commands.findWatch?.serviceUuid || NORDIC_UART_UUIDS.SERVICE,
      characteristicUuid: commands.findWatch?.characteristicUuid || NORDIC_UART_UUIDS.TX_WRITE,
      commandHex: existingHex || 'CD 00 06 12 01 0B 00 01 01',
      writeWithoutResponse: true,
      notes: 'LY736D Protocol.kt findWatch',
    };
  }

  if (hasNordicTx || commands.notification?.characteristicUuid.toLowerCase() === NORDIC_UART_UUIDS.TX_WRITE) {
    const existingHex = commands.notification?.commandHex?.trim();
    commands.notification = {
      serviceUuid: commands.notification?.serviceUuid || NORDIC_UART_UUIDS.SERVICE,
      characteristicUuid: commands.notification?.characteristicUuid || NORDIC_UART_UUIDS.TX_WRITE,
      commandHex: existingHex || bytesToHex(encodeLy736dNotification('Test', 1)),
      writeWithoutResponse: commands.notification?.writeWithoutResponse ?? true,
      notes: 'LY736D Protocol.kt pushNotification',
    };
  }

  // Guard: watchFace must never map to 00002a23 (System ID read-only)
  if (commands.watchFace?.characteristicUuid.toLowerCase().startsWith('00002a23')) {
    delete commands.watchFace;
  }

  // Guard: key 0x03 was tested at 15:36 on real hardware and did NOT change the face from 15 to 03
  const normHex = (hex?: string) => (hex ?? '').replace(/\s+/g, '').toUpperCase();
  if (normHex(commands.timeFormat12h?.commandHex) === 'CD0006120103000100') {
    delete commands.timeFormat12h;
  }
  if (normHex(commands.timeFormat24h?.commandHex) === 'CD0006120103000101') {
    delete commands.timeFormat24h;
  }

  return { ...map, commands };
}

export function loadProtocolMap(): ProtocolMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProtocolMap();
    const parsed = JSON.parse(raw) as Partial<ProtocolMap>;
    return normalizeProtocolMap({
      deviceName: parsed.deviceName ?? '',
      deviceId: parsed.deviceId ?? '',
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      services: Array.isArray(parsed.services) ? parsed.services : [],
      commands: parsed.commands && typeof parsed.commands === 'object' ? parsed.commands : {},
    });
  } catch {
    return createEmptyProtocolMap();
  }
}

export function saveProtocolMap(map: ProtocolMap): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...normalizeProtocolMap(map), updatedAt: new Date().toISOString() }, null, 2),
  );
}

export function parseProtocolMapJson(jsonText: string): ProtocolMap {
  const parsed = JSON.parse(jsonText) as Partial<ProtocolMap>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.services)) {
    throw new Error('Invalid protocol map JSON: missing "services" array.');
  }
  return normalizeProtocolMap({
    deviceName: String(parsed.deviceName ?? ''),
    deviceId: String(parsed.deviceId ?? ''),
    updatedAt: String(parsed.updatedAt ?? new Date().toISOString()),
    services: parsed.services,
    commands: parsed.commands && typeof parsed.commands === 'object' ? parsed.commands : {},
  });
}
