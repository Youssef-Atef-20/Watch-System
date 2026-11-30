import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FlaskConical, Info } from 'lucide-react';
import type { TimeFormatProbeResult } from '../hooks/useWatch';
import {
  CANDIDATE_TIME_FORMAT_KEYS,
  shortUuid,
  type MappedCommand,
} from '../lib/protocol';

export interface TimePanelProps {
  isConnected: boolean;
  hasNordicUart: boolean;
  hasStandardTimeService: boolean;
  timeSyncCommand?: MappedCommand;
  timeFormat12hCommand?: MappedCommand;
  timeFormat24hCommand?: MappedCommand;
  dialInfoResponse: string | null;
  timeFormatProbes: Record<number, TimeFormatProbeResult>;
  onSyncTime: () => void;
  onSetTimeFormat: (mode: '12h' | '24h') => void;
  onTestSyncFormat: (mode: '12h' | '24h') => void;
  onReadDialInfo: () => void;
  onProbeTimeFormatKey: (key: number, value: 0 | 1) => void;
  onConfirmTimeFormatKey: (key: number) => void;
  onSetTimeFormatFaceChanged: (key: number, changed: boolean) => void;
  onMapCapturedHex: (mode: '12h' | '24h', hex: string) => boolean;
}

export function TimePanel({
  isConnected,
  hasNordicUart,
  hasStandardTimeService,
  timeSyncCommand,
  timeFormat12hCommand,
  timeFormat24hCommand,
  dialInfoResponse,
  timeFormatProbes,
  onSyncTime,
  onSetTimeFormat,
  onTestSyncFormat,
  onReadDialInfo,
  onProbeTimeFormatKey,
  onConfirmTimeFormatKey,
  onSetTimeFormatFaceChanged,
  onMapCapturedHex,
}: TimePanelProps) {
  const [capturedHex, setCapturedHex] = useState('');
  const [captureMode, setCaptureMode] = useState<'12h' | '24h'>('12h');
  const [captureSaved, setCaptureSaved] = useState<string | null>(null);

  const handleSaveCapture = () => {
    const ok = onMapCapturedHex(captureMode, capturedHex);
    if (ok) {
      setCaptureSaved(`Saved ${captureMode} mapping.`);
      setCapturedHex('');
    }
  };

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Clock size={16} />
          Time & Format
        </h2>
        <span className="phase-tag">Phase 2</span>
      </div>

      <div className="control-group">
        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Sync Phone Time</span>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={!isConnected || (!hasStandardTimeService && !timeSyncCommand)}
              onClick={onSyncTime}
            >
              <Clock size={13} />
              Sync Time
            </button>
          </div>
          <div className="muted-note">
            {hasStandardTimeService
              ? 'Standard Current Time Service (0x1805) detected.'
              : timeSyncCommand
                ? `Using mapped command on ${shortUuid(timeSyncCommand.characteristicUuid)}.`
                : 'No standard Current Time service found. Discover & map "timeSync" in Protocol Lab.'}
          </div>
        </div>

        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Time Format (12h / 24h)</span>
            <div className="char-actions">
              <button
                type="button"
                className="btn btn-sm"
                disabled={!isConnected || !timeFormat12hCommand}
                onClick={() => onSetTimeFormat('12h')}
              >
                12h
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!isConnected || !timeFormat24hCommand}
                onClick={() => onSetTimeFormat('24h')}
              >
                24h
              </button>
            </div>
          </div>
          <div className="muted-note">
            {timeFormat12hCommand || timeFormat24hCommand
              ? 'Mapped time format commands ready.'
              : 'Not discovered yet — use the Time Format Discovery Lab below.'}
          </div>
        </div>

        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Time Format Experiment (LY736D)</span>
            <div className="char-actions">
              <button
                type="button"
                className="btn btn-sm"
                disabled={!isConnected}
                onClick={() => onTestSyncFormat('12h')}
              >
                Test Sync 12h
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!isConnected}
                onClick={() => onTestSyncFormat('24h')}
              >
                Test Sync 24h
              </button>
            </div>
          </div>
          <div className="muted-note">
            If the watch face does not change, the format flag is not in the time packet.
          </div>
        </div>

        {/* Time Format Discovery Lab */}
        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <FlaskConical size={14} />
              Time Format Discovery Lab
            </span>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!isConnected || !hasNordicUart}
              onClick={onReadDialInfo}
            >
              Read Dial Info (0x20)
            </button>
          </div>

          {dialInfoResponse && (
            <div className="log-bytes">
              <div>Dial Info RX: {dialInfoResponse}</div>
            </div>
          )}

          <div className="banner warning" style={{ padding: '8px 10px', fontSize: 12 }}>
            <div className="banner-left">
              <AlertTriangle size={15} />
              <div>
                Only test after 13:00, or the face will show the same 03 in both formats. Check the
                watch face after each test.
              </div>
            </div>
          </div>

          <div className="probe-table">
            {CANDIDATE_TIME_FORMAT_KEYS.map((key) => {
              const keyHex = `0x${key.toString(16).padStart(2, '0').toUpperCase()}`;
              const probe = timeFormatProbes[key];
              return (
                <div key={key} className="probe-row">
                  <div className="probe-meta">
                    <span className="mono" style={{ fontWeight: 700, fontSize: 12 }}>
                      Key {keyHex}
                    </span>
                    {probe?.testedAt && (
                      <span className="log-time">{probe.testedAt}</span>
                    )}
                    {probe?.rxAck && (
                      <span className="uuid-text">
                        RX: {probe.rxAck} {probe.hasValidAck ? '(ACK OK)' : ''}
                      </span>
                    )}
                    {probe?.hasValidAck && (
                      <label style={{ fontSize: 12, display: 'inline-flex', gap: 4, alignItems: 'center', marginTop: 2 }}>
                        <input
                          type="checkbox"
                          checked={probe.faceChanged}
                          onChange={(e) => onSetTimeFormatFaceChanged(key, e.target.checked)}
                        />
                        The watch face actually changed to 03
                      </label>
                    )}
                  </div>
                  <div className="char-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!isConnected || !hasNordicUart}
                      onClick={() => onProbeTimeFormatKey(key, 0)}
                    >
                      12h (00)
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!isConnected || !hasNordicUart}
                      onClick={() => onProbeTimeFormatKey(key, 1)}
                    >
                      24h (01)
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={!probe?.hasValidAck || !probe?.faceChanged}
                      onClick={() => onConfirmTimeFormatKey(key)}
                      title={
                        !probe?.hasValidAck
                          ? 'Waiting for RX ACK DC 00 05 12 <KEY>'
                          : !probe?.faceChanged
                            ? 'Check "The watch face actually changed to 03" first'
                            : 'Confirm and save mapping'
                      }
                    >
                      <CheckCircle2 size={12} />
                      Confirm
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* LaxaFit Pro Capture Guide */}
        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <Info size={14} />
              LaxaFit Pro Capture Guide
            </span>
          </div>
          <div className="muted-note">
            If you find a 12/24 switch in LaxaFit Pro app under Units / Time format, change it
            there once while our RX log is open, then paste the RX HEX here and we will map it.
          </div>
          <div className="control-row">
            <select
              className="select"
              style={{ width: 'auto' }}
              value={captureMode}
              onChange={(e) => setCaptureMode(e.target.value as '12h' | '24h')}
            >
              <option value="12h">12h</option>
              <option value="24h">24h</option>
            </select>
            <input
              className="input mono"
              placeholder="Paste captured HEX..."
              value={capturedHex}
              onChange={(e) => setCapturedHex(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={!capturedHex.trim()}
              onClick={handleSaveCapture}
            >
              Save Mapping
            </button>
          </div>
          {captureSaved && <div className="muted-note">{captureSaved}</div>}
        </div>
      </div>
    </section>
  );
}
