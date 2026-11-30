import { useState } from 'react';
import './App.css';
import { BleExplorer } from './components/BleExplorer';
import { Header } from './components/Header';
import { LiveLog } from './components/LiveLog';
import { ProtocolLab } from './components/ProtocolLab';
import { StandardDataPanel } from './components/StandardDataPanel';
import { TimePanel } from './components/TimePanel';
import { TodoList } from './components/TodoList';
import { WatchControlsPanel } from './components/WatchControlsPanel';
import { useWatch } from './hooks/useWatch';

export function App() {
  const w = useWatch();
  const [labSvc, setLabSvc] = useState('');
  const [labChr, setLabChr] = useState('');
  const isConnected = w.status === 'connected';
  const displayName = w.standardData.deviceName || w.deviceInfo?.name || 'Ultra2-EW25 Smart Watch';

  return (
    <div className="app-shell">
      <Header
        displayName={displayName} deviceId={w.deviceInfo?.id ?? null} status={w.status}
        batteryLevel={w.standardData.batteryLevel} supported={w.supported} error={w.error}
        onDismissError={() => w.setError(null)} onConnect={w.connect} onDisconnect={w.disconnect}
      />
      <main className="workspace">
        <div className="panel-col">
          <StandardDataPanel standardData={w.standardData} fallbackDeviceName={w.deviceInfo?.name ?? null} />
          <TimePanel
            isConnected={isConnected} hasStandardTimeService={w.standardData.hasStandardTimeService}
            timeSyncCommand={w.protocolMap.commands.timeSync}
            timeFormat12hCommand={w.protocolMap.commands.timeFormat12h}
            timeFormat24hCommand={w.protocolMap.commands.timeFormat24h}
            onSyncTime={w.syncTime} onSetTimeFormat={w.setTimeFormat}
            onTestSyncFormat={w.testSyncTimeFormat}
          />
          <WatchControlsPanel
            isConnected={isConnected} hasNordicUart={w.hasNordicUart}
            commands={w.protocolMap.commands} uploadProgress={w.uploadProgress}
            onPairHandshake={w.sendPairHandshake} onBindHandshake={w.sendBindHandshake}
            onRunMappedCommand={w.runMappedCommand} onSendTestNotification={w.sendTestNotification}
            onUploadWatchFace={w.uploadWatchFace}
          />
          <TodoList commands={w.protocolMap.commands} onUnmapCommand={w.unmapCommand} />
        </div>
        <div className="panel-col">
          <BleExplorer
            status={w.status} services={w.services} activeNotifyUuids={w.activeNotifyUuids}
            readValues={w.readValues} onConnect={w.connect} onReadChar={w.readChar}
            onToggleNotify={w.toggleNotify} onUseInLab={(svc, chr) => { setLabSvc(svc); setLabChr(chr); }}
          />
          <ProtocolLab
            isConnected={isConnected} services={w.services} selectedServiceUuid={labSvc}
            selectedCharUuid={labChr} onSelectService={setLabSvc} onSelectChar={setLabChr}
            onWriteHex={w.writeHex} onMapCommand={w.mapCommand}
            onExportJson={w.exportProtocolMap} onImportJson={w.importProtocolMap}
          />
          <LiveLog logs={w.logs} onClear={w.clearLogs} />
        </div>
      </main>
    </div>
  );
}

export default App;
