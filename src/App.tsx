import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  Battery,
  Bell,
  Bluetooth,
  BluetoothConnected,
  BluetoothOff,
  CheckCircle2,
  Clock,
  Download,
  FileUp,
  Info,
  Search,
  Send,
  Sliders,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Upload,
  Vibrate,
  Watch,
  X,
} from 'lucide-react';
import './App.css';
import { useWatch } from './hooks/useWatch';
import {
  COMMAND_SLOT_LABELS,
  shortUuid,
  type CommandSlotKey,
} from './lib/protocol';

const NOT_EXPOSED_TEXT = 'Not exposed as standard service - see BLE Explorer';

const TODO_SLOTS: CommandSlotKey[] = [
  'timeSync',
  'timeFormat12h',
  'timeFormat24h',
  'findWatch',
  'brightness',
  'alarm',
  'watchFace',
  'notification',
];

export function App() {
  const {
    supported,
    status,
    error,
    setError,
    deviceInfo,
    services,
    logs,
    clearLogs,
    activeNotifyUuids,
    standardData,
    protocolMap,
    uploadProgress,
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
    runMappedCommand,
    sendTestNotification,
    uploadWatchFace,
  } = useWatch();

  // Protocol Lab state
  const [labServiceUuid, setLabServiceUuid] = useState('');
  const [labCharUuid, setLabCharUuid] = useState('');
  const [labHex, setLabHex] = useState('');
  const [labWithoutResponse, setLabWithoutResponse] = useState(false);
  const [mapSlot, setMapSlot] = useState<CommandSlotKey>('findWatch');

  // Phase 3 local inputs
  const [brightnessHex, setBrightnessHex] = useState('');
  const [alarmHex, setAlarmHex] = useState('');
  const [notifText, setNotifText] = useState('Hello from Watch Control');
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [chunkSize, setChunkSize] = useState<number>(20);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Keep Protocol Lab selectors synced with discovered services
  useEffect(() => {
    if (services.length === 0) {
      setLabServiceUuid('');
      setLabCharUuid('');
      return;
    }
    const currentSvc = services.find((s) => s.uuid === labServiceUuid) ?? services[0];
    setLabServiceUuid(currentSvc.uuid);
    const currentChar =
      currentSvc.characteristics.find((c) => c.uuid === labCharUuid) ??
      currentSvc.characteristics[0];
    setLabCharUuid(currentChar?.uuid ?? '');
  }, [services, labServiceUuid, labCharUuid]);

  const selectedLabService = services.find((s) => s.uuid === labServiceUuid);
  const selectedLabChars = selectedLabService?.characteristics ?? [];

  const handleUseInLab = (serviceUuid: string, charUuid: string) => {
    setLabServiceUuid(serviceUuid);
    setLabCharUuid(charUuid);
  };

  const handleLabWrite = async () => {
    if (!labServiceUuid || !labCharUuid) return;
    await writeHex(labServiceUuid, labCharUuid, labHex, labWithoutResponse);
  };

  const handleSaveMapping = () => {
    if (!labServiceUuid || !labCharUuid) return;
    mapCommand(mapSlot, {
      serviceUuid: labServiceUuid,
      characteristicUuid: labCharUuid,
      commandHex: labHex.trim(),
      writeWithoutResponse: labWithoutResponse,
    });
  };

  const handleImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await importProtocolMap(file);
    }
    e.target.value = '';
  };

  const isConnected = status === 'connected';
  const displayName =
    standardData.deviceName || deviceInfo?.name || 'Ultra2-EW25 Smart Watch';

  return (
    <div className="app-shell">
      {/* Top Header */}
      <header className="topbar">
        <div className="topbar-brand">
          <div className="brand-icon">
            <Watch size={20} />
          </div>
          <div className="brand-text">
            <h1>{displayName}</h1>
            <div className="brand-sub">
              {deviceInfo ? `ID: ${deviceInfo.id}` : 'Web Bluetooth BLE Controller & Explorer'}
            </div>
          </div>
        </div>

        <div className="topbar-actions">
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
            {standardData.batteryLevel !== null ? `${standardData.batteryLevel}%` : 'Battery: --'}
          </div>

          {isConnected ? (
            <button className="btn btn-danger" onClick={disconnect}>
              <BluetoothOff size={16} />
              Disconnect
            </button>
          ) : (
            <button
              className="btn btn-primary"
              onClick={connect}
              disabled={!supported || status === 'connecting'}
            >
              <Bluetooth size={16} />
              {status === 'connecting' ? 'Connecting...' : 'Connect Watch'}
            </button>
          )}
        </div>
      </header>

      {/* Banners */}
      <div className="banner-stack">
        {!supported && (
          <div className="banner error">
            <div className="banner-left">
              <AlertTriangle size={18} />
              <div>
                <strong>Web Bluetooth is not supported in this browser.</strong> Please open{' '}
                <code>http://localhost:3001</code> (or HTTPS) in <strong>Google Chrome</strong> or{' '}
                <strong>Microsoft Edge</strong> on desktop or Android.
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
            <button className="btn btn-sm" onClick={() => setError(null)} aria-label="Dismiss error">
              <X size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Main 2-Column Workspace */}
      <main className="workspace">
        {/* LEFT PANEL: Controls (Phase 2 & Phase 3 + Discovery TODO) */}
        <div className="panel-col">
          {/* Phase 2: Standard Data */}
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
                  {standardData.deviceName || deviceInfo?.name || (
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

          {/* Phase 2: Time Sync & Format */}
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
                    className="btn btn-sm btn-primary"
                    disabled={
                      !isConnected ||
                      (!standardData.hasStandardTimeService && !protocolMap.commands.timeSync)
                    }
                    onClick={syncTime}
                  >
                    <Clock size={13} />
                    Sync Time
                  </button>
                </div>
                <div className="muted-note">
                  {standardData.hasStandardTimeService
                    ? 'Standard Current Time Service (0x1805) detected.'
                    : protocolMap.commands.timeSync
                      ? `Using mapped command on ${shortUuid(protocolMap.commands.timeSync.characteristicUuid)}.`
                      : 'No standard Current Time service found. Discover & map "timeSync" in Protocol Lab.'}
                </div>
              </div>

              <div className="control-box">
                <div className="control-box-head">
                  <span className="control-box-title">Time Format (12h / 24h)</span>
                  <div className="char-actions">
                    <button
                      className="btn btn-sm"
                      disabled={!isConnected || !protocolMap.commands.timeFormat12h}
                      onClick={() => setTimeFormat('12h')}
                    >
                      12h
                    </button>
                    <button
                      className="btn btn-sm"
                      disabled={!isConnected || !protocolMap.commands.timeFormat24h}
                      onClick={() => setTimeFormat('24h')}
                    >
                      24h
                    </button>
                  </div>
                </div>
                <div className="muted-note">
                  {protocolMap.commands.timeFormat12h || protocolMap.commands.timeFormat24h
                    ? 'Mapped time format commands ready.'
                    : 'This watch firmware has no discovered 12h / 24h command yet. Map it in Protocol Lab if supported.'}
                </div>
              </div>
            </div>
          </section>

          {/* Phase 3: Watch Controls */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Sliders size={16} />
                Watch Controls
              </h2>
              <span className="phase-tag">Phase 3</span>
            </div>

            <div className="control-group">
              {/* Find Watch */}
              <div className="control-box">
                <div className="control-box-head">
                  <span className="control-box-title">Find Watch (Vibrate / Ring)</span>
                  <button
                    className="btn btn-sm"
                    disabled={!isConnected || !protocolMap.commands.findWatch}
                    onClick={() => runMappedCommand('findWatch')}
                  >
                    <Vibrate size={13} />
                    Ring Watch
                  </button>
                </div>
                <div className="muted-note">
                  {protocolMap.commands.findWatch
                    ? `Mapped: ${protocolMap.commands.findWatch.commandHex || '(custom)'}`
                    : 'Not discovered yet — map "findWatch" in Protocol Lab.'}
                </div>
              </div>

              {/* Brightness */}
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
                    disabled={!protocolMap.commands.brightness}
                  />
                  <button
                    className="btn btn-sm"
                    disabled={!isConnected || !protocolMap.commands.brightness}
                    onClick={() =>
                      runMappedCommand('brightness', brightnessHex.trim() || undefined)
                    }
                  >
                    Apply
                  </button>
                </div>
                {!protocolMap.commands.brightness && (
                  <div className="muted-note">
                    Not discovered yet — map "brightness" in Protocol Lab.
                  </div>
                )}
              </div>

              {/* Alarm List */}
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
                    disabled={!protocolMap.commands.alarm}
                  />
                  <button
                    className="btn btn-sm"
                    disabled={!isConnected || !protocolMap.commands.alarm}
                    onClick={() => runMappedCommand('alarm', alarmHex.trim() || undefined)}
                  >
                    Send
                  </button>
                </div>
                {!protocolMap.commands.alarm && (
                  <div className="muted-note">
                    Not discovered yet — map "alarm" in Protocol Lab.
                  </div>
                )}
              </div>

              {/* Watch Face Upload */}
              <div className="control-box">
                <div className="control-box-head">
                  <span className="control-box-title">Watch Face Upload (.bin / image)</span>
                  <span className="muted-note">
                    {uploadProgress ? `${uploadProgress.sent}/${uploadProgress.total}` : 'Idle'}
                  </span>
                </div>

                <input
                  type="file"
                  accept=".bin,image/*"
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
                    className="btn btn-sm btn-primary"
                    disabled={!isConnected || !protocolMap.commands.watchFace || !faceFile}
                    onClick={() => faceFile && uploadWatchFace(faceFile, chunkSize)}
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

                {!protocolMap.commands.watchFace && (
                  <div className="muted-note">
                    Not discovered yet — map "watchFace" characteristic in Protocol Lab.
                  </div>
                )}
              </div>

              {/* Send Test Notification */}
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
                    className="btn btn-sm"
                    disabled={
                      !isConnected || !protocolMap.commands.notification || !notifText.trim()
                    }
                    onClick={() => sendTestNotification(notifText.trim())}
                  >
                    <Send size={13} />
                    Send
                  </button>
                </div>
                {!protocolMap.commands.notification && (
                  <div className="muted-note">
                    Not discovered yet — map "notification" in Protocol Lab.
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Discovery TODO List */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Sparkles size={16} />
                Protocol Discovery TODO
              </h2>
            </div>

            <div className="todo-list">
              {TODO_SLOTS.map((slot) => {
                const mapped = protocolMap.commands[slot];
                return (
                  <div key={slot} className="todo-item">
                    <div>
                      <div>{COMMAND_SLOT_LABELS[slot]}</div>
                      {mapped && (
                        <div className="uuid-text">
                          {shortUuid(mapped.characteristicUuid)} · {mapped.commandHex || '(no fixed hex)'}
                        </div>
                      )}
                    </div>
                    <div className="char-actions">
                      <span className={`todo-badge ${mapped ? 'done' : 'pending'}`}>
                        {mapped ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <CheckCircle2 size={11} /> Mapped
                          </span>
                        ) : (
                          'TODO'
                        )}
                      </span>
                      {mapped && (
                        <button
                          className="btn btn-sm"
                          onClick={() => unmapCommand(slot)}
                          title="Clear mapping"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT PANEL: Phase 1 BLE Explorer + Protocol Lab + Live Log */}
        <div className="panel-col">
          {/* Phase 1: BLE Explorer */}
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
                  className="btn btn-primary btn-big-connect"
                  onClick={connect}
                  disabled={!supported || status === 'connecting'}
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
                            </div>

                            <div className="char-actions">
                              {canRead && (
                                <button
                                  className="btn btn-sm"
                                  onClick={() => readChar(svc.uuid, char.uuid)}
                                >
                                  Read
                                </button>
                              )}
                              {canNotify && (
                                <button
                                  className={`btn btn-sm ${isNotifying ? 'btn-active' : ''}`}
                                  onClick={() => toggleNotify(svc.uuid, char.uuid)}
                                >
                                  {isNotifying ? 'Stop Notify' : 'Notify'}
                                </button>
                              )}
                              <button
                                className="btn btn-sm"
                                onClick={() => handleUseInLab(svc.uuid, char.uuid)}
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

          {/* Phase 1: Protocol Lab + Export/Import */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Terminal size={16} />
                Protocol Lab & JSON Map
              </h2>
              <div className="char-actions">
                <button className="btn btn-sm" onClick={exportProtocolMap}>
                  <Download size={13} />
                  Export JSON
                </button>
                <button className="btn btn-sm" onClick={() => importInputRef.current?.click()}>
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
                  value={labServiceUuid}
                  onChange={(e) => setLabServiceUuid(e.target.value)}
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
                  value={labCharUuid}
                  onChange={(e) => setLabCharUuid(e.target.value)}
                  disabled={!isConnected || selectedLabChars.length === 0}
                >
                  {selectedLabChars.length === 0 && <option value="">Select service...</option>}
                  {selectedLabChars.map((c) => (
                    <option key={c.uuid} value={c.uuid}>
                      {c.label ? `${c.label} (${shortUuid(c.uuid)})` : c.uuid} [
                      {c.properties.join(', ')}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="lab-full">
                <label className="field-label">HEX Bytes (manual write only — never auto-sent)</label>
                <div className="control-row">
                  <input
                    className="input mono"
                    placeholder="Example: 09 0E 1E 00"
                    value={labHex}
                    onChange={(e) => setLabHex(e.target.value)}
                  />
                  <button
                    className="btn btn-primary"
                    disabled={!isConnected || !labServiceUuid || !labCharUuid}
                    onClick={handleLabWrite}
                  >
                    Write
                  </button>
                </div>
              </div>

              <div className="lab-full control-row">
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  <input
                    type="checkbox"
                    checked={labWithoutResponse}
                    onChange={(e) => setLabWithoutResponse(e.target.checked)}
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
                    {TODO_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        Save as: {COMMAND_SLOT_LABELS[slot]}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn btn-sm"
                    disabled={!labServiceUuid || !labCharUuid}
                    onClick={handleSaveMapping}
                  >
                    Save Mapping
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Phase 1: Live Log */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Terminal size={16} />
                Live BLE Log ({logs.length})
              </h2>
              <button className="btn btn-sm" onClick={clearLogs} disabled={logs.length === 0}>
                <Trash2 size={13} />
                Clear
              </button>
            </div>

            {logs.length === 0 ? (
              <div className="empty-state">
                No BLE traffic yet. Connect your watch and click Read, Notify, or Write.
              </div>
            ) : (
              <div className="log-list">
                {logs.map((entry) => (
                  <div key={entry.id} className="log-entry">
                    <div className="log-top">
                      <span className="log-time">{entry.timestamp}</span>
                      <span className={`log-dir ${entry.direction}`}>{entry.direction}</span>
                      <span>{entry.message}</span>
                    </div>
                    {entry.characteristicUuid && (
                      <div className="uuid-text">
                        char: {entry.characteristicUuid}
                      </div>
                    )}
                    {entry.hex !== undefined && (
                      <div className="log-bytes">
                        <div>HEX: {entry.hex || '(empty)'}</div>
                        <div>DEC: {entry.decimal || '(empty)'}</div>
                        <div>ASCII: {entry.ascii || '(empty)'}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default App;
