import React, { useEffect, useRef, useState } from 'react';
import {
  BOON_CATALOG,
  getBoonRaritySpec,
} from '../game/boonCatalog';
import type { OfficialRunResults } from '../game/residueEconomy';
import { RarityEmblem } from './BoonIcons';

export interface RunResultsModalProps {
  results: OfficialRunResults;
  onReturnAnchorHub: () => void;
  onStartNewRun: () => void;
  onReturnTitle: () => void;
}

function formatDuration(sec: number): string {
  const whole = Math.max(0, Math.floor(sec));
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const RunResultsModal: React.FC<RunResultsModalProps> = ({
  results,
  onReturnAnchorHub,
  onStartNewRun,
  onReturnTitle,
}) => {
  const isVictory = results.outcome === 'completed';
  const ledger = results.ledger;
  const accentHex = isVictory ? '#38e8f2' : '#f43f5e';

  const [displayedAwarded, setDisplayedAwarded] = useState(0);
  const [displayedBalance, setDisplayedBalance] = useState(results.previousPermanentResidue);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startTs = performance.now();
    const durationMs = 550;
    const prevBal = results.previousPermanentResidue;
    const targetBal = results.updatedPermanentResidue;
    const targetAward = ledger.settledResidue;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayedAwarded(Math.round(targetAward * eased));
      setDisplayedBalance(Math.round(prevBal + (targetBal - prevBal) * eased));
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      }
    };
    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [results.previousPermanentResidue, results.updatedPermanentResidue, ledger.settledResidue]);

  const breakdownRows = [
    { key: 'standard', label: 'Enemies', amount: ledger.standardEnemyResidue },
    { key: 'elite', label: 'Elites', amount: ledger.eliteEnemyResidue },
    { key: 'boss', label: 'Bosses', amount: ledger.bossResidue },
    { key: 'chamber', label: `Rooms (${ledger.chambersCleared})`, amount: ledger.chamberClearResidue },
    { key: 'event', label: 'Bonus Rooms', amount: ledger.specialEventResidue },
    { key: 'completion', label: 'Victory Bonus', amount: ledger.completionBonus },
    { key: 'affinity', label: 'Upgrade Bonus', amount: ledger.affinityBonusResidue },
  ].filter((row) => row.amount > 0);

  return (
    <div
      data-testid="run-results-modal"
      data-outcome={results.outcome}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(8, 10, 16, 0.92)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Victory' : 'Defeated'}
    >
      <div
        className="relative w-full max-w-4xl max-h-[calc(100vh-2rem)] overflow-y-auto results-reveal"
        style={{
          backgroundColor: '#0d111b',
          border: `1px solid ${accentHex}66`,
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.85)',
        }}
      >
        <div className="p-6 sm:p-7">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#222c40]">
            <div className="min-w-0">
              <div
                data-testid="results-weapon-used"
                data-weapon={results.weaponId}
                className="text-xs font-medium text-[#38e8f2]"
              >
                {results.weaponName}
              </div>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-[0.08em] text-[#f8fafc]">
                {isVictory ? 'Victory' : `Defeated · Room ${results.chambersReached}/${results.chambersTotal}`}
              </h2>
            </div>

            <div className="shrink-0 text-right font-mono-num">
              <div className="text-xs text-[#94a3b8]">Time</div>
              <div className="text-2xl font-semibold text-[#f8fafc]">
                {formatDuration(results.durationSeconds)}
              </div>
            </div>
          </div>

          {/* 2-Column Body */}
          <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Core Stats + Powers */}
            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-4 gap-3">
                <div className="p-3 bg-[#111624] border border-[#20293c]">
                  <div className="font-mono-num text-xl font-semibold text-[#f8fafc]">
                    {results.totalEnemiesDefeated}
                  </div>
                  <div className="mt-0.5 text-xs text-[#94a3b8]">Kills</div>
                </div>
                <div className="p-3 bg-[#111624] border border-[#20293c]">
                  <div className="font-mono-num text-xl font-semibold text-[#38e8f2]">
                    {results.chambersCleared}/{results.chambersTotal}
                  </div>
                  <div className="mt-0.5 text-xs text-[#94a3b8]">Rooms</div>
                </div>
                <div className="p-3 bg-[#111624] border border-[#20293c]">
                  <div className="font-mono-num text-xl font-semibold text-[#e2e8f0]">
                    {Math.round(results.damageDealt ?? 0)}
                  </div>
                  <div className="mt-0.5 text-xs text-[#94a3b8]">Damage</div>
                </div>
                <div className="p-3 bg-[#111624] border border-[#20293c]">
                  <div className="font-mono-num text-xl font-semibold text-[#f59e0b]">
                    {results.maxCombo ?? 0}×
                  </div>
                  <div className="mt-0.5 text-xs text-[#94a3b8]">Best Combo</div>
                </div>
              </div>

              {results.activatedSynergies && results.activatedSynergies.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#f59e0b]">
                    Combos:
                  </span>
                  {results.activatedSynergies.map((synId) => (
                    <span
                      key={synId}
                      className="px-2.5 py-0.5 text-xs font-medium text-[#fde68a] bg-[#211a11] border border-[#f59e0b]/50"
                    >
                      {BOON_CATALOG[synId]?.name ?? synId}
                    </span>
                  ))}
                </div>
              )}

              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#94a3b8] mb-2">
                  Powers ({results.acquiredBoons.length})
                </div>
                {results.acquiredBoons.length > 0 ? (
                  <ul className="divide-y divide-[#1e2638] max-h-44 overflow-y-auto pr-1">
                    {results.acquiredBoons.map((boon) => {
                      const raritySpec = getBoonRaritySpec(boon.rarity);
                      return (
                        <li
                          key={boon.id}
                          className="py-1.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <RarityEmblem rarity={boon.rarity} className="w-3.5 h-3.5 shrink-0" />
                            <span className="font-medium text-[#f1f5f9] truncate">{boon.name}</span>
                            {boon.level > 1 && (
                              <span className="font-mono-num text-[11px] text-[#38bdf8]">
                                Lv.{boon.level}
                              </span>
                            )}
                          </div>
                          <span
                            className="font-mono-num text-[11px] shrink-0"
                            style={{ color: raritySpec.colorHex }}
                          >
                            {boon.shortStat}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-xs text-[#64748b]">No powers collected.</p>
                )}
              </div>
            </div>

            {/* RIGHT: Clean Currency Rewards */}
            <div className="lg:col-span-5 lg:pl-6 lg:border-l lg:border-[#222c40] space-y-4">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#94a3b8]">
                Currency Earned
              </div>

              <div className="divide-y divide-[#1e2638]" data-testid="results-residue-breakdown">
                {breakdownRows.length > 0 ? (
                  breakdownRows.map((row) => (
                    <div
                      key={row.key}
                      className="py-1.5 flex items-center justify-between text-xs"
                    >
                      <span className="text-[#cbd5e1]">{row.label}</span>
                      <span className="font-mono-num font-semibold text-[#e2e8f0]">
                        +{row.amount}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="py-2 text-xs text-[#64748b]">No currency earned this run.</div>
                )}
              </div>

              <div className="pt-3 border-t border-[#2a364d] flex items-center justify-between">
                <span className="text-sm font-semibold text-[#f8fafc]">Earned</span>
                <div className="flex items-center gap-1.5 font-mono-num">
                  <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <polygon points="8,1 14,8 8,15 2,8" fill="#102936" stroke="#38e8f2" strokeWidth="1.4" />
                    <polygon points="8,4 11,8 8,12 5,8" fill="#38e8f2" />
                  </svg>
                  <span
                    data-testid="results-final-awarded"
                    className="text-2xl font-bold text-[#38e8f2]"
                  >
                    +{displayedAwarded}
                  </span>
                </div>
              </div>

              <div className="p-3.5 bg-[#111624] border border-[#222c40] flex items-center justify-between">
                <span className="text-xs text-[#94a3b8]">Total Banked</span>
                <span
                  data-testid="results-permanent-balance"
                  className="font-mono-num text-xl font-bold text-[#f8fafc]"
                >
                  {displayedBalance}
                </span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 pt-4 border-t border-[#222c40] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="results-return-title"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className="px-4 py-2.5 bg-transparent hover:bg-[#171d2c] border border-[#263044] text-[#94a3b8] hover:text-[#f8fafc] text-xs font-medium uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              Title
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="results-return-anchor"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReturnAnchorHub();
                }}
                className="px-5 py-2.5 bg-[#141a29] hover:bg-[#1e273d] border border-[#2f3c56] text-[#e2e8f0] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                Safehouse
              </button>

              <button
                type="button"
                data-start="true"
                data-testid="results-start-new-run"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartNewRun();
                }}
                className="px-7 py-2.5 bg-[#12222d] hover:bg-[#193242] border text-[#f8fafc] text-xs font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer"
                style={{ borderColor: accentHex }}
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
