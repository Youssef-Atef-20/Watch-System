import { CheckCircle2, Sparkles, X } from 'lucide-react';
import {
  COMMAND_SLOT_LABELS,
  shortUuid,
  type CommandSlotKey,
  type MappedCommand,
} from '../lib/protocol';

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

export interface TodoListProps {
  commands: Partial<Record<CommandSlotKey, MappedCommand>>;
  onUnmapCommand: (slot: CommandSlotKey) => void;
}

export function TodoList({ commands, onUnmapCommand }: TodoListProps) {
  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Sparkles size={16} />
          Protocol Discovery TODO
        </h2>
      </div>

      <div className="todo-list">
        {TODO_SLOTS.map((slot) => {
          const mapped = commands[slot];
          return (
            <div key={slot} className="todo-item">
              <div>
                <div>{COMMAND_SLOT_LABELS[slot]}</div>
                {mapped && (
                  <div className="uuid-text">
                    {shortUuid(mapped.characteristicUuid)} ·{' '}
                    {mapped.commandHex || '(no fixed hex)'}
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
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onUnmapCommand(slot)}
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
  );
}
