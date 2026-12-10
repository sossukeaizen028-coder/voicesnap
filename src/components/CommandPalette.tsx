import React, { useEffect, useState } from 'react';
import { Command, Search, X } from 'lucide-react';

export interface PaletteCommand {
  id: string;
  label: string;
  shortcut?: string;
  category: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, commands, onClose }) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  if (!open) return null;

  const filtered = commands.filter(
    (c) =>
      c.label.toLowerCase().includes(query.toLowerCase()) ||
      c.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-label="Command Palette"
    >
      <div className="w-full max-w-xl bg-[#14171D] border border-[#252A34] rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#252A34]">
          <Search className="w-4 h-4 text-[#7C93A6]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a studio action, transition, or fix command..."
            className="flex-1 bg-transparent text-sm text-[#EDF4F6] placeholder-[#7C93A6] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Command Palette"
            className="p-1.5 rounded hover:bg-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#252A34]/60">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#7C93A6]">
              No matching commands found.
            </div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[#1B1F27] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Command className="w-3.5 h-3.5 text-[#F5B451]" />
                  <div>
                    <div className="text-sm text-[#EDF4F6] font-medium">{cmd.label}</div>
                    <div className="text-[11px] text-[#7C93A6]">{cmd.category}</div>
                  </div>
                </div>
                {cmd.shortcut && (
                  <span className="font-timecode text-[11px] text-[#7C93A6] bg-[#0A0B0D] border border-[#252A34] px-2 py-0.5 rounded">
                    {cmd.shortcut}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
