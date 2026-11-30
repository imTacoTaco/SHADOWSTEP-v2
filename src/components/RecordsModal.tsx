import React, { useEffect, useState } from 'react';
import { BOON_CATALOG } from '../game/boonCatalog';
import { buildAnchorRecordsViewModel } from '../game/hubInteraction';
import type { PlayerProfile } from '../game/types';
import { CodexPanel } from './CodexModal';

export interface RecordsModalProps {
  profile: PlayerProfile;
  onClose: () => void;
  closeLabel?: string;
  initialTab?: 'archive' | 'codex';
}

function formatDuration(sec: number): string {
  const whole = Math.max(0, Math.floor(sec));
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function formatEnemyName(id: string): string {
  return id
    .split('_')
    .map((part) => (part.length > 0 ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

export const RecordsModal: React.FC<RecordsModalProps> = ({
  profile,
  onClose,
  initialTab = 'archive',
}) => {
  const [activeTab, setActiveTab] = useState<'archive' | 'codex'>(initialTab);
  const vm = buildAnchorRecordsViewModel(profile);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const metrics: Array<{ label: string; value: string; accent?: string }> = [
    { label: 'Runs', value: String(vm.runsStarted) },
    { label: 'Wins', value: String(vm.runsCompleted), accent: '#38e8f2' },
    { label: 'Losses', value: String(vm.runsFailed), accent: '#f43f5e' },
    { label: 'Bosses', value: String(vm.bossesDefeated), accent: '#f43f5e' },
    { label: 'Kills', value: String(vm.enemiesDefeated) },
    { label: 'Best Room', value: String(vm.highestChamberReached), accent: '#38e8f2' },
    {
      label: 'Best Time',
      value: vm.bestCompletionTimeSec !== null ? formatDuration(vm.bestCompletionTimeSec) : '—',
      accent: '#7cecf4',
    },
    { label: 'Total Currency', value: String(vm.lifetimeResidue), accent: '#38e8f2' },
  ];

  return (
    <div
      data-testid="records-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="records-modal-heading"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{
        background: 'rgba(8, 10, 16, 0.88)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        className="relative w-full max-w-4xl max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden results-reveal"
        style={{
          backgroundColor: 'rgba(13, 16, 24, 0.98)',
          border: '1px solid rgba(183, 132, 247, 0.28)',
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.84)',
        }}
      >
        <div className="overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#232b3e]">
            <div className="flex flex-wrap items-center gap-4">
              <h2
                id="records-modal-heading"
                className="font-display text-2xl font-bold tracking-[0.12em] text-[#f8fafc]"
              >
                {activeTab === 'codex' ? 'GUIDE' : 'STATS'}
              </h2>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="records-tab-archive"
                  onClick={() => setActiveTab('archive')}
                  className="px-3.5 py-1.5 text-xs font-medium tracking-[0.06em] transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeTab === 'archive' ? '#1c1830' : '#101420',
                    border: `1px solid ${activeTab === 'archive' ? '#b784f7' : '#2a3347'}`,
                    color: activeTab === 'archive' ? '#f8fafc' : '#94a3b8',
                  }}
                >
                  Stats
                </button>
                <button
                  type="button"
                  data-testid="records-tab-codex"
                  onClick={() => setActiveTab('codex')}
                  className="px-3.5 py-1.5 text-xs font-medium tracking-[0.06em] transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeTab === 'codex' ? '#162534' : '#101420',
                    border: `1px solid ${activeTab === 'codex' ? '#38e8f2' : '#2a3347'}`,
                    color: activeTab === 'codex' ? '#f8fafc' : '#94a3b8',
                  }}
                >
                  Guide
                </button>
              </div>
            </div>

            <button
              type="button"
              data-testid="records-close-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              className="px-3.5 py-1.5 bg-[#161b28] hover:bg-[#202739] border border-[#334155] text-[#e2e8f0] text-xs font-medium transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>

          {activeTab === 'codex' ? (
            <div className="mt-4">
              <CodexPanel profile={profile} />
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {metrics.map((m) => (
                  <div
                    key={m.label}
                    className="p-3.5"
                    style={{
                      backgroundColor: '#101420',
                      border: '1px solid #242c3e',
                    }}
                  >
                    <div className="text-xs text-[#94a3b8]">{m.label}</div>
                    <div
                      className="mt-1 font-mono-num text-2xl font-bold"
                      style={{ color: m.accent ?? '#f8fafc' }}
                    >
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-[#101420] border border-[#232c3f]">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="text-xs font-semibold text-[#cbd5e1]">Enemies Seen</h3>
                    <span className="font-mono-num text-xs text-[#b784f7]">
                      {vm.discoveredEnemies.length}
                    </span>
                  </div>
                  {vm.discoveredEnemies.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {vm.discoveredEnemies.map((enemyId) => (
                        <span
                          key={enemyId}
                          className="px-2.5 py-1 text-xs text-[#e2e8f0] bg-[#161d2c] border border-[#2d374c]"
                        >
                          {formatEnemyName(enemyId)}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748b]">None yet.</p>
                  )}
                </div>

                <div className="p-4 bg-[#101420] border border-[#232c3f]">
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="text-xs font-semibold text-[#cbd5e1]">Powers Found</h3>
                    <span className="font-mono-num text-xs text-[#38e8f2]">
                      {vm.discoveredBoons.length}
                    </span>
                  </div>
                  {vm.discoveredBoons.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                      {vm.discoveredBoons.map((boonId) => {
                        const entry = BOON_CATALOG[boonId as keyof typeof BOON_CATALOG];
                        return (
                          <span
                            key={boonId}
                            className="px-2.5 py-1 text-xs text-[#e2e8f0] bg-[#161d2c]"
                            style={{
                              borderLeft: `2px solid ${entry?.accentHex ?? '#38e8f2'}`,
                              borderTop: '1px solid #283145',
                              borderRight: '1px solid #283145',
                              borderBottom: '1px solid #283145',
                            }}
                          >
                            {entry?.name ?? boonId}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748b]">None yet.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
