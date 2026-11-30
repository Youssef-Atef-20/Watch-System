import { useState } from 'react';
import {
  AlertCircle,
  Battery,
  Bell,
  Bluetooth,
  CheckCircle2,
  Clock,
  ImageOff,
  Send,
  Sliders,
  Sparkles,
  Vibrate,
  Watch,
} from 'lucide-react';
import type { ConnectionStatus } from '../hooks/useWatch';
import { CANDIDATE_TIME_FORMAT_KEYS } from '../lib/protocol';

export interface SimpleModePanelProps {
  status: ConnectionStatus;
  supported: boolean;
  batteryLevel: number | null;
  timeSyncedAt: string | null;
  hasTimeSync: boolean;
  hasFindWatch: boolean;
  hasNotification: boolean;
  hasConfirmed12h: boolean;
  hasConfirmed24h: boolean;
  onConnect: () => void;
  onSyncTime: () => Promise<boolean>;
  onFindWatch: () => Promise<boolean>;
  onSendNotification: (text: string) => Promise<boolean>;
  onSetTimeFormat: (mode: '12h' | '24h') => Promise<boolean>;
  onProbeTimeFormat: (key: number, value: 0 | 1) => Promise<boolean>;
}

export function SimpleModePanel({
  status,
  supported,
  batteryLevel,
  timeSyncedAt,
  hasTimeSync,
  hasFindWatch,
  hasNotification,
  hasConfirmed12h,
  hasConfirmed24h,
  onConnect,
  onSyncTime,
  onFindWatch,
  onSendNotification,
  onSetTimeFormat,
  onProbeTimeFormat,
}: SimpleModePanelProps) {
  const [notifText, setNotifText] = useState('Hello from my computer');
  const [actionMsg, setActionMsg] = useState<{
    key: string;
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);
  const [formatTesting, setFormatTesting] = useState(false);

  const isConnected = status === 'connected';

  const handleSync = async () => {
    const ok = await onSyncTime();
    setActionMsg(
      ok
        ? { key: 'sync', tone: 'ok', text: 'Done — your watch clock is now updated.' }
        : { key: 'sync', tone: 'err', text: 'Could not update the watch time. Please try again.' },
    );
  };

  const handleFind = async () => {
    const ok = await onFindWatch();
    setActionMsg(
      ok
        ? { key: 'find', tone: 'ok', text: 'Watch vibrated.' }
        : { key: 'find', tone: 'err', text: 'Could not reach the watch. Make sure it is nearby.' },
    );
  };

  const handleNotify = async () => {
    const msg = notifText.trim();
    if (!msg) return;
    const ok = await onSendNotification(msg);
    setActionMsg(
      ok
        ? { key: 'notify', tone: 'ok', text: 'Done — check your watch screen for the alert.' }
        : { key: 'notify', tone: 'err', text: 'Could not send the alert. Please try again.' },
    );
  };

  const handleTimeFormat = async (mode: '12h' | '24h') => {
    const isMapped = mode === '12h' ? hasConfirmed12h : hasConfirmed24h;
    if (isMapped) {
      const ok = await onSetTimeFormat(mode);
      setActionMsg(
        ok
          ? { key: 'format', tone: 'ok', text: `Done — switched to ${mode === '12h' ? '12-hour' : '24-hour'} time.` }
          : { key: 'format', tone: 'err', text: 'Could not change the time format.' },
      );
      return;
    }

    setFormatTesting(true);
    setActionMsg({ key: 'format', tone: 'warn', text: 'Trying...' });
    await onProbeTimeFormat(CANDIDATE_TIME_FORMAT_KEYS[0], mode === '12h' ? 0 : 1);
    setFormatTesting(false);
    setActionMsg({
      key: 'format',
      tone: 'warn',
      text:
        mode === '12h'
          ? 'Still 24-hour — this model keeps digital faces in 24h. Try an analog watch face, it shows 1 to 12 naturally. You can change the face by holding the watch screen or using the Hiwatch Plus app.'
          : 'Not found yet — this model does not expose a confirmed 24-hour switch command.',
    });
  };

  if (!isConnected) {
    return (
      <div className="simple-wrap">
        <section className="card simple-hero">
          <div className="simple-hero-icon">
            <Watch size={34} />
          </div>
          <h2>Connect Your Smartwatch</h2>
          <p className="muted-note" style={{ maxWidth: 460, margin: '0 auto 16px' }}>
            Control your watch directly from your browser. Make sure Bluetooth is turned on and
            close or disconnect the Hiwatch Plus app on your phone first.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-touch"
            onClick={onConnect}
            disabled={!supported || status === 'connecting'}
          >
            <Bluetooth size={19} />
            {status === 'connecting' ? 'Connecting...' : 'Connect My Watch'}
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="simple-wrap">
      {/* 1. Watch Health Check */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Sparkles size={17} />
            Watch Health Check
          </h2>
          <span className="phase-tag primary">Automatic Check</span>
        </div>

        <div className="health-grid">
          <div className="health-card ok">
            <div className="health-head">
              <span className="health-badge ok">
                <CheckCircle2 size={13} /> OK
              </span>
              <strong>Connection</strong>
            </div>
            <p className="muted-note">Your watch is connected and ready to use.</p>
          </div>

          <div className={`health-card ${batteryLevel !== null ? 'ok' : 'warn'}`}>
            <div className="health-head">
              <span className={`health-badge ${batteryLevel !== null ? 'ok' : 'warn'}`}>
                {batteryLevel !== null ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                {batteryLevel !== null ? 'OK' : 'Info'}
              </span>
              <strong>Battery</strong>
            </div>
            <p className="muted-note">
              {batteryLevel !== null
                ? `Battery level is ${batteryLevel}%.`
                : 'This watch model does not share its battery percentage.'}
            </p>
          </div>

          <div className={`health-card ${timeSyncedAt ? 'ok' : 'warn'}`}>
            <div className="health-head">
              <span className={`health-badge ${timeSyncedAt ? 'ok' : 'warn'}`}>
                {timeSyncedAt ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                {timeSyncedAt ? 'OK' : 'Needs Fix'}
              </span>
              <strong>Watch Clock</strong>
            </div>
            <p className="muted-note">
              {timeSyncedAt
                ? 'Your watch clock is synced with your current time.'
                : 'Your watch clock has not been synced in this session yet.'}
            </p>
            {!timeSyncedAt && hasTimeSync && (
              <button type="button" className="btn btn-primary btn-touch-sm" onClick={handleSync}>
                <Clock size={15} />
                Fix: Sync Time Now
              </button>
            )}
          </div>

          <div className={`health-card ${hasConfirmed12h ? 'ok' : 'warn'}`}>
            <div className="health-head">
              <span className={`health-badge ${hasConfirmed12h ? 'ok' : 'warn'}`}>
                {hasConfirmed12h ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                {hasConfirmed12h ? 'OK' : 'Needs Fix'}
              </span>
              <strong>Time Format</strong>
            </div>
            <p className="muted-note">
              {hasConfirmed12h
                ? '12-hour and 24-hour switching is available.'
                : 'Your watch shows 24-hour time.'}
            </p>
            {!hasConfirmed12h && (
              <button
                type="button"
                className="btn btn-touch-sm"
                disabled={formatTesting}
                onClick={() => handleTimeFormat('12h')}
              >
                <Clock size={15} />
                {formatTesting ? 'Trying...' : 'Try 12-hour time'}
              </button>
            )}
          </div>

          <div className={`health-card ${hasNotification ? 'ok' : 'warn'}`}>
            <div className="health-head">
              <span className={`health-badge ${hasNotification ? 'ok' : 'warn'}`}>
                {hasNotification ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                {hasNotification ? 'OK' : 'Needs Fix'}
              </span>
              <strong>Notifications</strong>
            </div>
            <p className="muted-note">
              {hasNotification
                ? 'Alerts can be sent to your watch screen.'
                : 'Alerts are not ready on this watch yet.'}
            </p>
          </div>
        </div>
      </section>

      {actionMsg && (
        <div
          className={`banner ${
            actionMsg.tone === 'ok' ? 'info' : actionMsg.tone === 'warn' ? 'warning' : 'error'
          }`}
        >
          <div className="banner-left">
            {actionMsg.tone === 'ok' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <div>{actionMsg.text}</div>
          </div>
        </div>
      )}

      {/* 2. Suggestions for your watch */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Sliders size={17} />
            Suggestions for Your Watch
          </h2>
        </div>

        <div className="simple-grid">
          <div className="simple-card">
            <div className="simple-card-top">
              <Clock size={20} className="simple-icon" />
              <div>
                <h3>Sync Time</h3>
                <p className="muted-note">Set your watch clock to match your current time.</p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-touch"
              disabled={!hasTimeSync}
              onClick={handleSync}
            >
              <Clock size={16} />
              Sync Time
            </button>
          </div>

          <div className="simple-card">
            <div className="simple-card-top">
              <Vibrate size={20} className="simple-icon" />
              <div>
                <h3>Find My Watch</h3>
                <p className="muted-note">Make your watch vibrate so you can find it nearby.</p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-touch"
              disabled={!hasFindWatch}
              onClick={handleFind}
            >
              <Vibrate size={16} />
              Buzz Watch
            </button>
          </div>

          <div className="simple-card">
            <div className="simple-card-top">
              <Bell size={20} className="simple-icon" />
              <div>
                <h3>Send Test Notification</h3>
                <p className="muted-note">Send a short message to test alerts on your watch.</p>
              </div>
            </div>
            <input
              className="input"
              value={notifText}
              onChange={(e) => setNotifText(e.target.value)}
              placeholder="Type a short message..."
            />
            <button
              type="button"
              className="btn btn-touch"
              disabled={!hasNotification || !notifText.trim()}
              onClick={handleNotify}
            >
              <Send size={16} />
              Send Alert
            </button>
          </div>

          <div className="simple-card">
            <div className="simple-card-top">
              <Clock size={20} className="simple-icon" />
              <div>
                <h3>Time Format (12h / 24h)</h3>
                <p className="muted-note">
                  Test switching between 12-hour and 24-hour time on your watch.
                </p>
              </div>
            </div>
            <div className="char-actions">
              <button
                type="button"
                className="btn btn-touch-sm"
                style={{ flex: 1 }}
                disabled={formatTesting}
                onClick={() => handleTimeFormat('12h')}
              >
                {formatTesting ? 'Trying...' : 'Switch to 12-hour time'}
              </button>
              <button
                type="button"
                className="btn btn-touch-sm"
                style={{ flex: 1 }}
                disabled={formatTesting}
                onClick={() => handleTimeFormat('24h')}
              >
                {formatTesting ? 'Trying...' : 'Switch to 24-hour time'}
              </button>
            </div>
          </div>

          <div className="simple-card muted-card">
            <div className="simple-card-top">
              <ImageOff size={20} className="simple-icon" />
              <div>
                <h3>Upload Watch Face</h3>
                <p className="muted-note">
                  Not supported yet — JPG photos are disabled and this watch requires a compatible
                  .bin watch face file.
                </p>
              </div>
            </div>
            <span className="todo-badge pending">Not supported yet</span>
          </div>

          <div className="simple-card muted-card">
            <div className="simple-card-top">
              <Battery size={20} className="simple-icon" />
              <div>
                <h3>Brightness & Alarms</h3>
                <p className="muted-note">
                  Not discovered yet — adjust brightness and alarms directly on the watch or in
                  Hiwatch Plus.
                </p>
              </div>
            </div>
            <span className="todo-badge pending">Not discovered yet</span>
          </div>
        </div>
      </section>
    </div>
  );
}
