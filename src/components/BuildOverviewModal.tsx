import React, { useEffect, useState } from 'react';
import { getArtifactDefinition } from '../game/artifacts';
import {
  BOON_CATALOG,
  BOON_FAMILY_META,
  getBoonRaritySpec,
} from '../game/boonCatalog';
import type {
  ActiveBoon,
  ActiveCorruptionModifier,
  ArtifactId,
  BoonId,
  ResolvedBuildStats,
  SynergyProgressInfo,
  WeaponAspectId,
  WeaponId,
} from '../game/types';
import { getWeaponAspectDefinition } from '../game/weaponAspects';
import { getWeaponDefinition } from '../game/weapons';
import {
  FamilyIcon,
  RarityEmblem,
  SIMPLE_FAMILY_LABEL,
  SynergyIcon,
} from './BoonIcons';

export interface BuildOverviewModalProps {
  weaponId: WeaponId;
  aspectId: WeaponAspectId;
  artifactId: ArtifactId | null;
  runSeed: number;
  chamberNumber: number;
  chamberTotal: number;
  shards: number;
  activeBoons: ActiveBoon[];
  activeCorruptions: ActiveCorruptionModifier[];
  resolvedBuildStats: ResolvedBuildStats;
  synergyProgress: SynergyProgressInfo[];
  onClose: () => void;
}

export const BuildOverviewModal: React.FC<BuildOverviewModalProps> = ({
  weaponId,
  aspectId,
  artifactId,
  chamberNumber,
  chamberTotal,
  activeBoons,
  activeCorruptions,
  resolvedBuildStats,
  synergyProgress,
  onClose,
}) => {
  const [inspectedBoonId, setInspectedBoonId] = useState<BoonId | null>(
    activeBoons[0]?.id ?? null
  );
  const [showAllCombos, setShowAllCombos] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyB') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const weaponDef = getWeaponDefinition(weaponId);
  const aspectDef = getWeaponAspectDefinition(aspectId);
  const artifactDef = artifactId ? getArtifactDefinition(artifactId) : null;
  const stats = resolvedBuildStats;

  const inspectedBoon: ActiveBoon | null =
    activeBoons.find((b) => b.id === inspectedBoonId) ?? activeBoons[0] ?? null;
  const inspectedDef = inspectedBoon ? BOON_CATALOG[inspectedBoon.id] : null;

  const activeOrProgressCombos = synergyProgress.filter(
    (s) => s.isActive || s.isEligible || s.ownedCount > 0
  );
  const visibleCombos = showAllCombos
    ? synergyProgress
    : activeOrProgressCombos.length > 0
    ? activeOrProgressCombos
    : synergyProgress.slice(0, 3);

  const keyStats = [
    {
      label: 'Damage',
      value: `${stats.weaponDamageBonusPct >= 0 ? '+' : ''}${Math.round(stats.weaponDamageBonusPct)}%`,
      accent: stats.weaponDamageBonusPct > 0 ? '#38e8f2' : '#f1f5f9',
    },
    {
      label: 'Crit',
      value: `${Math.round(stats.critChancePct)}%`,
      accent: stats.critChancePct > 0 ? '#f59e0b' : '#cbd5e1',
    },
    {
      label: 'Max HP',
      value: `${stats.maxHp}`,
      accent: '#34d399',
    },
    {
      label: 'Dashes',
      value: `${stats.dashCharges}`,
      accent: '#38bdf8',
    },
    {
      label: 'Armor',
      value: `${Math.round(stats.damageMitigationPct)}%`,
      accent: stats.damageMitigationPct > 0 ? '#34d399' : '#94a3b8',
    },
    {
      label: 'Special CD',
      value: `-${Math.round(stats.specialCooldownReductionPct)}%`,
      accent: '#c084fc',
    },
  ];

  return (
    <div
      data-testid="build-overview-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="build-overview-heading"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6"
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
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#222c40]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                <span className="font-mono-num">
                  Room {chamberNumber}/{chamberTotal}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#38e8f2]">{weaponDef.name}</span>
                {aspectDef && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#cbd5e1]">{aspectDef.name}</span>
                  </>
                )}
                {artifactDef && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#f59e0b]">{artifactDef.name}</span>
                  </>
                )}
              </div>
              <h2
                id="build-overview-heading"
                className="mt-1 font-display text-2xl font-bold tracking-[0.08em] text-[#f8fafc]"
              >
                Your Build
              </h2>
            </div>

            <button
              type="button"
              data-testid="build-overview-close"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              className="shrink-0 whitespace-nowrap px-4 py-2 bg-[#141a29] hover:bg-[#1e273d] border border-[#2f3c56] hover:border-[#38e8f2] text-xs font-medium uppercase tracking-[0.14em] text-[#e2e8f0] transition-colors cursor-pointer"
            >
              Close [Tab]
            </button>
          </div>

          {/* Clean 6-Stat Bar */}
          <section
            data-testid="build-overview-stats"
            className="grid grid-cols-3 sm:grid-cols-6 gap-2.5"
          >
            {keyStats.map((stat) => (
              <div
                key={stat.label}
                className="px-3 py-2.5 bg-[#111726] border border-[#202a3d]"
              >
                <div className="text-[11px] text-[#94a3b8]">{stat.label}</div>
                <div
                  className="mt-0.5 font-mono-num text-lg font-semibold"
                  style={{ color: stat.accent }}
                >
                  {stat.value}
                </div>
              </div>
            ))}
          </section>

          {/* Active Pacts (only shown if player took a trade-off) */}
          {activeCorruptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 bg-[#1b1118] border border-[#f43f5e]/40 text-xs">
              <span className="font-semibold uppercase tracking-[0.12em] text-[#fb7185]">
                Active Risks:
              </span>
              {activeCorruptions.map((c) => (
                <span key={c.id} className="text-[#e2e8f0]">
                  {c.benefitText}{' '}
                  <span className="text-[#fda4af]">({c.penaltyText})</span>
                </span>
              ))}
            </div>
          )}

          {/* Main 2-Column Split: Active Powers + Combos */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: Active Powers */}
            <div className="lg:col-span-7 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#94a3b8]">
                Powers ({activeBoons.length})
              </div>

              {activeBoons.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64748b] bg-[#101522] border border-[#20293c]">
                  Clear a room to choose your first power.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeBoons.map((boon) => {
                      const raritySpec = getBoonRaritySpec(boon.rarity);
                      const famMeta = BOON_FAMILY_META[boon.family];
                      const selected = inspectedBoon?.id === boon.id;
                      return (
                        <button
                          key={boon.id}
                          type="button"
                          data-testid={`build-boon-item-${boon.id}`}
                          onClick={() => setInspectedBoonId(boon.id)}
                          className="p-3 text-left transition-colors cursor-pointer"
                          style={{
                            backgroundColor: selected ? '#162133' : '#111624',
                            border: `1px solid ${
                              selected ? raritySpec.colorHex : raritySpec.borderHex
                            }`,
                          }}
                        >
                          <div className="flex items-center gap-2.5">
                            <FamilyIcon
                              family={boon.family}
                              color={famMeta?.accentHex ?? boon.accentHex}
                              className="w-5 h-5 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-sm font-semibold text-[#f8fafc] truncate">
                                  {boon.name}
                                </span>
                                {boon.level > 1 && (
                                  <span className="font-mono-num text-[11px] font-semibold text-[#38bdf8] shrink-0">
                                    Lv.{boon.level}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                                <span
                                  className="inline-flex items-center gap-1 font-medium"
                                  style={{ color: raritySpec.colorHex }}
                                >
                                  <RarityEmblem rarity={boon.rarity} className="w-3 h-3" />
                                  {SIMPLE_FAMILY_LABEL[boon.family] ?? 'Power'}
                                </span>
                                <span className="font-mono-num text-[#cbd5e1] shrink-0">
                                  {boon.shortStat}
                                </span>
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {inspectedBoon && inspectedDef && (
                    <div
                      data-testid="build-boon-detail"
                      className="p-3.5 bg-[#101522] border border-[#253147]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#f8fafc]">
                          {inspectedBoon.name}
                        </span>
                        <span
                          className="text-xs font-medium"
                          style={{ color: getBoonRaritySpec(inspectedBoon.rarity).colorHex }}
                        >
                          {getBoonRaritySpec(inspectedBoon.rarity).label}
                          {inspectedBoon.level > 1 ? ` · Lv.${inspectedBoon.level}` : ''}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#cbd5e1] leading-relaxed">
                        {inspectedDef.summaryFor(inspectedBoon.rarity, inspectedBoon.level)}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* RIGHT: Combos */}
            <div className="lg:col-span-5 space-y-3" data-testid="build-synergy-tracker">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#fde68a] flex items-center gap-1.5">
                  <SynergyIcon className="w-4 h-4" />
                  Combos
                </span>
                {synergyProgress.length > visibleCombos.length || showAllCombos ? (
                  <button
                    type="button"
                    onClick={() => setShowAllCombos((prev) => !prev)}
                    className="text-[11px] text-[#94a3b8] hover:text-[#f8fafc] transition-colors cursor-pointer"
                  >
                    {showAllCombos ? 'Show relevant' : `Show all (${synergyProgress.length})`}
                  </button>
                ) : null}
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {visibleCombos.map((syn) => {
                  const statusLabel = syn.isActive
                    ? 'Active'
                    : syn.isEligible
                    ? 'Ready'
                    : `${syn.ownedCount}/2`;
                  const statusColor = syn.isActive
                    ? '#38e8f2'
                    : syn.isEligible
                    ? '#f59e0b'
                    : '#94a3b8';

                  return (
                    <div
                      key={syn.synergyId}
                      className="p-3 bg-[#111624] border"
                      style={{
                        borderColor: syn.isActive
                          ? 'rgba(56, 232, 242, 0.55)'
                          : syn.isEligible
                          ? 'rgba(245, 158, 11, 0.55)'
                          : '#20293c',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[#f8fafc]">
                          {syn.name}
                        </span>
                        <span
                          className="font-mono-num text-[11px] font-semibold"
                          style={{ color: statusColor }}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#94a3b8] leading-snug">{syn.summary}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        {syn.prerequisites.map((preId, idx) => {
                          const owned = syn.ownedPrerequisiteIds.includes(preId);
                          const preName = syn.prerequisiteNames[idx] ?? preId;
                          return (
                            <span
                              key={preId}
                              style={{ color: owned ? '#34d399' : '#64748b' }}
                            >
                              {owned ? '✓ ' : '○ '}
                              {preName}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
