import React, { useEffect } from 'react';
import type { ActiveChamberEventView, SpecialChamberCategory } from '../game/types';

export interface ChamberEventModalProps {
  event: ActiveChamberEventView;
  chamberTotal: number;
  runSeed: number;
  onResolveOption: (optionId: string) => void;
}

const CATEGORY_ACCENT: Record<SpecialChamberCategory, string> = {
  sanctuary: '#38e8f2',
  anomaly_cache: '#7cecf4',
  corrupted_shrine: '#f43f5e',
  fracture_trial: '#f59e0b',
  elite_hunt: '#f59e0b',
  combat: '#38e8f2',
  boss: '#f43f5e',
};

export const ChamberEventModal: React.FC<ChamberEventModalProps> = ({
  event,
  chamberTotal,
  onResolveOption,
}) => {
  const accentHex = CATEGORY_ACCENT[event.category] ?? '#38e8f2';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Digit1' && event.options[0]) {
        e.preventDefault();
        onResolveOption(event.options[0].id);
      } else if (e.code === 'Digit2' && event.options[1]) {
        e.preventDefault();
        onResolveOption(event.options[1].id);
      } else if (e.code === 'Digit3' && event.options[2]) {
        e.preventDefault();
        onResolveOption(event.options[2].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event.options, onResolveOption]);

  return (
    <div
      data-testid="chamber-event-modal"
      data-event-category={event.category}
      role="dialog"
      aria-modal="true"
      aria-labelledby="chamber-event-heading"
      className="fixed inset-0 z-30 flex items-center justify-center p-5 sm:p-8"
      style={{ backgroundColor: 'rgba(8, 10, 16, 0.92)' }}
    >
      <div
        className="relative w-full max-w-3xl max-h-[calc(100vh-2rem)] overflow-y-auto results-reveal"
        style={{
          backgroundColor: '#0d111b',
          border: `1px solid ${accentHex}66`,
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.85)',
        }}
      >
        <div className="p-6 sm:p-7">
          <div className="pb-4 border-b border-[#222c40]">
            <div className="text-xs font-mono-num text-[#94a3b8]">
              Room {event.chamberNumber} of {chamberTotal}
            </div>
            <h2
              id="chamber-event-heading"
              className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-[0.08em] text-[#f8fafc]"
            >
              {event.title}
            </h2>
            <p className="mt-1.5 text-sm text-[#94a3b8] leading-relaxed">
              {event.description}
            </p>
          </div>

          {event.fragment && (
            <div
              data-testid="chamber-event-lore-fragment"
              className="mt-4 px-4 py-3 bg-[#0a0d16] border-l-2 border-[#38e8f2] border-t border-r border-b border-t-[#1e2638] border-r-[#1e2638] border-b-[#1e2638]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num uppercase tracking-[0.14em]">
                <span className="text-[#38e8f2]">
                  Recovered Transmission · {event.fragment.sectorTag}
                </span>
                <span className="text-[#64748b]">Archived in Lore</span>
              </div>
              <div className="mt-1 text-xs font-semibold text-[#e2e8f0]">
                {event.fragment.title}
              </div>
              <p className="mt-1 text-xs italic leading-relaxed text-[#94a3b8]">
                “{event.fragment.text}”
              </p>
            </div>
          )}

          <div
            className={`mt-5 grid grid-cols-1 ${
              event.options.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
            } gap-4`}
          >
            {event.options.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`chamber-event-option-${idx}`}
                data-option-id={opt.id}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onResolveOption(opt.id);
                }}
                className="flex flex-col justify-between p-4 text-left transition-all hover:-translate-y-0.5 cursor-pointer bg-[#111624] hover:bg-[#172034]"
                style={{
                  border: `1px solid ${opt.accentHex}66`,
                  boxShadow: `inset 0 2px 0 ${opt.accentHex}`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#f8fafc]">
                      {opt.label}
                    </h3>
                    <span className="font-mono-num text-xs text-[#64748b]">[{idx + 1}]</span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#20293c] space-y-2 text-xs">
                    <div className="font-medium leading-snug" style={{ color: opt.accentHex }}>
                      {opt.benefit}
                    </div>
                    {opt.costOrRisk && (
                      <div className="text-[#94a3b8] leading-snug">{opt.costOrRisk}</div>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
