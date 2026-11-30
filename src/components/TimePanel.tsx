import { Clock } from 'lucide-react';
import { shortUuid, type MappedCommand } from '../lib/protocol';

export interface TimePanelProps {
  isConnected: boolean;
  hasStandardTimeService: boolean;
  timeSyncCommand?: MappedCommand;
  timeFormat12hCommand?: MappedCommand;
  timeFormat24hCommand?: MappedCommand;
  onSyncTime: () => void;
  onSetTimeFormat: (mode: '12h' | '24h') => void;
  onTestSyncFormat: (mode: '12h' | '24h') => void;
}

export function TimePanel({
  isConnected,
  hasStandardTimeService,
  timeSyncCommand,
  timeFormat12hCommand,
  timeFormat24hCommand,
  onSyncTime,
  onSetTimeFormat,
  onTestSyncFormat,
}: TimePanelProps) {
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
              : 'This watch firmware has no discovered 12h / 24h command yet. Map it in Protocol Lab if supported.'}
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
      </div>
    </section>
  );
}
