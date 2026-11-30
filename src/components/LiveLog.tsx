import { Terminal, Trash2 } from 'lucide-react';
import type { LogEntry } from '../hooks/useWatch';

export interface LiveLogProps {
  logs: LogEntry[];
  onClear: () => void;
}

export function LiveLog({ logs, onClear }: LiveLogProps) {
  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Terminal size={16} />
          Live BLE Log ({logs.length})
        </h2>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onClear}
          disabled={logs.length === 0}
        >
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
                <div className="uuid-text">char: {entry.characteristicUuid}</div>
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
  );
}
