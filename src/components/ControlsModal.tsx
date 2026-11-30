import React from 'react';
import type { WeaponId } from '../game/types';
import { getWeaponDefinition } from '../game/weapons';

interface ControlsModalProps {
  weaponId?: WeaponId;
  masterVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  onMasterVolumeChange: (value: number) => void;
  onSfxVolumeChange: (value: number) => void;
  onAmbienceVolumeChange: (value: number) => void;
  onClose: () => void;
}

export const ControlsModal: React.FC<ControlsModalProps> = ({
  weaponId = 'spectral_daggers',
  masterVolume,
  sfxVolume,
  ambienceVolume,
  onMasterVolumeChange,
  onSfxVolumeChange,
  onAmbienceVolumeChange,
  onClose,
}) => {
  const weapon = getWeaponDefinition(weaponId);

  const bindings: Array<{ keys: string; action: string }> = [
    { keys: 'W A S D', action: 'Move' },
    { keys: 'Mouse', action: 'Look / Aim' },
    { keys: 'LMB (Hold)', action: weapon.id === 'void_reapers' ? 'Shoot' : 'Attack (3-Hit Combo)' },
    {
      keys: weapon.id === 'gravebreaker' ? 'Hold RMB' : 'RMB / K',
      action: weapon.mechanics.usesSpectralMark
        ? `${weapon.mechanics.specialName} (Marks Enemy)`
        : weapon.mechanics.specialName,
    },
    {
      keys: 'E',
      action: weapon.mechanics.usesShadowBlink
        ? 'Shadow Blink (Behind Marked Enemy + 3-Hit Combo)'
        : 'Cast (Rift Crystal · +35% Dmg)',
    },
    { keys: 'F / Q', action: 'Call (Overdrive Ultimate)' },
    { keys: 'Space', action: 'Dash (2x Dodge)' },
    { keys: 'Space + LMB', action: 'Dash-Strike' },
    { keys: 'E', action: 'Interact / Enter Door' },
    { keys: 'Tab', action: 'View Build' },
    { keys: 'Esc / P', action: 'Pause' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-5"
      style={{ backgroundColor: 'rgba(8, 10, 16, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Controls and Audio"
    >
      <div
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto p-6"
        style={{
          backgroundColor: '#0d111b',
          border: '1px solid #263146',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.82)',
        }}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#222c40]">
          <h2 className="font-display text-2xl font-bold tracking-[0.08em] text-[#f8fafc]">
            Controls
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close controls"
            className="px-3.5 py-1.5 bg-[#141a29] hover:bg-[#1e273d] border border-[#2f3c56] text-xs uppercase tracking-[0.14em] text-[#e2e8f0] cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="mt-3 divide-y divide-[#1e2638]">
          {bindings.map((row) => (
            <div key={row.action} className="py-2 flex items-center justify-between gap-4 text-sm">
              <span className="text-[#e2e8f0]">{row.action}</span>
              <span className="font-mono-num text-xs text-[#38e8f2] whitespace-nowrap">
                {row.keys}
              </span>
            </div>
          ))}
        </div>

        {/* Audio Volume Sliders */}
        <div className="mt-5 pt-4 border-t border-[#222c40] grid grid-cols-3 gap-4">
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mb-1">
              <label htmlFor="ctrl-master-vol">Master</label>
              <span className="font-mono-num text-[#38e8f2]">{Math.round(masterVolume * 100)}%</span>
            </div>
            <input
              id="ctrl-master-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={masterVolume}
              onChange={(e) => onMasterVolumeChange(parseFloat(e.target.value))}
              className="w-full accent-[#38e8f2] cursor-pointer"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mb-1">
              <label htmlFor="ctrl-sfx-vol">SFX</label>
              <span className="font-mono-num text-[#38e8f2]">{Math.round(sfxVolume * 100)}%</span>
            </div>
            <input
              id="ctrl-sfx-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={sfxVolume}
              onChange={(e) => onSfxVolumeChange(parseFloat(e.target.value))}
              className="w-full accent-[#38e8f2] cursor-pointer"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mb-1">
              <label htmlFor="ctrl-amb-vol">Music</label>
              <span className="font-mono-num text-[#38e8f2]">{Math.round(ambienceVolume * 100)}%</span>
            </div>
            <input
              id="ctrl-amb-vol"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={ambienceVolume}
              onChange={(e) => onAmbienceVolumeChange(parseFloat(e.target.value))}
              className="w-full accent-[#38e8f2] cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
