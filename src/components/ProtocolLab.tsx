import { useRef, useState, type ChangeEvent } from 'react';
import { Download, Terminal, Upload } from 'lucide-react';
import type { DiscoveredService } from '../lib/bluetooth';
import {
  COMMAND_SLOT_LABELS,
  shortUuid,
  type CommandSlotKey,
  type MappedCommand,
} from '../lib/protocol';

const COMMAND_SLOTS: CommandSlotKey[] = [
  'timeSync',
  'timeFormat12h',
  'timeFormat24h',
  'findWatch',
  'brightness',
  'alarm',
  'watchFace',
  'notification',
];

export interface ProtocolLabProps {
  isConnected: boolean;
  services: DiscoveredService[];
  selectedServiceUuid: string;
  selectedCharUuid: string;
  onSelectService: (uuid: string) => void;
  onSelectChar: (uuid: string) => void;
  onWriteHex: (
    serviceUuid: string,
    charUuid: string,
    hex: string,
    withoutResponse: boolean,
  ) => void;
  onMapCommand: (slot: CommandSlotKey, mapping: MappedCommand) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

export function ProtocolLab({
  isConnected,
  services,
  selectedServiceUuid,
  selectedCharUuid,
  onSelectService,
  onSelectChar,
  onWriteHex,
  onMapCommand,
  onExportJson,
  onImportJson,
}: ProtocolLabProps) {
  const [hexInput, setHexInput] = useState('');
  const [withoutResponse, setWithoutResponse] = useState(false);
  const [mapSlot, setMapSlot] = useState<CommandSlotKey>('findWatch');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const selectedService =
    services.find((s) => s.uuid === selectedServiceUuid) ?? services[0];
  const effectiveServiceUuid = selectedService?.uuid ?? '';
  const chars = selectedService?.characteristics ?? [];
  const effectiveCharUuid =
    (chars.find((c) => c.uuid === selectedCharUuid) ?? chars[0])?.uuid ?? '';

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportJson(file);
    e.target.value = '';
  };

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Terminal size={16} />
          Protocol Lab & JSON Map
        </h2>
        <div className="char-actions">
          <button type="button" className="btn btn-sm" onClick={onExportJson}>
            <Download size={13} />
            Export JSON
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => importInputRef.current?.click()}
          >
            <Upload size={13} />
            Import JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImportChange}
          />
        </div>
      </div>

      <div className="lab-grid">
        <div>
          <label className="field-label">Service</label>
          <select
            className="select mono"
            value={effectiveServiceUuid}
            onChange={(e) => onSelectService(e.target.value)}
            disabled={!isConnected || services.length === 0}
          >
            {services.length === 0 && <option value="">Connect watch first...</option>}
            {services.map((s) => (
              <option key={s.uuid} value={s.uuid}>
                {s.label ? `${s.label} (${shortUuid(s.uuid)})` : s.uuid}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="field-label">Characteristic</label>
          <select
            className="select mono"
            value={effectiveCharUuid}
            onChange={(e) => onSelectChar(e.target.value)}
            disabled={!isConnected || chars.length === 0}
          >
            {chars.length === 0 && <option value="">Select service...</option>}
            {chars.map((c) => (
              <option key={c.uuid} value={c.uuid}>
                {c.label ? `${c.label} (${shortUuid(c.uuid)})` : c.uuid} [
                {c.properties.join(', ')}]
              </option>
            ))}
          </select>
        </div>

        <div className="lab-full">
          <label className="field-label">
            HEX Bytes (manual write only — never auto-sent)
          </label>
          <div className="control-row">
            <input
              className="input mono"
              placeholder="Example: 09 0E 1E 00"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={!isConnected || !effectiveServiceUuid || !effectiveCharUuid}
              onClick={() =>
                onWriteHex(effectiveServiceUuid, effectiveCharUuid, hexInput, withoutResponse)
              }
            >
              Write
            </button>
          </div>
        </div>

        <div className="lab-full control-row">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <input
              type="checkbox"
              checked={withoutResponse}
              onChange={(e) => setWithoutResponse(e.target.checked)}
            />
            Write Without Response
          </label>

          <div className="char-actions">
            <select
              className="select"
              style={{ width: 'auto' }}
              value={mapSlot}
              onChange={(e) => setMapSlot(e.target.value as CommandSlotKey)}
            >
              {COMMAND_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  Save as: {COMMAND_SLOT_LABELS[slot]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!effectiveServiceUuid || !effectiveCharUuid}
              onClick={() =>
                onMapCommand(mapSlot, {
                  serviceUuid: effectiveServiceUuid,
                  characteristicUuid: effectiveCharUuid,
                  commandHex: hexInput.trim(),
                  writeWithoutResponse: withoutResponse,
                })
              }
            >
              Save Mapping
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
