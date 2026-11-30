import { useState } from 'react';
import './App.css';
import { BleExplorer } from './components/BleExplorer';
import { Header } from './components/Header';
import { LiveLog } from './components/LiveLog';
import { ProtocolLab } from './components/ProtocolLab';
import { SimpleModePanel } from './components/SimpleModePanel';
import { StandardDataPanel } from './components/StandardDataPanel';
import { TimePanel } from './components/TimePanel';
import { TodoList } from './components/TodoList';
import { WatchControlsPanel } from './components/WatchControlsPanel';
import { useWatch } from './hooks/useWatch';

export function App() {
  const w = useWatch();
  const [mode, setMode] = useState<'simple' | 'advanced'>('simple');
  const [labSvc, setLabSvc] = useState('');
  const [labChr, setLabChr] = useState('');
  const isConnected = w.status === 'connected';
  const displayName = w.standardData.deviceName || w.deviceInfo?.name || 'Ultra2-EW25 Smart Watch';

  return (
    <div className="app-shell">
      <Header
        displayName={displayName} deviceId={w.deviceInfo?.id ?? null} status={w.status}
        batteryLevel={w.standardData.batteryLevel} supported={w.supported} error={w.error}
        mode={mode} onToggleMode={() => setMode((m) => (m === 'simple' ? 'advanced' : 'simple'))}
        onDismissError={() => w.setError(null)} onConnect={w.connect} onDisconnect={w.disconnect}
      />
      {mode === 'simple' ? (
        <SimpleModePanel
          status={w.status} supported={w.supported} batteryLevel={w.standardData.batteryLevel}
          timeSyncedAt={w.timeSyncedAt} hasTimeSync={Boolean(w.protocolMap.commands.timeSync || w.standardData.hasStandardTimeService)}
          hasFindWatch={Boolean(w.protocolMap.commands.findWatch)} hasNotification={Boolean(w.protocolMap.commands.notification)}
          hasConfirmed12h={Boolean(w.protocolMap.commands.timeFormat12h)} hasConfirmed24h={Boolean(w.protocolMap.commands.timeFormat24h)}
          onConnect={w.connect} onSyncTime={w.syncTime} onFindWatch={() => w.runMappedCommand('findWatch')}
          onSendNotification={w.sendTestNotification} onSetTimeFormat={w.setTimeFormat} onProbeTimeFormat={w.probeTimeFormatKey}
        />
      ) : (
        <main className="workspace">
          <div className="panel-col">
            <StandardDataPanel standardData={w.standardData} fallbackDeviceName={w.deviceInfo?.name ?? null} />
            <TimePanel
              isConnected={isConnected} hasNordicUart={w.hasNordicUart} hasStandardTimeService={w.standardData.hasStandardTimeService}
              timeSyncCommand={w.protocolMap.commands.timeSync} timeFormat12hCommand={w.protocolMap.commands.timeFormat12h}
              timeFormat24hCommand={w.protocolMap.commands.timeFormat24h} dialInfoResponse={w.dialInfoResponse}
              timeFormatProbes={w.timeFormatProbes} onSyncTime={w.syncTime} onSetTimeFormat={w.setTimeFormat}
              onTestSyncFormat={w.testSyncTimeFormat} onReadDialInfo={w.readDialInfo} onProbeTimeFormatKey={w.probeTimeFormatKey}
              onConfirmTimeFormatKey={w.confirmTimeFormatKey} onSetTimeFormatFaceChanged={w.setTimeFormatFaceChanged}
              onMapCapturedHex={w.mapCapturedTimeFormatHex}
            />
            <WatchControlsPanel
              isConnected={isConnected} hasNordicUart={w.hasNordicUart} commands={w.protocolMap.commands}
              uploadProgress={w.uploadProgress} onPairHandshake={w.sendPairHandshake} onBindHandshake={w.sendBindHandshake}
              onRunMappedCommand={w.runMappedCommand} onSendTestNotification={w.sendTestNotification} onUploadWatchFace={w.uploadWatchFace}
            />
            <TodoList commands={w.protocolMap.commands} onUnmapCommand={w.unmapCommand} />
          </div>
          <div className="panel-col">
            <BleExplorer
              status={w.status} services={w.services} activeNotifyUuids={w.activeNotifyUuids} readValues={w.readValues}
              onConnect={w.connect} onReadChar={w.readChar} onToggleNotify={w.toggleNotify}
              onUseInLab={(svc, chr) => { setLabSvc(svc); setLabChr(chr); }}
            />
            <ProtocolLab
              isConnected={isConnected} services={w.services} selectedServiceUuid={labSvc} selectedCharUuid={labChr}
              onSelectService={setLabSvc} onSelectChar={setLabChr} onWriteHex={w.writeHex} onMapCommand={w.mapCommand}
              onExportJson={w.exportProtocolMap} onImportJson={w.importProtocolMap}
            />
            <LiveLog logs={w.logs} onClear={w.clearLogs} />
          </div>
        </main>
      )}
    </div>
  );
}

export default App;
