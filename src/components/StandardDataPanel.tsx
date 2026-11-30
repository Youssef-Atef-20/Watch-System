import { Activity } from 'lucide-react';
import type { StandardWatchData } from '../hooks/useWatch';

const NOT_EXPOSED_TEXT = 'Not exposed as standard service - see BLE Explorer';

export interface StandardDataPanelProps {
  standardData: StandardWatchData;
  fallbackDeviceName: string | null;
}

export function StandardDataPanel({
  standardData,
  fallbackDeviceName,
}: StandardDataPanelProps) {
  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Activity size={16} />
          Standard Watch Data
        </h2>
        <span className="phase-tag">Phase 2</span>
      </div>

      <div className="kv-grid">
        <div className="kv-item">
          <div className="kv-label">Battery Level</div>
          <div className="kv-value">
            {standardData.batteryLevel !== null ? (
              `${standardData.batteryLevel}%`
            ) : (
              <span className="kv-missing">{NOT_EXPOSED_TEXT}</span>
            )}
          </div>
        </div>

        <div className="kv-item">
          <div className="kv-label">Device Name</div>
          <div className="kv-value">
            {standardData.deviceName || fallbackDeviceName || (
              <span className="kv-missing">{NOT_EXPOSED_TEXT}</span>
            )}
          </div>
        </div>

        <div className="kv-item">
          <div className="kv-label">Model Number</div>
          <div className="kv-value">
            {standardData.modelNumber ?? (
              <span className="kv-missing">{NOT_EXPOSED_TEXT}</span>
            )}
          </div>
        </div>

        <div className="kv-item">
          <div className="kv-label">Firmware Version</div>
          <div className="kv-value">
            {standardData.firmwareRevision ?? (
              <span className="kv-missing">{NOT_EXPOSED_TEXT}</span>
            )}
          </div>
        </div>

        <div className="kv-item">
          <div className="kv-label">Heart Rate</div>
          <div className="kv-value">
            {standardData.heartRate !== null ? (
              `${standardData.heartRate} bpm`
            ) : (
              <span className="kv-missing">{NOT_EXPOSED_TEXT}</span>
            )}
          </div>
        </div>

        <div className="kv-item">
          <div className="kv-label">Steps / SpO2</div>
          <div className="kv-value">
            <span className="kv-missing">{NOT_EXPOSED_TEXT}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
