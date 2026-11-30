import { Bluetooth, BluetoothConnected, Search } from 'lucide-react';
import type { ConnectionStatus } from '../hooks/useWatch';
import type { DiscoveredService } from '../lib/bluetooth';
import { shortUuid } from '../lib/protocol';

export interface BleExplorerProps {
  status: ConnectionStatus;
  services: DiscoveredService[];
  activeNotifyUuids: Record<string, boolean>;
  readValues: Record<string, { hex: string; ascii: string; decimal: string }>;
  onConnect: () => void;
  onReadChar: (serviceUuid: string, charUuid: string) => void;
  onToggleNotify: (serviceUuid: string, charUuid: string) => void;
  onUseInLab: (serviceUuid: string, charUuid: string) => void;
}

export function BleExplorer({
  status,
  services,
  activeNotifyUuids,
  readValues,
  onConnect,
  onReadChar,
  onToggleNotify,
  onUseInLab,
}: BleExplorerProps) {
  const isConnected = status === 'connected';

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <BluetoothConnected size={16} />
          BLE GATT Explorer
        </h2>
        <span className="phase-tag primary">Phase 1</span>
      </div>

      {!isConnected ? (
        <div className="empty-state">
          <p style={{ marginBottom: 12 }}>
            Connect to your <strong>Ultra2-EW25</strong> watch to discover all GATT services,
            characteristics, and live notifications.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-big-connect"
            onClick={onConnect}
            disabled={status === 'connecting'}
          >
            <Bluetooth size={18} />
            {status === 'connecting' ? 'Connecting...' : 'Connect to Watch via Web Bluetooth'}
          </button>
        </div>
      ) : services.length === 0 ? (
        <div className="empty-state">No primary GATT services returned by the watch.</div>
      ) : (
        <div className="service-list">
          {services.map((svc) => (
            <div key={svc.uuid} className="service-item">
              <div className="service-head">
                <div>
                  <div className="service-name">
                    {svc.label ?? 'Vendor / Custom Service'} ({shortUuid(svc.uuid)})
                  </div>
                  <div className="uuid-text">{svc.uuid}</div>
                </div>
                <span className="phase-tag">{svc.characteristics.length} chars</span>
              </div>

              <div className="char-list">
                {svc.characteristics.map((char) => {
                  const notifyKey = `${svc.uuid}:${char.uuid}`.toLowerCase();
                  const isNotifying = Boolean(activeNotifyUuids[notifyKey]);
                  const lastRead = readValues[notifyKey];
                  const canRead = char.properties.includes('read');
                  const canNotify =
                    char.properties.includes('notify') ||
                    char.properties.includes('indicate');

                  return (
                    <div key={char.uuid} className="char-row">
                      <div className="char-meta">
                        <div className="service-name" style={{ fontSize: 12 }}>
                          {char.label ?? 'Characteristic'} ({shortUuid(char.uuid)})
                        </div>
                        <div className="uuid-text">{char.uuid}</div>
                        <div className="prop-badges">
                          {char.properties.map((p) => (
                            <span key={p} className="prop-badge">
                              {p}
                            </span>
                          ))}
                        </div>
                        {lastRead && (
                          <div className="log-bytes" style={{ marginTop: 4 }}>
                            <div>HEX: {lastRead.hex || '(empty)'}</div>
                            <div>ASCII: {lastRead.ascii || '(empty)'}</div>
                          </div>
                        )}
                      </div>

                      <div className="char-actions">
                        {canRead && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onReadChar(svc.uuid, char.uuid)}
                          >
                            Read
                          </button>
                        )}
                        {canNotify && (
                          <button
                            type="button"
                            className={`btn btn-sm ${isNotifying ? 'btn-active' : ''}`}
                            onClick={() => onToggleNotify(svc.uuid, char.uuid)}
                          >
                            {isNotifying ? 'Stop Notify' : 'Notify'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onUseInLab(svc.uuid, char.uuid)}
                        >
                          <Search size={12} />
                          Lab
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
