import {
  AlertTriangle,
  Battery,
  Bluetooth,
  BluetoothOff,
  Info,
  Watch,
  X,
} from 'lucide-react';
import type { ConnectionStatus } from '../hooks/useWatch';

export interface HeaderProps {
  displayName: string;
  deviceId: string | null;
  status: ConnectionStatus;
  batteryLevel: number | null;
  supported: boolean;
  error: string | null;
  mode: 'simple' | 'advanced';
  onToggleMode: () => void;
  onDismissError: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function Header({
  displayName,
  deviceId,
  status,
  batteryLevel,
  supported,
  error,
  mode,
  onToggleMode,
  onDismissError,
  onConnect,
  onDisconnect,
}: HeaderProps) {
  const isConnected = status === 'connected';
  const secureContext = typeof window !== 'undefined' ? window.isSecureContext : false;
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <>
      <header className="topbar">
        <div className="topbar-brand">
          <div className="brand-icon">
            <Watch size={20} />
          </div>
          <div className="brand-text">
            <h1>{displayName}</h1>
            <div className="brand-sub">
              {mode === 'simple'
                ? 'Smartwatch Companion'
                : deviceId
                  ? `ID: ${deviceId}`
                  : 'Web Bluetooth BLE Controller & Explorer'}
            </div>
            {mode === 'advanced' && (
              <div className="brand-sub mono" style={{ fontSize: 11, marginTop: 2 }}>
                Bluetooth supported: {supported ? 'yes' : 'no'} | Secure context:{' '}
                {secureContext ? 'yes' : 'no'} | URL: {currentUrl}
              </div>
            )}
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className={`btn btn-sm ${mode === 'advanced' ? 'btn-active' : ''}`}
            onClick={onToggleMode}
          >
            {mode === 'simple' ? 'Advanced Mode' : 'Simple Mode'}
          </button>
          <div className={`status-pill ${status}`}>
            <span className="status-dot" />
            {status === 'connected'
              ? 'Connected'
              : status === 'connecting'
                ? 'Connecting...'
                : 'Disconnected'}
          </div>

          <div className="battery-pill">
            <Battery size={15} />
            {batteryLevel !== null ? `${batteryLevel}%` : 'Battery: --'}
          </div>

          {isConnected ? (
            <button type="button" className="btn btn-danger" onClick={onDisconnect}>
              <BluetoothOff size={16} />
              Disconnect
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onConnect}
              disabled={status === 'connecting'}
            >
              <Bluetooth size={16} />
              {status === 'connecting' ? 'Connecting...' : 'Connect Watch'}
            </button>
          )}
        </div>
      </header>

      <div className="banner-stack">
        {!supported && (
          <div className="banner error">
            <div className="banner-left">
              <AlertTriangle size={18} />
              <div>
                Web Bluetooth not supported in this browser. Use Chrome / Edge on localhost or
                HTTPS.
              </div>
            </div>
          </div>
        )}

        {!isConnected && supported && (
          <div className="banner info">
            <div className="banner-left">
              <Info size={18} />
              <div>
                <strong>Before connecting:</strong> Disconnect or force-close the{' '}
                <strong>Hiwatch Plus</strong> app on your phone. BLE allows only one central
                connection at a time, so the watch will not appear or will fail to connect if
                Hiwatch Plus is still connected.
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="banner error">
            <div className="banner-left">
              <AlertTriangle size={18} />
              <div>{error}</div>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onDismissError}
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
