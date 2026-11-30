import { getUuidLabel, type DiscoveredServiceSnapshot } from './protocol';

export interface DiscoveredCharacteristic {
  uuid: string;
  label: string | null;
  properties: string[];
  characteristic: BluetoothRemoteGATTCharacteristic;
}

export interface DiscoveredService {
  uuid: string;
  label: string | null;
  service: BluetoothRemoteGATTService;
  characteristics: DiscoveredCharacteristic[];
}

export interface BleConnectionResult {
  device: BluetoothDevice;
  server: BluetoothRemoteGATTServer;
  services: DiscoveredService[];
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator && !!navigator.bluetooth;
}

export function getCharacteristicPropertyNames(
  props: BluetoothCharacteristicProperties,
): string[] {
  const list: string[] = [];
  if (props.read) list.push('read');
  if (props.write) list.push('write');
  if (props.writeWithoutResponse) list.push('writeWithoutResponse');
  if (props.notify) list.push('notify');
  if (props.indicate) list.push('indicate');
  if (props.authenticatedSignedWrites) list.push('authenticatedSignedWrites');
  if (props.broadcast) list.push('broadcast');
  return list;
}

export async function connectAndDiscover(
  onStep?: (step: string) => void,
): Promise<BleConnectionResult> {
  if (!isWebBluetoothSupported()) {
    throw new Error(
      'Web Bluetooth not supported in this browser. Use Chrome / Edge on localhost or HTTPS.',
    );
  }

  onStep?.('requestDevice called');
  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: [
      'battery_service',
      'device_information',
      'heart_rate',
      'generic_access',
      'current_time',
      '6e400001-b5a3-f393-e0a9-e50e24dcca9d',
    ],
  });

  const selectedName = device.name || 'Unnamed BLE Device';
  onStep?.(`device selected: ${selectedName}`);

  if (!device.gatt) {
    throw new Error('This Bluetooth device does not support GATT.');
  }

  const server = await device.gatt.connect();
  onStep?.('GATT connected');
  const primaryServices = await server.getPrimaryServices();

  const services: DiscoveredService[] = [];
  for (const service of primaryServices) {
    let chars: BluetoothRemoteGATTCharacteristic[];
    try {
      chars = await service.getCharacteristics();
    } catch {
      chars = [];
    }

    services.push({
      uuid: service.uuid,
      label: getUuidLabel(service.uuid),
      service,
      characteristics: chars.map((char) => ({
        uuid: char.uuid,
        label: getUuidLabel(char.uuid),
        properties: getCharacteristicPropertyNames(char.properties),
        characteristic: char,
      })),
    });
  }

  return { device, server, services };
}

export async function readCharacteristic(
  characteristic: BluetoothRemoteGATTCharacteristic,
): Promise<DataView> {
  return characteristic.readValue();
}

export async function writeCharacteristic(
  characteristic: BluetoothRemoteGATTCharacteristic,
  bytes: Uint8Array,
  withoutResponse?: boolean,
): Promise<void> {
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;

  const preferWithout =
    withoutResponse ??
    (!characteristic.properties.write && characteristic.properties.writeWithoutResponse);

  if (preferWithout && typeof characteristic.writeValueWithoutResponse === 'function') {
    await characteristic.writeValueWithoutResponse(buffer);
    return;
  }

  if (!preferWithout && typeof characteristic.writeValueWithResponse === 'function') {
    await characteristic.writeValueWithResponse(buffer);
    return;
  }

  await characteristic.writeValue(buffer);
}

export async function setCharacteristicNotifications(
  characteristic: BluetoothRemoteGATTCharacteristic,
  enable: boolean,
): Promise<void> {
  if (enable) {
    await characteristic.startNotifications();
  } else {
    await characteristic.stopNotifications();
  }
}

export function snapshotServices(services: DiscoveredService[]): DiscoveredServiceSnapshot[] {
  return services.map((s) => ({
    uuid: s.uuid,
    label: s.label,
    characteristics: s.characteristics.map((c) => ({
      uuid: c.uuid,
      label: c.label,
      properties: c.properties,
    })),
  }));
}

export function formatBleError(err: unknown): string {
  if (err instanceof DOMException) {
    switch (err.name) {
      case 'NotFoundError':
        return 'Connection cancelled';
      case 'NotAllowedError':
        return 'Bluetooth permission was denied. Please allow Bluetooth access in your browser and try again.';
      case 'NetworkError':
        return 'Connection failed or watch disconnected. Make sure the watch is nearby, Bluetooth is ON, and disconnect it from the Hiwatch Plus app first (BLE allows only 1 connection at a time).';
      case 'SecurityError':
        return 'Web Bluetooth requires HTTPS or localhost. Make sure you are on http://localhost:3001 or HTTPS.';
      case 'NotSupportedError':
        return 'This GATT operation is not supported by the watch or your Bluetooth adapter.';
      case 'InvalidStateError':
        return 'Watch GATT connection is closed. Please reconnect.';
      default:
        return `${err.name}: ${err.message}`;
    }
  }
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}
