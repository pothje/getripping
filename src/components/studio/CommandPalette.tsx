import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import {
  filterCommandPaletteActions,
  type CommandPaletteAction,
} from '../../utils/efficiencyEngine';

export interface ExecutableCommandAction extends CommandPaletteAction {
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  actions: ExecutableCommandAction[];
}

export function CommandPalette({ open, onClose, actions }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(
    () => filterCommandPaletteActions(actions, query),
    [actions, query]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((idx) => (filtered.length > 0 ? (idx + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((idx) =>
        filtered.length > 0 ? (idx - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].run();
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı Komut Paleti"
      data-testid="command-palette-modal"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[#1C1917]/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl bg-[#FFFFFF] border border-[#D6CEBE] rounded-sm shadow-lg overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#ECE7DC]">
          <Search className="w-4 h-4 text-[#78716C] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Modül, Otopilot, 7 Günlük Fabrika, Marka DNA veya dışa aktarım ara..."
            aria-label="Komut ara"
            className="w-full text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Komut paletini kapat"
            className="p-1 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#F0EBE1]">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#78716C]">
              “{query}” ile eşleşen komut bulunamadı.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active ? 'bg-[#F5F2EB]' : 'bg-[#FFFFFF]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase text-[#1E3A8A]">
                        {item.category}
                      </span>
                      <span className="text-sm font-medium text-[#1C1917] truncate">
                        {item.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] truncate mt-0.5">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] text-[#78716C]">
                    {item.shortcut && <span>{item.shortcut}</span>}
                    {active && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-[#1C1917]" aria-hidden="true" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-[#FAF8F4] border-t border-[#ECE7DC] flex items-center justify-between text-[11px] text-[#78716C] font-mono">
          <span>↑↓ gezin · Enter çalıştır · Esc kapat</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
