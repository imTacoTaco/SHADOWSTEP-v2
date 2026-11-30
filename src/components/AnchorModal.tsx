import React, { useEffect, useRef, useState } from 'react';
import {
  PERMANENT_UPGRADE_LIST,
  getNextUpgradeCost,
  getUpgradeRank,
  type PermanentUpgradeIconId,
  type PermanentUpgradeId,
} from '../game/permanentUpgrades';
import type { UpgradePurchaseResult } from '../game/playerProfile';
import type { PlayerProfile } from '../game/types';

export interface AnchorModalProps {
  profile: PlayerProfile;
  onPurchaseUpgrade: (
    upgradeId: PermanentUpgradeId,
    expectedCurrentRank: number
  ) => UpgradePurchaseResult;
  onClose: () => void;
  closeLabel?: string;
}

const SIMPLE_UPGRADE_LABEL: Record<PermanentUpgradeId, string> = {
  vital_anchor: 'Max Health',
  lethal_resonance: 'Attack Damage',
  phase_recovery: 'Faster Dash',
  hollow_resistance: 'Armor',
  residue_affinity: 'Bonus Currency',
  defiance_echo: 'Extra Life',
};

const UpgradeIcon: React.FC<{ iconId: PermanentUpgradeIconId; active: boolean }> = ({
  iconId,
  active,
}) => {
  const stroke = active ? '#38e8f2' : '#7a879e';
  const accent = active ? '#e0fbff' : '#94a3b8';

  switch (iconId) {
    case 'vital_anchor':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <polygon points="12,2.5 20.5,12 12,21.5 3.5,12" stroke={stroke} strokeWidth="1.5" />
          <path d="M12 7.5v9M7.5 12h9" stroke={accent} strokeWidth="1.7" />
        </svg>
      );
    case 'lethal_resonance':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <path d="M5 19L18.5 5.5M14.5 5L19 5.5L18.5 10" stroke={stroke} strokeWidth="1.6" />
          <path d="M19 19L5.5 5.5" stroke={accent} strokeWidth="1.4" />
        </svg>
      );
    case 'phase_recovery':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <path d="M4 12h11M11 7l5 5-5 5" stroke={stroke} strokeWidth="1.6" />
          <path d="M16 7l5 5-5 5" stroke={accent} strokeWidth="1.5" />
        </svg>
      );
    case 'hollow_resistance':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <path
            d="M12 2.8L19.5 6.2V12.4C19.5 16.8 16.3 19.9 12 21.4C7.7 19.9 4.5 16.8 4.5 12.4V6.2L12 2.8Z"
            stroke={stroke}
            strokeWidth="1.55"
          />
        </svg>
      );
    case 'residue_affinity':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <polygon points="12,2.5 19,12 12,21.5 5,12" stroke={stroke} strokeWidth="1.5" />
          <polygon points="12,7 15.5,12 12,17 8.5,12" stroke={accent} strokeWidth="1.4" />
        </svg>
      );
    case 'defiance_echo':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <path
            d="M3.5 12h4l2.2-5.2L13 17.5l2.3-5.5h5.2"
            stroke={stroke}
            strokeWidth="1.65"
          />
        </svg>
      );
  }
};

export const AnchorModal: React.FC<AnchorModalProps> = ({
  profile,
  onPurchaseUpgrade,
  onClose,
  closeLabel = 'Back',
}) => {
  const [recentActivation, setRecentActivation] = useState<{
    upgradeId: PermanentUpgradeId;
    rank: number;
    seq: number;
  } | null>(null);
  const [balanceDelta, setBalanceDelta] = useState<{
    amount: number;
    seq: number;
  } | null>(null);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);
  const seqRef = useRef(0);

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

  useEffect(() => {
    if (!recentActivation) return;
    const t = window.setTimeout(() => setRecentActivation(null), 900);
    return () => window.clearTimeout(t);
  }, [recentActivation]);

  useEffect(() => {
    if (!balanceDelta) return;
    const t = window.setTimeout(() => setBalanceDelta(null), 1100);
    return () => window.clearTimeout(t);
  }, [balanceDelta]);

  const handlePurchase = (upgradeId: PermanentUpgradeId, currentRank: number) => {
    setErrorFeedback(null);
    const result = onPurchaseUpgrade(upgradeId, currentRank);
    if (result.ok) {
      seqRef.current += 1;
      setRecentActivation({ upgradeId, rank: result.newRank, seq: seqRef.current });
      setBalanceDelta({ amount: result.costPaid, seq: seqRef.current });
    } else if (result.errorMessage) {
      setErrorFeedback(result.errorMessage);
    }
  };

  return (
    <div
      data-testid="anchor-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="anchor-modal-heading"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(8, 10, 16, 0.92)' }}
    >
      <div
        className="relative w-full max-w-5xl max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden results-reveal"
        style={{
          backgroundColor: '#0d111b',
          border: '1px solid #263146',
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.85)',
        }}
      >
        <div className="overflow-y-auto p-6 sm:p-7">
          {/* Header */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#222c40]">
            <div>
              <h2
                id="anchor-modal-heading"
                className="font-display text-2xl sm:text-3xl font-bold tracking-[0.1em] text-[#f8fafc]"
              >
                Upgrades
              </h2>
              <div className="mt-1 text-xs text-[#94a3b8]">Permanent stats kept between runs</div>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 font-mono-num">
                {balanceDelta && (
                  <span
                    key={balanceDelta.seq}
                    data-testid="anchor-balance-delta"
                    className="text-sm font-semibold text-[#fb7185] anchor-delta-fade"
                  >
                    -{balanceDelta.amount}
                  </span>
                )}
                <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <polygon points="9,1 16.5,9 9,17 1.5,9" fill="#0f2532" stroke="#38e8f2" strokeWidth="1.4" />
                  <polygon points="9,4.5 12.5,9 9,13.5 5.5,9" fill="#38e8f2" />
                </svg>
                <span
                  data-testid="anchor-residue-balance"
                  className="text-2xl font-bold text-[#f8fafc] leading-none"
                >
                  {profile.anomalyResidue}
                </span>
              </div>

              <button
                type="button"
                data-testid="anchor-return-title"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClose();
                }}
                className="px-4 py-2 bg-[#141a29] hover:bg-[#1e273d] border border-[#2f3c56] hover:border-[#38e8f2] text-xs font-medium uppercase tracking-[0.14em] text-[#e2e8f0] transition-colors cursor-pointer"
              >
                {closeLabel === 'Return to Title' ? 'Close' : closeLabel}
              </button>
            </div>
          </div>

          {errorFeedback && (
            <div
              role="alert"
              data-testid="anchor-error-banner"
              className="mt-4 px-4 py-2.5 text-xs text-[#fecdd3] bg-[#2a1219] border border-[#f43f5e]/55"
            >
              {errorFeedback}
            </div>
          )}

          {/* Clean 3x2 Upgrade Grid */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {PERMANENT_UPGRADE_LIST.map((def) => {
              const currentRank = getUpgradeRank(profile.permanentUpgrades, def.id);
              const isMaxed = currentRank >= def.maxRank;
              const nextCost = getNextUpgradeCost(def.id, currentRank);
              const canAfford = !isMaxed && nextCost !== null && profile.anomalyResidue >= nextCost;
              const stateLabel = isMaxed ? 'maxed' : canAfford ? 'affordable' : 'unaffordable';
              const isJustActivated =
                recentActivation !== null && recentActivation.upgradeId === def.id;

              return (
                <section
                  key={def.id}
                  data-testid={`anchor-card-${def.id}`}
                  data-rank={currentRank}
                  data-max-rank={def.maxRank}
                  data-state={stateLabel}
                  className={`p-4 flex flex-col justify-between bg-[#111624] transition-colors ${
                    isJustActivated ? 'anchor-card-flash' : ''
                  }`}
                  style={{
                    border: `1px solid ${
                      isJustActivated
                        ? '#38e8f2'
                        : isMaxed
                        ? 'rgba(56, 232, 242, 0.36)'
                        : '#222c40'
                    }`,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UpgradeIcon iconId={def.iconId} active={currentRank > 0} />
                        <h3 className="font-display text-base font-bold text-[#f8fafc] truncate">
                          {SIMPLE_UPGRADE_LABEL[def.id] ?? def.name}
                        </h3>
                      </div>
                      <span
                        data-testid={`anchor-rank-${def.id}`}
                        className="font-mono-num text-xs text-[#94a3b8] shrink-0"
                      >
                        {currentRank}/{def.maxRank}
                      </span>
                    </div>

                    {/* Rank pips */}
                    <div className="mt-3 flex items-center gap-1">
                      {Array.from({ length: def.maxRank }).map((_, idx) => (
                        <span
                          key={idx}
                          className="block h-1.5 flex-1"
                          style={{
                            backgroundColor:
                              idx < currentRank ? '#38e8f2' : 'rgba(30, 38, 56, 0.95)',
                          }}
                        />
                      ))}
                    </div>

                    {/* Current -> Next */}
                    <div className="mt-4 flex items-baseline justify-between gap-2 font-mono-num text-xs">
                      <span
                        data-testid={`anchor-current-${def.id}`}
                        className="text-[#cbd5e1]"
                      >
                        {def.formatCurrentEffect(currentRank)}
                      </span>
                      {!isMaxed && (
                        <span
                          data-testid={`anchor-next-${def.id}`}
                          className="text-[#38e8f2] font-semibold"
                        >
                          → {def.formatNextEffect(currentRank)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Single Clean Action Button */}
                  <div className="mt-4 pt-3 border-t border-[#1e2738]">
                    {isMaxed ? (
                      <button
                        type="button"
                        disabled
                        data-testid={`anchor-upgrade-${def.id}`}
                        data-state="maxed"
                        className="w-full py-2 bg-[#13202c] border border-[#38e8f2]/35 text-[#38e8f2] text-xs font-semibold uppercase tracking-[0.14em] cursor-default"
                      >
                        Maxed
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        data-testid={`anchor-upgrade-${def.id}`}
                        data-state={stateLabel}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          handlePurchase(def.id, currentRank);
                        }}
                        className={
                          canAfford
                            ? 'w-full py-2 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer'
                            : 'w-full py-2 bg-[#141824] border border-[#263044] text-[#64748b] text-xs font-semibold uppercase tracking-[0.12em] cursor-not-allowed'
                        }
                      >
                        <span data-testid={`anchor-cost-${def.id}`}>
                          {canAfford ? `Upgrade · ${nextCost}` : `Need ${nextCost}`}
                        </span>
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
