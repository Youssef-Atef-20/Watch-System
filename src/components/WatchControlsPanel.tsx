import { useState } from 'react';
import { Bell, FileUp, Send, Sliders, Sun, Vibrate } from 'lucide-react';
import type { CommandSlotKey, MappedCommand } from '../lib/protocol';

export interface WatchControlsPanelProps {
  isConnected: boolean;
  hasNordicUart: boolean;
  commands: Partial<Record<CommandSlotKey, MappedCommand>>;
  uploadProgress: { sent: number; total: number } | null;
  onPairHandshake: () => void;
  onBindHandshake: () => void;
  onRunMappedCommand: (slot: CommandSlotKey, overrideHex?: string) => void;
  onSendTestNotification: (text: string) => void;
  onUploadWatchFace: (file: File, chunkSize: number) => void;
}

export function WatchControlsPanel({
  isConnected,
  hasNordicUart,
  commands,
  uploadProgress,
  onPairHandshake,
  onBindHandshake,
  onRunMappedCommand,
  onSendTestNotification,
  onUploadWatchFace,
}: WatchControlsPanelProps) {
  const [brightnessHex, setBrightnessHex] = useState('');
  const [alarmHex, setAlarmHex] = useState('');
  const [notifText, setNotifText] = useState('Hello from Watch Control');
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [chunkSize, setChunkSize] = useState<number>(20);

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Sliders size={16} />
          Watch Controls
        </h2>
        <span className="phase-tag">Phase 3</span>
      </div>

      <div className="control-group">
        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">LY736D Pair / Bind Handshake</span>
            <div className="char-actions">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={!isConnected || !hasNordicUart}
                onClick={onPairHandshake}
              >
                Pair
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!isConnected || !hasNordicUart}
                onClick={onBindHandshake}
                title="First-time setup only (resets watch UI to default face)"
              >
                Bind
              </button>
            </div>
          </div>
          <div className="muted-note">
            {hasNordicUart
              ? 'Nordic UART detected: Pair (CD 00 06 12 01 0A 00 01 02), Bind (CD 00 02 13 01, first-time setup only).'
              : 'Requires Nordic UART service (6e400001-...).'}
          </div>
        </div>

        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Find Watch (Vibrate / Ring)</span>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!isConnected || !commands.findWatch}
              onClick={() => onRunMappedCommand('findWatch')}
            >
              <Vibrate size={13} />
              Ring Watch
            </button>
          </div>
          <div className="muted-note">
            {commands.findWatch
              ? `Mapped: ${commands.findWatch.commandHex || '(custom)'}`
              : 'Not discovered yet — map "findWatch" in Protocol Lab.'}
          </div>
        </div>

        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Brightness Control</span>
            <Sun size={14} className="muted-note" />
          </div>
          <div className="control-row">
            <input
              className="input mono"
              placeholder="HEX bytes (uses mapped if empty)"
              value={brightnessHex}
              onChange={(e) => setBrightnessHex(e.target.value)}
              disabled={!commands.brightness}
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={!isConnected || !commands.brightness}
              onClick={() =>
                onRunMappedCommand('brightness', brightnessHex.trim() || undefined)
              }
            >
              Apply
            </button>
          </div>
          {!commands.brightness && (
            <div className="muted-note">
              Not discovered yet — map "brightness" in Protocol Lab.
            </div>
          )}
        </div>

        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Alarm List / Command</span>
          </div>
          <div className="control-row">
            <input
              className="input mono"
              placeholder="Alarm HEX payload"
              value={alarmHex}
              onChange={(e) => setAlarmHex(e.target.value)}
              disabled={!commands.alarm}
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={!isConnected || !commands.alarm}
              onClick={() => onRunMappedCommand('alarm', alarmHex.trim() || undefined)}
            >
              Send
            </button>
          </div>
          {!commands.alarm && (
            <div className="muted-note">
              Not discovered yet — map "alarm" in Protocol Lab.
            </div>
          )}
        </div>

        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Watch Face Upload (.bin only)</span>
            <span className="muted-note">
              {uploadProgress ? `${uploadProgress.sent}/${uploadProgress.total}` : 'JPG disabled'}
            </span>
          </div>

          <input
            type="file"
            accept=".bin"
            onChange={(e) => setFaceFile(e.target.files?.[0] ?? null)}
            className="input"
          />

          <div className="control-row">
            <select
              className="select"
              value={chunkSize}
              onChange={(e) => setChunkSize(Number(e.target.value))}
              aria-label="Chunk size in bytes"
            >
              <option value={20}>20 bytes / chunk (BLE safe default)</option>
              <option value={128}>128 bytes / chunk</option>
              <option value={240}>240 bytes / chunk</option>
            </select>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={!isConnected || !commands.watchFace || !faceFile}
              onClick={() => faceFile && onUploadWatchFace(faceFile, chunkSize)}
            >
              <FileUp size={13} />
              Upload
            </button>
          </div>

          {uploadProgress && (
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.round((uploadProgress.sent / uploadProgress.total) * 100)}%`,
                }}
              />
            </div>
          )}

          {!commands.watchFace && (
            <div className="muted-note">
              JPG upload is not supported on this watch (requires a .bin file and a discovered
              watchFace characteristic).
            </div>
          )}
        </div>

        <div className="control-box">
          <div className="control-box-head">
            <span className="control-box-title">Send Test Notification</span>
            <Bell size={14} className="muted-note" />
          </div>
          <div className="control-row">
            <input
              className="input"
              value={notifText}
              onChange={(e) => setNotifText(e.target.value)}
              placeholder="Notification text..."
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={!isConnected || !commands.notification || !notifText.trim()}
              onClick={() => onSendTestNotification(notifText.trim())}
            >
              <Send size={13} />
              Send
            </button>
          </div>
          {!commands.notification && (
            <div className="muted-note">
              Not discovered yet — map "notification" in Protocol Lab.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
