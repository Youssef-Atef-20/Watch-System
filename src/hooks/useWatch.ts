import { useCallback, useEffect, useRef, useState } from 'react';
import {
  connectAndDiscover,
  formatBleError,
  isWebBluetoothSupported,
  readCharacteristic,
  setCharacteristicNotifications,
  snapshotServices,
  writeCharacteristic,
  type DiscoveredCharacteristic,
  type DiscoveredService,
} from '../lib/bluetooth';
import {
  bytesToHex,
  decodeBatteryLevel,
  decodeHeartRate,
  decodeUtf8,
  encodeCurrentTime,
  encodeLy736dBind,
  encodeLy736dCmd12Key,
  encodeLy736dDialInfo,
  encodeLy736dNotification,
  encodeLy736dPair,
  encodeLy736dTime,
  formatBytes,
  loadProtocolMap,
  NORDIC_UART_UUIDS,
  normalizeProtocolMap,
  parseHexInput,
  parseProtocolMapJson,
  saveProtocolMap,
  SIG_UUIDS,
  type CommandSlotKey,
  type MappedCommand,
  type ProtocolMap,
} from '../lib/protocol';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export type LogDirection = 'READ' | 'WRITE' | 'NOTIFY' | 'INFO' | 'ERROR';

export interface LogEntry {
  id: number;
  timestamp: string;
  direction: LogDirection;
  serviceUuid?: string;
  characteristicUuid?: string;
  hex?: string;
  ascii?: string;
  decimal?: string;
  message: string;
}

export interface StandardWatchData {
  batteryLevel: number | null;
  deviceName: string | null;
  modelNumber: string | null;
  firmwareRevision: string | null;
  manufacturerName: string | null;
  heartRate: number | null;
  steps: number | null;
  spo2: number | null;
  hasStandardTimeService: boolean;
}

export interface TimeFormatProbeResult {
  key: number;
  keyHex: string;
  sentHex?: string;
  rxAck?: string;
  hasValidAck: boolean;
  faceChanged: boolean;
  testedAt?: string;
}

const INITIAL_STANDARD_DATA: StandardWatchData = {
  batteryLevel: null,
  deviceName: null,
  modelNumber: null,
  firmwareRevision: null,
  manufacturerName: null,
  heartRate: null,
  steps: null,
  spo2: null,
  hasStandardTimeService: false,
};

function nowTimestamp(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

export function useWatch() {
  const [supported] = useState<boolean>(() => isWebBluetoothSupported());
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [error, setError] = useState<string | null>(null);
  const [deviceInfo, setDeviceInfo] = useState<{ name: string; id: string } | null>(null);
  const [services, setServices] = useState<DiscoveredService[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [activeNotifyUuids, setActiveNotifyUuids] = useState<Record<string, boolean>>({});
  const [readValues, setReadValues] = useState<
    Record<string, { hex: string; ascii: string; decimal: string }>
  >({});
  const [standardData, setStandardData] = useState<StandardWatchData>(INITIAL_STANDARD_DATA);
  const [protocolMap, setProtocolMap] = useState<ProtocolMap>(() => loadProtocolMap());
  const [uploadProgress, setUploadProgress] = useState<{ sent: number; total: number } | null>(
    null,
  );
  const [timeSyncedAt, setTimeSyncedAt] = useState<string | null>(null);
  const [dialInfoResponse, setDialInfoResponse] = useState<string | null>(null);
  const [timeFormatProbes, setTimeFormatProbes] = useState<
    Record<number, TimeFormatProbeResult>
  >({});

  const deviceRef = useRef<BluetoothDevice | null>(null);
  const lastProbedKeyRef = useRef<number | null>(null);
  const awaitDialInfoRef = useRef<boolean>(false);
  const logIdRef = useRef(1);
  const notifyListenersRef = useRef<
    Map<string, { char: BluetoothRemoteGATTCharacteristic; handler: (e: Event) => void }>
  >(new Map());

  const addLog = useCallback(
    (
      direction: LogDirection,
      message: string,
      extra?: {
        serviceUuid?: string;
        characteristicUuid?: string;
        data?: DataView | Uint8Array;
      },
    ) => {
      const formatted = extra?.data ? formatBytes(extra.data) : null;
      const entry: LogEntry = {
        id: logIdRef.current++,
        timestamp: nowTimestamp(),
        direction,
        serviceUuid: extra?.serviceUuid,
        characteristicUuid: extra?.characteristicUuid,
        hex: formatted?.hex,
        ascii: formatted?.ascii,
        decimal: formatted?.decimal,
        message,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 400));
    },
    [],
  );

  const clearLogs = useCallback(() => setLogs([]), []);

  const findCharacteristic = useCallback(
    (serviceUuid: string, characteristicUuid: string): DiscoveredCharacteristic | null => {
      const svc = services.find((s) => s.uuid.toLowerCase() === serviceUuid.toLowerCase());
      if (!svc) return null;
      return (
        svc.characteristics.find(
          (c) => c.uuid.toLowerCase() === characteristicUuid.toLowerCase(),
        ) ?? null
      );
    },
    [services],
  );

  const cleanupListeners = useCallback(() => {
    for (const { char, handler } of notifyListenersRef.current.values()) {
      try {
        char.removeEventListener('characteristicvaluechanged', handler);
      } catch {
        // Ignore cleanup errors on disconnected device
      }
    }
    notifyListenersRef.current.clear();
    setActiveNotifyUuids({});
  }, []);

  const handleDisconnectEvent = useCallback(() => {
    cleanupListeners();
    setStatus('disconnected');
    setDeviceInfo(null);
    setServices([]);
    setReadValues({});
    setStandardData(INITIAL_STANDARD_DATA);
    setUploadProgress(null);
    setTimeSyncedAt(null);
    setDialInfoResponse(null);
    lastProbedKeyRef.current = null;
    awaitDialInfoRef.current = false;
    console.log('[BLE] Watch disconnected');
    addLog(
      'INFO',
      'Watch disconnected. If unexpected, check battery/range and make sure Hiwatch Plus is not reconnecting in the background.',
    );
  }, [addLog, cleanupListeners]);

  useEffect(() => {
    return () => {
      cleanupListeners();
      if (deviceRef.current?.gatt?.connected) {
        deviceRef.current.gatt.disconnect();
      }
    };
  }, [cleanupListeners]);

  const readStandardServices = useCallback(
    async (discovered: DiscoveredService[]) => {
      const next: StandardWatchData = { ...INITIAL_STANDARD_DATA };

      const getChar = (svcUuid: string, charUuid: string) =>
        discovered
          .find((s) => s.uuid.toLowerCase() === svcUuid)
          ?.characteristics.find((c) => c.uuid.toLowerCase() === charUuid);

      const tryRead = async (svcUuid: string, charUuid: string): Promise<DataView | null> => {
        const c = getChar(svcUuid, charUuid);
        if (!c || !c.characteristic.properties.read) return null;
        try {
          const dv = await readCharacteristic(c.characteristic);
          addLog('READ', `Standard read (${c.label ?? charUuid})`, {
            serviceUuid: svcUuid,
            characteristicUuid: charUuid,
            data: dv,
          });
          return dv;
        } catch {
          return null;
        }
      };

      const batDv = await tryRead(SIG_UUIDS.BATTERY_SERVICE, SIG_UUIDS.BATTERY_LEVEL);
      if (batDv) next.batteryLevel = decodeBatteryLevel(batDv);

      const nameDv = await tryRead(SIG_UUIDS.GENERIC_ACCESS, SIG_UUIDS.DEVICE_NAME);
      if (nameDv) next.deviceName = decodeUtf8(nameDv) || null;

      const modelDv = await tryRead(SIG_UUIDS.DEVICE_INFORMATION, SIG_UUIDS.MODEL_NUMBER);
      if (modelDv) next.modelNumber = decodeUtf8(modelDv) || null;

      const fwDv = await tryRead(SIG_UUIDS.DEVICE_INFORMATION, SIG_UUIDS.FIRMWARE_REVISION);
      if (fwDv) next.firmwareRevision = decodeUtf8(fwDv) || null;

      const mfgDv = await tryRead(SIG_UUIDS.DEVICE_INFORMATION, SIG_UUIDS.MANUFACTURER_NAME);
      if (mfgDv) next.manufacturerName = decodeUtf8(mfgDv) || null;

      const hrChar = getChar(SIG_UUIDS.HEART_RATE, SIG_UUIDS.HEART_RATE_MEASUREMENT);
      if (hrChar?.characteristic.properties.read) {
        const hrDv = await tryRead(SIG_UUIDS.HEART_RATE, SIG_UUIDS.HEART_RATE_MEASUREMENT);
        if (hrDv) next.heartRate = decodeHeartRate(hrDv);
      }

      const timeChar = getChar(SIG_UUIDS.CURRENT_TIME, SIG_UUIDS.CURRENT_TIME_CHAR);
      next.hasStandardTimeService = Boolean(timeChar);

      setStandardData(next);
    },
    [addLog],
  );

  const connect = useCallback(async () => {
    console.log('[BLE] Connect clicked');
    addLog('INFO', 'Connect clicked');

    if (!isWebBluetoothSupported()) {
      const msg =
        'Web Bluetooth not supported in this browser. Use Chrome / Edge on localhost or HTTPS.';
      console.error('[BLE]', msg);
      setError(msg);
      addLog('ERROR', msg);
      return;
    }

    setError(null);
    setStatus('connecting');

    try {
      const result = await connectAndDiscover((step) => {
        console.log(`[BLE] ${step}`);
        addLog('INFO', step);
      });

      if (deviceRef.current && deviceRef.current !== result.device) {
        deviceRef.current.removeEventListener('gattserverdisconnected', handleDisconnectEvent);
      }

      deviceRef.current = result.device;
      result.device.addEventListener('gattserverdisconnected', handleDisconnectEvent);

      const name = result.device.name || 'Unnamed BLE Device';
      const id = result.device.id;

      setDeviceInfo({ name, id });
      setServices(result.services);
      setStatus('connected');

      const totalChars = result.services.reduce((sum, s) => sum + s.characteristics.length, 0);
      addLog(
        'INFO',
        `Discovered ${result.services.length} services and ${totalChars} characteristics on "${name}".`,
      );

      setProtocolMap((prev) => {
        const updated = normalizeProtocolMap({
          ...prev,
          deviceName: name,
          deviceId: id,
          updatedAt: new Date().toISOString(),
          services: snapshotServices(result.services),
        });
        saveProtocolMap(updated);
        return updated;
      });

      // Auto-start notifications on Nordic UART RX (6e400003-...) right after connect
      const rxSvc = result.services.find(
        (s) => s.uuid.toLowerCase() === NORDIC_UART_UUIDS.SERVICE,
      );
      const rxChar = rxSvc?.characteristics.find(
        (c) => c.uuid.toLowerCase() === NORDIC_UART_UUIDS.RX_NOTIFY,
      );
      if (
        rxSvc &&
        rxChar &&
        (rxChar.characteristic.properties.notify || rxChar.characteristic.properties.indicate)
      ) {
        const key = `${rxSvc.uuid}:${rxChar.uuid}`.toLowerCase();
        try {
          const handler = (event: Event) => {
            const c = event.target as BluetoothRemoteGATTCharacteristic;
            if (!c.value) return;
            const formatted = formatBytes(c.value);
            addLog('NOTIFY', `Notification from ${rxChar.label ?? rxChar.uuid}`, {
              serviceUuid: rxSvc.uuid,
              characteristicUuid: rxChar.uuid,
              data: c.value,
            });

            if (awaitDialInfoRef.current) {
              setDialInfoResponse(formatted.hex);
              awaitDialInfoRef.current = false;
            }

            const bytes = formatted.bytes;
            if (
              bytes.length >= 5 &&
              bytes[0] === 0xdc &&
              bytes[1] === 0x00 &&
              bytes[2] === 0x05 &&
              bytes[3] === 0x12
            ) {
              const ackKey = bytes[4];
              setTimeFormatProbes((prev) => {
                const existing = prev[ackKey] ?? {
                  key: ackKey,
                  keyHex: `0x${ackKey.toString(16).padStart(2, '0').toUpperCase()}`,
                  hasValidAck: false,
                  faceChanged: false,
                };
                return {
                  ...prev,
                  [ackKey]: { ...existing, rxAck: formatted.hex, hasValidAck: true },
                };
              });
            } else if (lastProbedKeyRef.current !== null) {
              const k = lastProbedKeyRef.current;
              setTimeFormatProbes((prev) => {
                const existing = prev[k];
                if (!existing) return prev;
                return {
                  ...prev,
                  [k]: { ...existing, rxAck: formatted.hex },
                };
              });
            }
          };
          rxChar.characteristic.addEventListener('characteristicvaluechanged', handler);
          await setCharacteristicNotifications(rxChar.characteristic, true);
          notifyListenersRef.current.set(key, { char: rxChar.characteristic, handler });
          setActiveNotifyUuids((prev) => ({ ...prev, [key]: true }));
          addLog('INFO', 'Auto-started notifications on Nordic UART RX (6e400003).', {
            serviceUuid: rxSvc.uuid,
            characteristicUuid: rxChar.uuid,
          });
        } catch (notifyErr) {
          addLog(
            'ERROR',
            `Auto-notify on 6e400003 failed: ${formatBleError(notifyErr)}`,
            { serviceUuid: rxSvc.uuid, characteristicUuid: rxChar.uuid },
          );
        }
      }

      await readStandardServices(result.services);
    } catch (err) {
      const msg = formatBleError(err);
      console.error('[BLE]', msg, err);
      setError(msg);
      setStatus('disconnected');
      addLog(msg === 'Connection cancelled' ? 'INFO' : 'ERROR', msg);
    }
  }, [addLog, handleDisconnectEvent, readStandardServices]);

  const disconnect = useCallback(() => {
    cleanupListeners();
    if (deviceRef.current?.gatt?.connected) {
      deviceRef.current.gatt.disconnect();
    } else {
      handleDisconnectEvent();
    }
  }, [cleanupListeners, handleDisconnectEvent]);

  const readChar = useCallback(
    async (serviceUuid: string, characteristicUuid: string) => {
      const target = findCharacteristic(serviceUuid, characteristicUuid);
      if (!target) {
        addLog('ERROR', `Characteristic ${characteristicUuid} not found.`);
        return;
      }
      try {
        const dv = await readCharacteristic(target.characteristic);
        const formatted = formatBytes(dv);
        const key = `${serviceUuid}:${characteristicUuid}`.toLowerCase();
        setReadValues((prev) => ({
          ...prev,
          [key]: { hex: formatted.hex, ascii: formatted.ascii, decimal: formatted.decimal },
        }));
        addLog('READ', `Read ${target.label ?? target.uuid}`, {
          serviceUuid,
          characteristicUuid,
          data: dv,
        });

        if (characteristicUuid.toLowerCase() === SIG_UUIDS.BATTERY_LEVEL) {
          setStandardData((prev) => ({ ...prev, batteryLevel: decodeBatteryLevel(dv) }));
        } else if (characteristicUuid.toLowerCase() === SIG_UUIDS.HEART_RATE_MEASUREMENT) {
          setStandardData((prev) => ({ ...prev, heartRate: decodeHeartRate(dv) }));
        }
      } catch (err) {
        const msg = formatBleError(err);
        setError(msg);
        addLog('ERROR', `Read failed: ${msg}`, { serviceUuid, characteristicUuid });
      }
    },
    [addLog, findCharacteristic],
  );

  const toggleNotify = useCallback(
    async (serviceUuid: string, characteristicUuid: string) => {
      const target = findCharacteristic(serviceUuid, characteristicUuid);
      if (!target) {
        addLog('ERROR', `Characteristic ${characteristicUuid} not found.`);
        return;
      }

      const key = `${serviceUuid}:${characteristicUuid}`.toLowerCase();
      const isEnabled = Boolean(activeNotifyUuids[key]);

      try {
        if (isEnabled) {
          await setCharacteristicNotifications(target.characteristic, false);
          const existing = notifyListenersRef.current.get(key);
          if (existing) {
            existing.char.removeEventListener('characteristicvaluechanged', existing.handler);
            notifyListenersRef.current.delete(key);
          }
          setActiveNotifyUuids((prev) => ({ ...prev, [key]: false }));
          addLog('INFO', `Stopped notifications on ${target.label ?? target.uuid}`, {
            serviceUuid,
            characteristicUuid,
          });
        } else {
          const handler = (event: Event) => {
            const c = event.target as BluetoothRemoteGATTCharacteristic;
            if (!c.value) return;
            addLog('NOTIFY', `Notification from ${target.label ?? target.uuid}`, {
              serviceUuid,
              characteristicUuid,
              data: c.value,
            });
            if (characteristicUuid.toLowerCase() === SIG_UUIDS.BATTERY_LEVEL) {
              setStandardData((prev) => ({
                ...prev,
                batteryLevel: decodeBatteryLevel(c.value!),
              }));
            } else if (characteristicUuid.toLowerCase() === SIG_UUIDS.HEART_RATE_MEASUREMENT) {
              setStandardData((prev) => ({
                ...prev,
                heartRate: decodeHeartRate(c.value!),
              }));
            }
          };

          target.characteristic.addEventListener('characteristicvaluechanged', handler);
          await setCharacteristicNotifications(target.characteristic, true);
          notifyListenersRef.current.set(key, { char: target.characteristic, handler });
          setActiveNotifyUuids((prev) => ({ ...prev, [key]: true }));
          addLog('INFO', `Started notifications on ${target.label ?? target.uuid}`, {
            serviceUuid,
            characteristicUuid,
          });
        }
      } catch (err) {
        const msg = formatBleError(err);
        setError(msg);
        addLog('ERROR', `Notification toggle failed: ${msg}`, {
          serviceUuid,
          characteristicUuid,
        });
      }
    },
    [activeNotifyUuids, addLog, findCharacteristic],
  );

  const writeHex = useCallback(
    async (
      serviceUuid: string,
      characteristicUuid: string,
      hexString: string,
      withoutResponse?: boolean,
    ): Promise<boolean> => {
      const target = findCharacteristic(serviceUuid, characteristicUuid);
      if (!target) {
        addLog('ERROR', `Characteristic ${characteristicUuid} not found. Connect to watch first.`);
        return false;
      }

      const { bytes, error: parseErr } = parseHexInput(hexString);
      if (!bytes) {
        addLog('ERROR', parseErr ?? 'Invalid HEX input.');
        return false;
      }

      try {
        await writeCharacteristic(target.characteristic, bytes, withoutResponse);
        addLog('WRITE', `Wrote ${bytes.length} byte(s) to ${target.label ?? target.uuid}`, {
          serviceUuid,
          characteristicUuid,
          data: bytes,
        });
        return true;
      } catch (err) {
        const msg = formatBleError(err);
        setError(msg);
        addLog('ERROR', `Write failed: ${msg}`, { serviceUuid, characteristicUuid });
        return false;
      }
    },
    [addLog, findCharacteristic],
  );

  const mapCommand = useCallback(
    (slot: CommandSlotKey, mapping: MappedCommand) => {
      if (slot === 'watchFace' && mapping.characteristicUuid.toLowerCase().startsWith('00002a23')) {
        const msg = 'Cannot map watchFace to 00002a23 (System ID is read-only).';
        setError(msg);
        addLog('ERROR', msg);
        return;
      }
      setProtocolMap((prev) => {
        const updated: ProtocolMap = {
          ...prev,
          updatedAt: new Date().toISOString(),
          commands: { ...prev.commands, [slot]: mapping },
        };
        saveProtocolMap(updated);
        return updated;
      });
      addLog('INFO', `Mapped command "${slot}" -> ${mapping.characteristicUuid}`);
    },
    [addLog],
  );

  const unmapCommand = useCallback(
    (slot: CommandSlotKey) => {
      setProtocolMap((prev) => {
        const nextCommands = { ...prev.commands };
        delete nextCommands[slot];
        const updated: ProtocolMap = {
          ...prev,
          updatedAt: new Date().toISOString(),
          commands: nextCommands,
        };
        saveProtocolMap(updated);
        return updated;
      });
      addLog('INFO', `Removed mapping for "${slot}".`);
    },
    [addLog],
  );

  const exportProtocolMap = useCallback(() => {
    const normalized = normalizeProtocolMap(protocolMap);
    setProtocolMap(normalized);
    saveProtocolMap(normalized);
    const json = JSON.stringify(normalized, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (protocolMap.deviceName || 'watch-protocol-map')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');
    a.href = url;
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addLog('INFO', 'Exported protocol map to localStorage and downloaded JSON file.');
  }, [addLog, protocolMap]);

  const importProtocolMap = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = parseProtocolMapJson(text);
        saveProtocolMap(parsed);
        setProtocolMap(parsed);
        addLog(
          'INFO',
          `Imported protocol map "${file.name}" (${parsed.services.length} services, ${Object.keys(parsed.commands).length} mapped commands).`,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        addLog('ERROR', `Import failed: ${msg}`);
      }
    },
    [addLog],
  );

  // Phase 2: Sync Time (Nordic UART LY736D, standard 0x2A2B, or custom mapped)
  const syncTime = useCallback(async () => {
    const mapped = protocolMap.commands.timeSync;
    if (
      mapped?.encoder === 'encodeLy736dTime' ||
      mapped?.characteristicUuid.toLowerCase() === NORDIC_UART_UUIDS.TX_WRITE
    ) {
      const payload = encodeLy736dTime(new Date());
      const ok = await writeHex(
        mapped.serviceUuid,
        mapped.characteristicUuid,
        bytesToHex(payload),
        mapped.writeWithoutResponse,
      );
      if (ok) setTimeSyncedAt(nowTimestamp());
      return ok;
    }

    const stdChar = findCharacteristic(SIG_UUIDS.CURRENT_TIME, SIG_UUIDS.CURRENT_TIME_CHAR);
    if (stdChar && (stdChar.characteristic.properties.write || stdChar.characteristic.properties.writeWithoutResponse)) {
      const payload = encodeCurrentTime(new Date());
      try {
        await writeCharacteristic(stdChar.characteristic, payload);
        addLog('WRITE', 'Synced current time via standard Current Time (0x2A2B).', {
          serviceUuid: SIG_UUIDS.CURRENT_TIME,
          characteristicUuid: SIG_UUIDS.CURRENT_TIME_CHAR,
          data: payload,
        });
        setTimeSyncedAt(nowTimestamp());
        return true;
      } catch (err) {
        const msg = formatBleError(err);
        addLog('ERROR', `Standard time sync failed: ${msg}`);
        return false;
      }
    }

    if (!mapped) {
      addLog(
        'ERROR',
        'No standard Current Time service (0x1805) found and no "timeSync" command mapped in Protocol Lab.',
      );
      return false;
    }

    const ok = await writeHex(
      mapped.serviceUuid,
      mapped.characteristicUuid,
      mapped.commandHex,
      mapped.writeWithoutResponse,
    );
    if (ok) setTimeSyncedAt(nowTimestamp());
    return ok;
  }, [addLog, findCharacteristic, protocolMap.commands.timeSync, writeHex]);

  const setTimeFormat = useCallback(
    async (mode: '12h' | '24h'): Promise<boolean> => {
      const slot = mode === '12h' ? 'timeFormat12h' : 'timeFormat24h';
      const mapped = protocolMap.commands[slot];
      if (!mapped) {
        addLog(
          'ERROR',
          `This watch firmware has no discovered "${mode}" command mapped yet. Discover it in Protocol Lab first.`,
        );
        return false;
      }
      return writeHex(
        mapped.serviceUuid,
        mapped.characteristicUuid,
        mapped.commandHex,
        mapped.writeWithoutResponse,
      );
    },
    [addLog, protocolMap.commands, writeHex],
  );

  const testSyncTimeFormat = useCallback(
    async (mode: '12h' | '24h') => {
      const mapped = protocolMap.commands.timeSync;
      const serviceUuid = mapped?.serviceUuid || NORDIC_UART_UUIDS.SERVICE;
      const charUuid = mapped?.characteristicUuid || NORDIC_UART_UUIDS.TX_WRITE;
      const payload = encodeLy736dTime(new Date(), mode === '12h');
      const hex = bytesToHex(payload);
      addLog('INFO', `Test Sync ${mode} -> ${hex}`);
      await writeHex(serviceUuid, charUuid, hex, mapped?.writeWithoutResponse);
    },
    [addLog, protocolMap.commands.timeSync, writeHex],
  );

  const readDialInfo = useCallback(async () => {
    const hex = bytesToHex(encodeLy736dDialInfo());
    awaitDialInfoRef.current = true;
    addLog('INFO', `Read Dial Info (cmd 0x20) -> ${hex}`);
    return writeHex(NORDIC_UART_UUIDS.SERVICE, NORDIC_UART_UUIDS.TX_WRITE, hex, true);
  }, [addLog, writeHex]);

  const probeTimeFormatKey = useCallback(
    async (key: number, value: 0 | 1) => {
      const keyHex = `0x${key.toString(16).padStart(2, '0').toUpperCase()}`;
      const sentHex = bytesToHex(encodeLy736dCmd12Key(key, value));
      const testedAt = nowTimestamp();
      lastProbedKeyRef.current = key;
      setTimeFormatProbes((prev) => ({
        ...prev,
        [key]: {
          key,
          keyHex,
          sentHex,
          rxAck: prev[key]?.rxAck,
          hasValidAck: prev[key]?.hasValidAck ?? false,
          faceChanged: false,
          testedAt,
        },
      }));
      addLog(
        'INFO',
        `Time Format Probe key=${keyHex} value=${value === 0 ? '00 (12h)' : '01 (24h)'} at ${testedAt} -> ${sentHex}`,
      );
      return writeHex(NORDIC_UART_UUIDS.SERVICE, NORDIC_UART_UUIDS.TX_WRITE, sentHex, true);
    },
    [addLog, writeHex],
  );

  const confirmTimeFormatKey = useCallback(
    (key: number) => {
      const probe = timeFormatProbes[key];
      if (!probe?.hasValidAck) {
        addLog(
          'ERROR',
          `Cannot mark key 0x${key.toString(16).toUpperCase()} as Mapped without RX ACK DC 00 05 12 ${key.toString(16).padStart(2, '0').toUpperCase()}.`,
        );
        return false;
      }
      if (!probe.faceChanged) {
        addLog(
          'ERROR',
          `Cannot confirm key 0x${key.toString(16).toUpperCase()} — check "The watch face actually changed to 03" first.`,
        );
        return false;
      }
      mapCommand('timeFormat12h', {
        serviceUuid: NORDIC_UART_UUIDS.SERVICE,
        characteristicUuid: NORDIC_UART_UUIDS.TX_WRITE,
        commandHex: bytesToHex(encodeLy736dCmd12Key(key, 0x00)),
        writeWithoutResponse: true,
        notes: `Confirmed key ${probe.keyHex} (12h) with RX ACK ${probe.rxAck}`,
      });
      mapCommand('timeFormat24h', {
        serviceUuid: NORDIC_UART_UUIDS.SERVICE,
        characteristicUuid: NORDIC_UART_UUIDS.TX_WRITE,
        commandHex: bytesToHex(encodeLy736dCmd12Key(key, 0x01)),
        writeWithoutResponse: true,
        notes: `Confirmed key ${probe.keyHex} (24h) with RX ACK ${probe.rxAck}`,
      });
      return true;
    },
    [addLog, mapCommand, timeFormatProbes],
  );

  const setTimeFormatFaceChanged = useCallback((key: number, changed: boolean) => {
    setTimeFormatProbes((prev) => {
      const existing = prev[key];
      if (!existing) return prev;
      return { ...prev, [key]: { ...existing, faceChanged: changed } };
    });
  }, []);

  const mapCapturedTimeFormatHex = useCallback(
    (mode: '12h' | '24h', rawHex: string): boolean => {
      const { bytes, error: parseErr } = parseHexInput(rawHex);
      if (!bytes) {
        setError(parseErr ?? 'Invalid HEX');
        addLog('ERROR', parseErr ?? 'Invalid captured HEX');
        return false;
      }
      const slot = mode === '12h' ? 'timeFormat12h' : 'timeFormat24h';
      mapCommand(slot, {
        serviceUuid: NORDIC_UART_UUIDS.SERVICE,
        characteristicUuid: NORDIC_UART_UUIDS.TX_WRITE,
        commandHex: bytesToHex(bytes),
        writeWithoutResponse: true,
        notes: `Captured from LaxaFit Pro (${mode})`,
      });
      return true;
    },
    [addLog, mapCommand],
  );

  // Phase 3: Watch Controls (strictly using discovered/mapped commands)
  const runMappedCommand = useCallback(
    async (slot: CommandSlotKey, overrideHex?: string) => {
      const mapped = protocolMap.commands[slot];
      if (!mapped) {
        addLog('ERROR', `Command "${slot}" is not mapped yet. Discover it in Protocol Lab first.`);
        return false;
      }
      return writeHex(
        mapped.serviceUuid,
        mapped.characteristicUuid,
        overrideHex ?? mapped.commandHex,
        mapped.writeWithoutResponse,
      );
    },
    [addLog, protocolMap.commands, writeHex],
  );

  const sendPairHandshake = useCallback(async () => {
    return writeHex(
      NORDIC_UART_UUIDS.SERVICE,
      NORDIC_UART_UUIDS.TX_WRITE,
      bytesToHex(encodeLy736dPair()),
    );
  }, [writeHex]);

  const sendBindHandshake = useCallback(async () => {
    return writeHex(
      NORDIC_UART_UUIDS.SERVICE,
      NORDIC_UART_UUIDS.TX_WRITE,
      bytesToHex(encodeLy736dBind()),
    );
  }, [writeHex]);

  const sendTestNotification = useCallback(
    async (text: string) => {
      const mapped = protocolMap.commands.notification;
      if (!mapped) {
        addLog(
          'ERROR',
          'No notification characteristic mapped yet. Discover it in Protocol Lab first.',
        );
        return false;
      }
      const target = findCharacteristic(mapped.serviceUuid, mapped.characteristicUuid);
      if (!target) {
        addLog('ERROR', 'Mapped notification characteristic not found on connected watch.');
        return false;
      }

      let payload: Uint8Array;
      if (mapped.characteristicUuid.toLowerCase() === NORDIC_UART_UUIDS.TX_WRITE) {
        payload = encodeLy736dNotification(text, 1);
      } else {
        const prefix = mapped.commandHex.trim()
          ? parseHexInput(mapped.commandHex).bytes ?? new Uint8Array(0)
          : new Uint8Array(0);
        const textBytes = new TextEncoder().encode(text);
        payload = new Uint8Array(prefix.length + textBytes.length);
        payload.set(prefix, 0);
        payload.set(textBytes, prefix.length);
      }

      try {
        await writeCharacteristic(target.characteristic, payload, mapped.writeWithoutResponse);
        addLog('WRITE', `Sent test notification "${text}" (${payload.length} bytes)`, {
          serviceUuid: mapped.serviceUuid,
          characteristicUuid: mapped.characteristicUuid,
          data: payload,
        });
        return true;
      } catch (err) {
        const msg = formatBleError(err);
        addLog('ERROR', `Notification send failed: ${msg}`);
        return false;
      }
    },
    [addLog, findCharacteristic, protocolMap.commands.notification],
  );

  const uploadWatchFace = useCallback(
    async (file: File, chunkSize = 20) => {
      const mapped = protocolMap.commands.watchFace;
      if (!mapped) {
        addLog(
          'ERROR',
          'No watchFace characteristic mapped yet. Discover it in Protocol Lab first.',
        );
        return;
      }
      const target = findCharacteristic(mapped.serviceUuid, mapped.characteristicUuid);
      if (!target) {
        addLog('ERROR', 'Mapped watchFace characteristic not found on connected watch.');
        return;
      }

      const raw = new Uint8Array(await file.arrayBuffer());
      const total = Math.max(1, Math.ceil(raw.length / chunkSize));
      setUploadProgress({ sent: 0, total });
      addLog(
        'INFO',
        `Starting watch face upload "${file.name}" (${raw.length} bytes in ${total} chunks of ${chunkSize}B)...`,
      );

      try {
        for (let i = 0; i < total; i++) {
          const slice = raw.slice(i * chunkSize, (i + 1) * chunkSize);
          await writeCharacteristic(target.characteristic, slice, mapped.writeWithoutResponse);
          setUploadProgress({ sent: i + 1, total });
        }
        addLog('INFO', `Watch face upload complete (${total}/${total} chunks sent).`);
      } catch (err) {
        const msg = formatBleError(err);
        setError(msg);
        addLog('ERROR', `Watch face upload failed at chunk: ${msg}`);
      }
    },
    [addLog, findCharacteristic, protocolMap.commands.watchFace],
  );

  const hasNordicUart = Boolean(
    findCharacteristic(NORDIC_UART_UUIDS.SERVICE, NORDIC_UART_UUIDS.TX_WRITE),
  );

  return {
    supported,
    status,
    error,
    setError,
    deviceInfo,
    services,
    hasNordicUart,
    logs,
    clearLogs,
    activeNotifyUuids,
    readValues,
    standardData,
    protocolMap,
    uploadProgress,
    timeSyncedAt,
    dialInfoResponse,
    timeFormatProbes,
    connect,
    disconnect,
    readChar,
    toggleNotify,
    writeHex,
    mapCommand,
    unmapCommand,
    exportProtocolMap,
    importProtocolMap,
    syncTime,
    setTimeFormat,
    testSyncTimeFormat,
    readDialInfo,
    probeTimeFormatKey,
    confirmTimeFormatKey,
    setTimeFormatFaceChanged,
    mapCapturedTimeFormatHex,
    runMappedCommand,
    sendPairHandshake,
    sendBindHandshake,
    sendTestNotification,
    uploadWatchFace,
  };
}
