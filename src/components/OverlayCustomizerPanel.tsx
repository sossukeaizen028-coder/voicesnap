import React, { useRef } from 'react';
import { ImagePlus, Palette, Trash2, UserCheck } from 'lucide-react';
import type { OverlayItem } from '../types/studio';

interface OverlayCustomizerPanelProps {
  overlays: OverlayItem[];
  selectedOverlayId: string | null;
  defaultChannelLogo?: string;
  onSelectOverlay: (id: string) => void;
  onUpdateOverlay: (id: string, patch: Partial<OverlayItem>) => void;
  onDeleteOverlay: (id: string) => void;
}

const ACCENT_SWATCHES = ['#F5B451', '#7FE3F0', '#FF4D57', '#34D399', '#EDF4F6'];

export const OverlayCustomizerPanel: React.FC<OverlayCustomizerPanelProps> = ({
  overlays,
  selectedOverlayId,
  defaultChannelLogo,
  onSelectOverlay,
  onUpdateOverlay,
  onDeleteOverlay,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const selected = overlays.find((o) => o.id === selectedOverlayId) ?? overlays[0] ?? null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateOverlay(selected.id, { logoUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  if (overlays.length === 0) {
    return (
      <div className="p-4 rounded-lg bg-[#0A0B0D] border border-[#252A34] text-xs text-[#7C93A6] space-y-2">
        <div className="font-semibold text-[#EDF4F6]">No Active Motion Overlays Yet</div>
        <p>
          Open the <span className="text-[#F5B451]">Motion</span> tab on the left dock to add Subscribe, Like, Handle, or Split-Banner overlays, then customize your logo, name, and handle here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Overlay Selector Pills */}
      <div className="flex flex-wrap gap-1.5">
        {overlays.map((ov) => (
          <button
            key={ov.id}
            type="button"
            onClick={() => onSelectOverlay(ov.id)}
            className={`px-2.5 py-1 rounded text-[11px] font-medium border truncate max-w-[155px] ${
              selected?.id === ov.id
                ? 'bg-[#7FE3F0]/15 border-[#7FE3F0] text-[#7FE3F0]'
                : 'bg-[#0A0B0D] border-[#252A34] text-[#7C93A6] hover:text-[#EDF4F6]'
            }`}
          >
            {ov.label || ov.kind}
          </button>
        ))}
      </div>

      {selected && (
        <div className="p-3.5 rounded-lg bg-[#0A0B0D] border border-[#252A34] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#EDF4F6] flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#F5B451]" />
              Customize Motion Overlay &amp; Brand
            </span>
            <button
              type="button"
              onClick={() => onDeleteOverlay(selected.id)}
              aria-label="Delete Selected Overlay"
              className="inline-flex items-center gap-1 text-[11px] text-[#FF4D57] hover:underline"
            >
              <Trash2 className="w-3 h-3" />
              Remove
            </button>
          </div>

          {/* Personal Logo Upload Row */}
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#14171D] border border-[#252A34]">
            <div className="flex items-center gap-2.5">
              {(selected.logoUrl || defaultChannelLogo) && (
                <img
                  src={selected.logoUrl || defaultChannelLogo}
                  alt="Overlay Logo"
                  className="w-9 h-9 rounded-full object-cover border border-[#252A34]"
                />
              )}
              <div>
                <div className="text-[11px] font-medium text-[#EDF4F6]">Personal Logo / Avatar</div>
                <div className="text-[10px] text-[#7C93A6]">Stored 100% offline in project</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0A0B0D] border border-[#252A34] text-[11px] text-[#7FE3F0] hover:border-[#7FE3F0]"
              >
                <ImagePlus className="w-3 h-3" />
                Upload Logo
              </button>
            </div>
          </div>

          {/* Creator Name, @Handle, Main Text, Subtitle, Badge */}
          <div className="grid grid-cols-2 gap-2.5 text-[11px] text-[#7C93A6]">
            <label>
              Creator / Channel Name
              <input
                type="text"
                value={selected.creatorName ?? ''}
                onChange={(e) => onUpdateOverlay(selected.id, { creatorName: e.target.value })}
                placeholder="e.g. VocalSnap Studio"
                className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
              />
            </label>
            <label>
              Social @Handle
              <input
                type="text"
                value={selected.handleText ?? ''}
                onChange={(e) => onUpdateOverlay(selected.id, { handleText: e.target.value })}
                placeholder="e.g. @YourHandle"
                className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
              />
            </label>
            <label className="col-span-2">
              Headline / CTA / Banner Text
              <input
                type="text"
                value={selected.label}
                onChange={(e) => onUpdateOverlay(selected.id, { label: e.target.value })}
                className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
              />
            </label>
            <label>
              Subtitle / Tagline
              <input
                type="text"
                value={selected.subtitle ?? ''}
                onChange={(e) => onUpdateOverlay(selected.id, { subtitle: e.target.value })}
                className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
              />
            </label>
            <label>
              Badge Tag
              <input
                type="text"
                value={selected.badgeText ?? ''}
                onChange={(e) => onUpdateOverlay(selected.id, { badgeText: e.target.value })}
                placeholder="BELL ON / +10K"
                className="mt-1 w-full bg-[#14171D] border border-[#252A34] rounded px-2 py-1.5 text-xs text-[#EDF4F6]"
              />
            </label>
          </div>

          {/* Accent Color & Position / Scale */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#7C93A6]">
              <span className="inline-flex items-center gap-1">
                <Palette className="w-3 h-3 text-[#F5B451]" />
                Accent Color
              </span>
              <div className="flex items-center gap-1.5">
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() => onUpdateOverlay(selected.id, { accentColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-4 h-4 rounded-full border ${
                      selected.accentColor === hex ? 'border-white scale-110' : 'border-[#252A34]'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom Overlay Accent Color"
                  value={selected.accentColor || '#F5B451'}
                  onChange={(e) => onUpdateOverlay(selected.id, { accentColor: e.target.value })}
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px] text-[#7C93A6]">
              <label>
                Pos X ({selected.xPct}%)
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={selected.xPct}
                  onChange={(e) => onUpdateOverlay(selected.id, { xPct: Number(e.target.value) })}
                  className="studio-range w-full mt-1"
                />
              </label>
              <label>
                Pos Y ({selected.yPct}%)
                <input
                  type="range"
                  min={10}
                  max={92}
                  value={selected.yPct}
                  onChange={(e) => onUpdateOverlay(selected.id, { yPct: Number(e.target.value) })}
                  className="studio-range w-full mt-1"
                />
              </label>
              <label>
                Scale ({selected.scale.toFixed(2)}x)
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={selected.scale}
                  onChange={(e) => onUpdateOverlay(selected.id, { scale: Number(e.target.value) })}
                  className="studio-range w-full mt-1"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
