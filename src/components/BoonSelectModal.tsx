import React, { useEffect, useState } from 'react';
import {
  BOON_FAMILY_META,
  getBoonRaritySpec,
} from '../game/boonCatalog';
import type {
  BoonId,
  BoonOffer,
  CatalystOffer,
} from '../game/types';
import {
  CatalystIcon,
  FamilyIcon,
  RarityEmblem,
  SIMPLE_FAMILY_LABEL,
  SynergyIcon,
} from './BoonIcons';

/** Brief combat-to-draft lockout so stray mid-combo clicks cannot accidentally select a power. */
export const BOON_INPUT_LOCKOUT_MS = 650;

export interface BoonSelectModalProps {
  mode?: 'boon' | 'catalyst';
  chamberNumber: number;
  chamberTotal: number;
  shards: number;
  activeBoonsCount?: number;
  offers: BoonOffer[];
  catalystOffers?: CatalystOffer[];
  onSelect: (boonId: BoonId) => void;
  onSelectCatalyst?: (boonId: BoonId) => void;
  onInspectBuild?: () => void;
  onPreviewSelect?: () => void;
}

export const BoonSelectModal: React.FC<BoonSelectModalProps> = ({
  mode = 'boon',
  chamberNumber,
  chamberTotal,
  activeBoonsCount = 0,
  offers,
  catalystOffers = [],
  onSelect,
  onSelectCatalyst,
  onInspectBuild,
  onPreviewSelect,
}) => {
  const isCatalyst = mode === 'catalyst';
  const [inputReady, setInputReady] = useState(false);
  const [selectedBoonId, setSelectedBoonId] = useState<BoonId | null>(null);

  const itemIds = isCatalyst
    ? catalystOffers.map((c) => c.boonId)
    : offers.map((o) => o.id);
  const offerKey = `${mode}:${chamberNumber}:${itemIds.join(',')}`;

  useEffect(() => {
    setInputReady(false);
    setSelectedBoonId(null);
    const timer = window.setTimeout(() => {
      setInputReady(true);
    }, BOON_INPUT_LOCKOUT_MS);
    return () => window.clearTimeout(timer);
  }, [offerKey]);

  const selectedBoonOffer = !isCatalyst
    ? offers.find((o) => o.id === selectedBoonId) ?? null
    : null;
  const selectedCatalystOffer = isCatalyst
    ? catalystOffers.find((c) => c.boonId === selectedBoonId) ?? null
    : null;

  const hasSelection = isCatalyst ? !!selectedCatalystOffer : !!selectedBoonOffer;

  const handleStageOffer = (boonId: BoonId) => {
    if (!inputReady) return;
    if (boonId !== selectedBoonId) {
      setSelectedBoonId(boonId);
      onPreviewSelect?.();
    }
  };

  const handleConfirm = () => {
    if (!inputReady) return;
    if (isCatalyst && selectedCatalystOffer) {
      if (onSelectCatalyst) {
        onSelectCatalyst(selectedCatalystOffer.boonId);
      } else {
        onSelect(selectedCatalystOffer.boonId);
      }
    } else if (!isCatalyst && selectedBoonOffer) {
      onSelect(selectedBoonOffer.id);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!inputReady) return;
      if (e.code === 'Digit1' && itemIds[0]) {
        e.preventDefault();
        handleStageOffer(itemIds[0]);
      } else if (e.code === 'Digit2' && itemIds[1]) {
        e.preventDefault();
        handleStageOffer(itemIds[1]);
      } else if (e.code === 'Digit3' && itemIds[2]) {
        e.preventDefault();
        handleStageOffer(itemIds[2]);
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        if (itemIds.length === 0) return;
        e.preventDefault();
        const currentIdx = itemIds.findIndex((id) => id === selectedBoonId);
        const nextIdx =
          currentIdx === -1
            ? 0
            : (currentIdx + (e.code === 'ArrowRight' ? 1 : itemIds.length - 1)) %
              itemIds.length;
        handleStageOffer(itemIds[nextIdx]);
      } else if (e.code === 'Enter' && hasSelection) {
        e.preventDefault();
        handleConfirm();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inputReady, itemIds, selectedBoonId, hasSelection, isCatalyst, selectedBoonOffer, selectedCatalystOffer]);

  return (
    <div
      data-testid={isCatalyst ? 'catalyst-select-modal' : 'boon-select-modal'}
      data-draft-mode={mode}
      data-input-ready={inputReady ? 'true' : 'false'}
      role="dialog"
      aria-modal="true"
      aria-label={isCatalyst ? 'Upgrade a Power' : 'Choose a Power'}
      className="fixed inset-0 z-30 flex flex-col items-center justify-center p-5 sm:p-8 overflow-y-auto"
      style={{ backgroundColor: 'rgba(8, 10, 16, 0.92)' }}
    >
      <div className="w-full max-w-5xl results-reveal my-auto">
        {/* Minimal Header */}
        <div className="flex items-end justify-between gap-4 pb-4 border-b border-[#263044]">
          <div className="flex items-center gap-3">
            {isCatalyst && <CatalystIcon className="w-6 h-6 shrink-0" color="#38bdf8" />}
            <div>
              <div className="text-xs font-mono-num text-[#94a3b8]">
                Room {chamberNumber} of {chamberTotal}
              </div>
              <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-[0.08em] text-[#f8fafc]">
                {isCatalyst ? 'Upgrade a Power' : 'Choose a Power'}
              </h2>
            </div>
          </div>

          {onInspectBuild && (
            <button
              type="button"
              data-testid="draft-inspect-build-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onInspectBuild();
              }}
              className="px-4 py-2 bg-[#121724] hover:bg-[#1a2234] border border-[#2d3952] hover:border-[#38e8f2] text-xs font-medium tracking-[0.12em] uppercase text-[#cbd5e1] hover:text-[#f8fafc] transition-colors cursor-pointer whitespace-nowrap"
            >
              Build ({activeBoonsCount}) · Tab
            </button>
          )}
        </div>

        {/* 3 Clean Choice Cards */}
        {isCatalyst ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {catalystOffers.map((offer, index) => {
              const raritySpec = getBoonRaritySpec(offer.rarity);
              const familyMeta = BOON_FAMILY_META[offer.family];
              const isSelected = selectedBoonId === offer.boonId;
              const hasOtherSelection = selectedBoonId !== null && !isSelected;

              return (
                <button
                  key={offer.boonId}
                  type="button"
                  data-testid="catalyst-card"
                  data-boon-id={offer.boonId}
                  data-boon-rarity={raritySpec.id}
                  data-current-level={offer.currentLevel}
                  data-next-level={offer.nextLevel}
                  data-selected={isSelected ? 'true' : 'false'}
                  aria-pressed={isSelected}
                  disabled={!inputReady}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleStageOffer(offer.boonId);
                  }}
                  className={`flex flex-col justify-between text-left p-5 transition-all focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                    !inputReady
                      ? 'opacity-70 cursor-wait'
                      : isSelected
                      ? '-translate-y-1 cursor-pointer'
                      : hasOtherSelection
                      ? 'opacity-70 hover:opacity-100 cursor-pointer'
                      : 'hover:-translate-y-0.5 cursor-pointer'
                  }`}
                  style={{
                    backgroundColor: isSelected ? '#132030' : '#0f1420',
                    border: isSelected
                      ? '1.5px solid #38bdf8'
                      : `1px solid ${raritySpec.borderHex}`,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <FamilyIcon
                          family={offer.family}
                          color={familyMeta?.accentHex ?? '#38bdf8'}
                          className="w-6 h-6 shrink-0"
                        />
                        <span className="font-mono-num text-xs font-semibold text-[#38bdf8]">
                          Lv.{offer.currentLevel} → Lv.{offer.nextLevel}
                        </span>
                      </div>
                      <span className="font-mono-num text-xs text-[#64748b]">[{index + 1}]</span>
                    </div>

                    <h3 className="mt-4 font-display text-lg font-bold tracking-[0.04em] text-[#f8fafc]">
                      {offer.name}
                    </h3>

                    <div className="mt-4 space-y-2.5 pt-3 border-t border-[#1f293d]">
                      <div className="text-xs text-[#94a3b8] leading-snug">
                        <span className="text-[#64748b] mr-1.5">Now:</span>
                        {offer.currentSummary}
                      </div>
                      <div className="text-sm font-medium text-[#e0f2fe] leading-snug">
                        <span className="text-[#38bdf8] mr-1.5">Next:</span>
                        {offer.nextSummary}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {offers.map((offer, index) => {
              const raritySpec = getBoonRaritySpec(offer.rarity);
              const familyMeta = BOON_FAMILY_META[offer.family];
              const simpleType = SIMPLE_FAMILY_LABEL[offer.family] ?? 'Power';
              const isSelected = selectedBoonId === offer.id;
              const hasOtherSelection = selectedBoonId !== null && !isSelected;
              const isLegendary = offer.isLegendary || raritySpec.id === 'legendary';
              const primaryRelation = offer.buildRelations?.[0] ?? null;
              const showRelation =
                primaryRelation &&
                (primaryRelation.kind === 'synergy_active' ||
                  primaryRelation.kind === 'unlocks_synergy' ||
                  primaryRelation.kind === 'weapon_evolution');

              return (
                <button
                  key={offer.id}
                  type="button"
                  data-testid="boon-card"
                  data-boon-id={offer.id}
                  data-boon-family={offer.family}
                  data-boon-rarity={raritySpec.id}
                  data-synergy={offer.isSynergy ? 'true' : 'false'}
                  data-legendary={isLegendary ? 'true' : 'false'}
                  data-selected={isSelected ? 'true' : 'false'}
                  aria-pressed={isSelected}
                  disabled={!inputReady}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleStageOffer(offer.id);
                  }}
                  className={`flex flex-col justify-between text-left p-5 transition-all focus-visible:outline-2 focus-visible:outline-[#38e8f2] ${
                    !inputReady
                      ? 'opacity-70 cursor-wait'
                      : isSelected
                      ? '-translate-y-1 cursor-pointer'
                      : hasOtherSelection
                      ? 'opacity-70 hover:opacity-100 cursor-pointer'
                      : 'hover:-translate-y-0.5 cursor-pointer'
                  }`}
                  style={{
                    backgroundColor: isSelected
                      ? '#152031'
                      : isLegendary
                      ? '#1b1610'
                      : '#0f1420',
                    border: isSelected
                      ? `1.5px solid ${raritySpec.colorHex}`
                      : `1px solid ${raritySpec.borderHex}`,
                    boxShadow: isSelected
                      ? `0 18px 36px rgba(0, 0, 0, 0.72), inset 0 2px 0 ${raritySpec.colorHex}`
                      : `inset 0 2px 0 ${raritySpec.colorHex}88`,
                  }}
                >
                  <div>
                    {/* Row 1: Icon + Rarity + Key */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <FamilyIcon
                          family={offer.family}
                          color={familyMeta?.accentHex ?? offer.accentHex}
                          className="w-6 h-6 shrink-0"
                        />
                        <div
                          data-testid="boon-card-rarity-label"
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]"
                          style={{ color: raritySpec.colorHex }}
                        >
                          <RarityEmblem rarity={offer.rarity} className="w-3.5 h-3.5 shrink-0" />
                          <span>{raritySpec.label}</span>
                        </div>
                      </div>
                      <span className="font-mono-num text-xs text-[#64748b]">[{index + 1}]</span>
                    </div>

                    {/* Row 2: Simple Type + Title */}
                    <div className="mt-4">
                      <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.12em] text-[#94a3b8]">
                        <span style={{ color: familyMeta?.accentHex ?? offer.accentHex }}>
                          {simpleType}
                        </span>
                        {offer.isSynergy && (
                          <span className="inline-flex items-center gap-1 text-[#fde68a]">
                            <SynergyIcon className="w-3 h-3" />
                            Combo
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold tracking-[0.04em] text-[#f8fafc]">
                        {offer.name}
                      </h3>
                    </div>

                    {/* Row 3: Single Clear Plain-English Effect */}
                    <p className="mt-3.5 pt-3.5 border-t border-[#222c40] text-sm leading-relaxed text-[#e2e8f0]">
                      {offer.summary}
                    </p>

                    {/* Optional Single-Line Combo Callout */}
                    {showRelation && primaryRelation && (
                      <div
                        data-testid="boon-build-relation"
                        className="mt-3 text-xs font-medium text-[#7cecf4]"
                      >
                        {primaryRelation.label}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Minimal Confirmation Footer */}
        <div
          data-testid="boon-confirm-bar"
          className="mt-6 flex items-center justify-between gap-4"
        >
          <div className="text-xs text-[#94a3b8]">
            {!inputReady
              ? 'Ready in a moment…'
              : hasSelection
              ? 'Press Enter or click to confirm.'
              : 'Pick a card [1–3], then confirm.'}
          </div>

          <button
            type="button"
            data-testid="boon-confirm-btn"
            disabled={!inputReady || !hasSelection}
            onClick={(e) => {
              e.currentTarget.blur();
              handleConfirm();
            }}
            className={
              inputReady && hasSelection
                ? 'px-8 py-3 bg-[#122536] hover:bg-[#1a374f] text-[#f8fafc] border border-[#38e8f2] text-xs font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap shrink-0'
                : 'px-8 py-3 bg-[#121622] border border-[#242e42] text-[#64748b] text-xs font-semibold uppercase tracking-[0.16em] cursor-not-allowed whitespace-nowrap shrink-0'
            }
          >
            {isCatalyst
              ? selectedCatalystOffer
                ? `Upgrade ${selectedCatalystOffer.name}`
                : 'Confirm'
              : selectedBoonOffer
              ? `Choose ${selectedBoonOffer.name}`
              : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};
