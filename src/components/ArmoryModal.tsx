import React, { useEffect, useRef, useState } from 'react';
import { ARTIFACT_LIST, getArtifactDefinition } from '../game/artifacts';
import type {
  ArtifactSelectResult,
  ArtifactUnlockResult,
  AspectSelectResult,
  AspectUnlockResult,
  WeaponSelectResult,
  WeaponUnlockResult,
} from '../game/playerProfile';
import type { ArtifactId, PlayerProfile, WeaponAspectId, WeaponId } from '../game/types';
import {
  DEFAULT_ASPECT_BY_WEAPON,
  getAspectsForWeapon,
  getWeaponAspectDefinition,
} from '../game/weaponAspects';
import {
  getAllWeaponDefinitions,
  getWeaponDefinition,
  type WeaponDefinition,
} from '../game/weapons';
import { getWeaponSkillKit } from '../game/weaponSkills';
import { getWeaponLoreExcerpt } from '../game/lore';
import { ArtifactIcon } from './BoonIcons';
import { WeaponPreview3D } from './WeaponPreview3D';

export interface ArmoryModalProps {
  profile: PlayerProfile;
  onUnlockWeapon: (weaponId: WeaponId) => WeaponUnlockResult;
  onSelectWeapon: (weaponId: WeaponId) => WeaponSelectResult;
  onUnlockAspect: (aspectId: WeaponAspectId) => AspectUnlockResult;
  onSelectAspect: (weaponId: WeaponId, aspectId: WeaponAspectId) => AspectSelectResult;
  onUnlockArtifact: (artifactId: ArtifactId) => ArtifactUnlockResult;
  onSelectArtifact: (artifactId: ArtifactId | null) => ArtifactSelectResult;
  onClose: () => void;
  closeLabel?: string;
}

const WeaponRosterIcon: React.FC<{ weaponId: WeaponId; active: boolean }> = ({
  weaponId,
  active,
}) => {
  const stroke = active ? '#38e8f2' : '#7a879e';
  const accent = active ? '#e0fbff' : '#94a3b8';

  if (weaponId === 'phase_blade') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M4.5 19.5Q12 11 19.5 4.5" stroke={active ? '#c084fc' : stroke} strokeWidth="2.1" strokeLinecap="round" />
        <path d="M6.5 14.5L9.5 17.5" stroke={accent} strokeWidth="1.8" />
        <circle cx="17.5" cy="6.5" r="1.1" fill={active ? '#f5d0fe' : accent} />
      </svg>
    );
  }

  if (weaponId === 'void_bow') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M7.5 4C14 6.5 14 17.5 7.5 20" stroke={active ? '#818cf8' : stroke} strokeWidth="1.9" />
        <path d="M7.5 4L5.5 12L7.5 20" stroke={accent} strokeWidth="1.2" />
        <path d="M5.5 12H19.5M16.5 9.5L19.5 12L16.5 14.5" stroke={active ? '#38bdf8' : stroke} strokeWidth="1.5" />
      </svg>
    );
  }

  if (weaponId === 'resonance_staff') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M4.5 19.5L14.5 9.5" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="16.5" cy="7.5" r="4.2" stroke={active ? '#c084fc' : stroke} strokeWidth="1.6" />
        <circle cx="16.5" cy="7.5" r="1.6" fill={active ? '#f5d0fe' : accent} />
      </svg>
    );
  }

  if (weaponId === 'gravebreaker') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M5 19L19.5 4.5" stroke={stroke} strokeWidth="2.1" />
        <path d="M13 4.5L19.5 4.5L19.5 11" stroke={accent} strokeWidth="1.4" />
        <path d="M6.5 13.5L10.5 17.5" stroke={accent} strokeWidth="1.9" />
        <rect x="4" y="18" width="2.5" height="2.5" fill={stroke} />
      </svg>
    );
  }

  if (weaponId === 'void_reapers') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M3.5 9.5h13l1.5 2h-6.5l-1.5 6H7l1-5H3.5z" stroke={stroke} strokeWidth="1.5" />
        <path d="M9 5.5h11.5" stroke={accent} strokeWidth="1.5" />
        <circle cx="19" cy="11.5" r="1.4" fill={stroke} />
      </svg>
    );
  }

  if (weaponId === 'rift_scythe') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M5 19.5L17 7.5" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
        <path
          d="M12.5 5.5C17 4.5 20.5 7.5 19.5 13.5C17.5 10.5 15 9 11.5 8.5Z"
          stroke={stroke}
          strokeWidth="1.6"
        />
        <circle cx="16.5" cy="7.5" r="1.3" fill={stroke} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path d="M5 19L18 6M14 5l4.5.5-.5 4.5" stroke={stroke} strokeWidth="1.6" />
      <path d="M19 19L6 6M10 5L5.5 5.5 6 10" stroke={accent} strokeWidth="1.45" />
    </svg>
  );
};

const WEAPON_TAG: Record<WeaponId, string> = {
  spectral_daggers: 'Start',
  phase_blade: 'Katana',
  void_bow: 'Bow',
  resonance_staff: 'Staff',
  gravebreaker: 'Heavy',
  void_reapers: 'Pistols',
  rift_scythe: 'Scythe',
};

const WEAPON_SHORT_DESC: Record<WeaponId, string> = {
  spectral_daggers: 'Fast dual blades. Mark enemies with RMB, then combo them for burst damage.',
  phase_blade: 'Electric-violet plasma katana with sweeping Iaido arcs and crescent wave specials.',
  void_bow: 'Recurve energy bow firing piercing 3rd-shot arrows and a 5-arrow Void Volley.',
  resonance_staff: 'Floating void archmage catalyst casting homing Arcane Bolts, Star-Shards, and Void Comets.',
  gravebreaker: 'Heavy greatsword with wide arcs and a chargeable shockwave slam.',
  void_reapers: 'Dual pistols for rapid ranged fire and a piercing beam special.',
  rift_scythe: 'Long-reach scythe that pulls enemies together and detonates marks.',
};

const STAT_ROWS: Array<{
  key: keyof WeaponDefinition['relativeStats'];
  label: string;
}> = [
  { key: 'damage', label: 'Damage' },
  { key: 'speed', label: 'Speed' },
  { key: 'reach', label: 'Reach' },
];

function getDashHint(weapon: WeaponDefinition): string {
  switch (weapon.id) {
    case 'phase_blade':
      return 'High-speed Blink Iaido thrust';
    case 'void_bow':
      return 'Fires twin snap-arrows mid-dash';
    case 'resonance_staff':
      return 'Blink Cast — fires 3 homing arcane orbs mid-dash';
    case 'gravebreaker':
      return 'Wide sweeping cleave';
    case 'void_reapers':
      return 'Quick burst shot mid-dash';
    case 'rift_scythe':
      return 'Long horizontal sweep';
    case 'spectral_daggers':
    default:
      return 'Fast lunge · RMB Marks, E Blinks Behind + Combo';
  }
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  profile,
  onUnlockWeapon,
  onSelectWeapon,
  onUnlockAspect,
  onSelectAspect,
  onUnlockArtifact,
  onSelectArtifact,
  onClose,
  closeLabel = 'Close',
}) => {
  const weapons = getAllWeaponDefinitions();
  const [activeTab, setActiveTab] = useState<'weapons' | 'artifacts'>('weapons');
  const [inspectedId, setInspectedId] = useState<WeaponId>(profile.selectedWeapon);
  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
    seq: number;
  } | null>(null);
  const [balanceDelta, setBalanceDelta] = useState<{ amount: number; seq: number } | null>(null);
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
    if (!balanceDelta) return;
    const t = window.setTimeout(() => setBalanceDelta(null), 1200);
    return () => window.clearTimeout(t);
  }, [balanceDelta]);

  const inspectedWeapon = getWeaponDefinition(inspectedId);
  const isUnlocked = profile.unlockedWeapons.includes(inspectedWeapon.id);
  const isEquipped = profile.selectedWeapon === inspectedWeapon.id;
  const canAfford = !isUnlocked && profile.anomalyResidue >= inspectedWeapon.unlockCost;
  const unlockedCount = weapons.filter((w) => profile.unlockedWeapons.includes(w.id)).length;

  const weaponAspects = getAspectsForWeapon(inspectedWeapon.id);
  const equippedAspectId =
    profile.selectedAspectsByWeapon[inspectedWeapon.id] ??
    DEFAULT_ASPECT_BY_WEAPON[inspectedWeapon.id];

  const emitFeedback = (tone: 'success' | 'error', text: string, costPaid = 0) => {
    seqRef.current += 1;
    if (costPaid > 0) {
      setBalanceDelta({ amount: costPaid, seq: seqRef.current });
    }
    setStatusFeedback({ tone, text, seq: seqRef.current });
  };

  const handleUnlock = () => {
    const result = onUnlockWeapon(inspectedWeapon.id);
    if (result.ok) {
      emitFeedback('success', `Unlocked ${inspectedWeapon.name}.`, result.costPaid);
    } else if (result.errorMessage) {
      emitFeedback('error', result.errorMessage);
    }
  };

  const handleEquip = () => {
    const result = onSelectWeapon(inspectedWeapon.id);
    if (result.ok) {
      emitFeedback('success', `Equipped ${inspectedWeapon.name}.`);
    } else if (result.errorMessage) {
      emitFeedback('error', result.errorMessage);
    }
  };

  const handleUnlockAspect = (aspectId: WeaponAspectId) => {
    const result = onUnlockAspect(aspectId);
    const aspectDef = getWeaponAspectDefinition(aspectId);
    if (result.ok) {
      emitFeedback('success', `Unlocked ${aspectDef?.name ?? aspectId}.`, result.costPaid);
    } else if (result.errorMessage) {
      emitFeedback('error', result.errorMessage);
    }
  };

  const handleSelectAspect = (aspectId: WeaponAspectId) => {
    const result = onSelectAspect(inspectedWeapon.id, aspectId);
    const aspectDef = getWeaponAspectDefinition(aspectId);
    if (result.ok) {
      emitFeedback('success', `Switched style to ${aspectDef?.name ?? aspectId}.`);
    } else if (result.errorMessage) {
      emitFeedback('error', result.errorMessage);
    }
  };

  const handleUnlockArtifact = (artifactId: ArtifactId) => {
    const result = onUnlockArtifact(artifactId);
    const def = getArtifactDefinition(artifactId);
    if (result.ok) {
      emitFeedback('success', `Unlocked ${def?.name ?? artifactId}.`, result.costPaid);
    } else if (result.errorMessage) {
      emitFeedback('error', result.errorMessage);
    }
  };

  const handleSelectArtifact = (artifactId: ArtifactId | null) => {
    const result = onSelectArtifact(artifactId);
    if (result.ok) {
      const def = artifactId ? getArtifactDefinition(artifactId) : null;
      emitFeedback('success', def ? `Equipped ${def.name}.` : 'Charm unequipped.');
    } else if (result.errorMessage) {
      emitFeedback('error', result.errorMessage);
    }
  };

  return (
    <div
      data-testid="armory-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="armory-modal-heading"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{
        background: 'rgba(8, 10, 16, 0.88)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        className="relative w-full max-w-5xl max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden results-reveal"
        style={{
          backgroundColor: 'rgba(13, 16, 24, 0.98)',
          border: '1px solid rgba(56, 232, 242, 0.22)',
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.84)',
        }}
      >
        <div className="overflow-y-auto p-5 sm:p-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#232b3e]">
            <div className="flex flex-wrap items-center gap-4">
              <h2
                id="armory-modal-heading"
                className="font-display text-2xl font-bold tracking-[0.12em] text-[#f8fafc]"
              >
                WEAPONS
              </h2>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="armory-tab-weapons"
                  onClick={() => {
                    setStatusFeedback(null);
                    setActiveTab('weapons');
                  }}
                  className="px-3.5 py-1.5 text-xs font-medium tracking-[0.06em] cursor-pointer transition-colors"
                  style={{
                    backgroundColor: activeTab === 'weapons' ? '#142636' : '#0f1420',
                    border: `1px solid ${activeTab === 'weapons' ? '#38e8f2' : '#263044'}`,
                    color: activeTab === 'weapons' ? '#f8fafc' : '#94a3b8',
                  }}
                >
                  Weapons ({unlockedCount}/{weapons.length})
                </button>
                <button
                  type="button"
                  data-testid="armory-tab-artifacts"
                  onClick={() => {
                    setStatusFeedback(null);
                    setActiveTab('artifacts');
                  }}
                  className="px-3.5 py-1.5 text-xs font-medium tracking-[0.06em] cursor-pointer transition-colors"
                  style={{
                    backgroundColor: activeTab === 'artifacts' ? '#241e12' : '#0f1420',
                    border: `1px solid ${activeTab === 'artifacts' ? '#f59e0b' : '#263044'}`,
                    color: activeTab === 'artifacts' ? '#fef3c7' : '#94a3b8',
                  }}
                >
                  Charms ({profile.unlockedArtifacts.length}/{ARTIFACT_LIST.length})
                </button>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 font-mono-num">
                {balanceDelta && (
                  <span
                    key={balanceDelta.seq}
                    data-testid="armory-balance-delta"
                    className="text-sm font-semibold text-[#fb7185] anchor-delta-fade"
                  >
                    -{balanceDelta.amount}
                  </span>
                )}
                <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <polygon
                    points="9,1 16.5,9 9,17 1.5,9"
                    fill="#0f2532"
                    stroke="#38e8f2"
                    strokeWidth="1.4"
                  />
                  <polygon points="9,4.5 12.5,9 9,13.5 5.5,9" fill="#38e8f2" />
                </svg>
                <span
                  data-testid="armory-residue-balance"
                  className="text-xl font-bold text-[#f8fafc] leading-none"
                >
                  {profile.anomalyResidue}
                </span>
              </div>

              <button
                type="button"
                data-testid="armory-return-title"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClose();
                }}
                className="px-3.5 py-1.5 bg-[#161b28] hover:bg-[#202739] border border-[#334155] text-[#e2e8f0] text-xs font-medium tracking-[0.06em] transition-colors cursor-pointer"
              >
                {closeLabel === 'Return to Title' || closeLabel === 'Return to The Anchor'
                  ? 'Close'
                  : closeLabel}
              </button>
            </div>
          </div>

          {statusFeedback && (
            <div
              key={statusFeedback.seq}
              role={statusFeedback.tone === 'error' ? 'alert' : 'status'}
              data-testid="armory-feedback-banner"
              className={`mt-3.5 px-3.5 py-2 text-xs ${
                statusFeedback.tone === 'error'
                  ? 'text-[#fecdd3] bg-[#2a1219] border border-[#f43f5e]/50'
                  : 'text-[#d8fbff] bg-[#102530] border border-[#38e8f2]/40'
              }`}
            >
              {statusFeedback.text}
            </div>
          )}

          {activeTab === 'artifacts' ? (
            <div className="mt-4 space-y-3.5" data-testid="armory-artifacts-panel">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8]">
                <span>Equip one charm to add a bonus at the start of each run.</span>
                {profile.selectedArtifact && (
                  <button
                    type="button"
                    onClick={() => handleSelectArtifact(null)}
                    className="px-3 py-1 bg-[#171c2b] hover:bg-[#232b42] border border-[#334155] text-xs text-[#cbd5e1] cursor-pointer"
                  >
                    Unequip
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {ARTIFACT_LIST.map((artifact) => {
                  const owned = profile.unlockedArtifacts.includes(artifact.id);
                  const equipped = profile.selectedArtifact === artifact.id;
                  const affordable = !owned && profile.anomalyResidue >= artifact.unlockCostResidue;

                  return (
                    <section
                      key={artifact.id}
                      data-testid={`artifact-card-${artifact.id}`}
                      data-unlocked={owned ? 'true' : 'false'}
                      data-equipped={equipped ? 'true' : 'false'}
                      className="p-4 flex flex-col justify-between gap-3"
                      style={{
                        backgroundColor: equipped ? '#151d2e' : '#101420',
                        border: `1px solid ${
                          equipped
                            ? artifact.accentHex
                            : owned
                            ? `${artifact.accentHex}45`
                            : '#242d40'
                        }`,
                      }}
                    >
                      <div>
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 shrink-0 flex items-center justify-center"
                            style={{
                              backgroundColor: '#0b0e17',
                              border: `1px solid ${owned ? artifact.accentHex : '#2d374c'}`,
                            }}
                          >
                            <ArtifactIcon
                              artifactId={artifact.id}
                              color={artifact.accentHex}
                              className="w-5 h-5"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="font-display text-sm font-bold text-[#f8fafc] truncate">
                              {artifact.name}
                            </h3>
                          </div>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-[#cbd5e1]">
                          {artifact.summary}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[#222b3e] flex items-center justify-end">
                        {!owned ? (
                          <button
                            type="button"
                            disabled={!affordable}
                            data-testid={`artifact-unlock-${artifact.id}`}
                            onClick={() => handleUnlockArtifact(artifact.id)}
                            className={
                              affordable
                                ? 'w-full py-1.5 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold cursor-pointer'
                                : 'w-full py-1.5 bg-[#141824] border border-[#2a3347] text-[#64748b] text-xs cursor-not-allowed'
                            }
                          >
                            {affordable
                              ? `Unlock · ${artifact.unlockCostResidue}`
                              : `Need ${artifact.unlockCostResidue}`}
                          </button>
                        ) : equipped ? (
                          <span className="text-xs font-medium text-[#38e8f2]">Equipped</span>
                        ) : (
                          <button
                            type="button"
                            data-testid={`artifact-equip-${artifact.id}`}
                            onClick={() => handleSelectArtifact(artifact.id)}
                            className="w-full py-1.5 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold cursor-pointer"
                          >
                            Equip
                          </button>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left Rail: 4 Weapons */}
              <div className="lg:col-span-4 flex flex-col gap-2">
                {weapons.map((weapon) => {
                  const owned = profile.unlockedWeapons.includes(weapon.id);
                  const equipped = profile.selectedWeapon === weapon.id;
                  const inspecting = inspectedId === weapon.id;

                  return (
                    <button
                      key={weapon.id}
                      type="button"
                      data-testid={`armory-weapon-card-${weapon.id}`}
                      data-unlocked={owned ? 'true' : 'false'}
                      data-equipped={equipped ? 'true' : 'false'}
                      data-selected-preview={inspecting ? 'true' : 'false'}
                      onClick={() => {
                        setStatusFeedback(null);
                        setInspectedId(weapon.id);
                      }}
                      className="w-full p-3 text-left transition-colors cursor-pointer"
                      style={{
                        backgroundColor: inspecting ? '#141d2c' : '#101420',
                        border: `1px solid ${
                          inspecting
                            ? '#38e8f2'
                            : equipped
                            ? 'rgba(56, 232, 242, 0.38)'
                            : '#232b3d'
                        }`,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-9 h-9 shrink-0 flex items-center justify-center"
                          style={{
                            backgroundColor:
                              inspecting || equipped ? 'rgba(16, 40, 52, 0.9)' : '#0c101a',
                            border: `1px solid ${
                              inspecting || equipped ? 'rgba(56, 232, 242, 0.5)' : '#2b3448'
                            }`,
                          }}
                        >
                          <WeaponRosterIcon weaponId={weapon.id} active={inspecting || owned} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-[#f8fafc] truncate">
                              {weapon.name}
                            </span>
                            <span
                              className="font-mono-num text-[11px] font-medium shrink-0"
                              style={{
                                color: equipped
                                  ? '#38e8f2'
                                  : owned
                                  ? '#94a3b8'
                                  : '#f59e0b',
                              }}
                            >
                              {equipped ? 'Equipped' : owned ? 'Owned' : `${weapon.unlockCost}`}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-[#7c8ba3]">
                            {WEAPON_TAG[weapon.id]}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Stage: 3D Preview + Info + Styles + Action */}
              <div
                className="lg:col-span-8 p-4 flex flex-col justify-between gap-3.5"
                style={{
                  backgroundColor: '#101420',
                  border: '1px solid #252f44',
                }}
              >
                <WeaponPreview3D weaponId={inspectedWeapon.id} locked={!isUnlocked} />

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-7">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        data-testid="armory-inspected-name"
                        className="font-display text-xl font-bold text-[#f8fafc]"
                      >
                        {inspectedWeapon.name}
                      </h3>
                      <span
                        data-testid="armory-inspected-status"
                        className="text-xs font-medium"
                        style={{
                          color: isEquipped ? '#38e8f2' : isUnlocked ? '#94a3b8' : '#f59e0b',
                        }}
                      >
                        {isEquipped ? 'Equipped' : isUnlocked ? 'Owned' : 'Locked'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#cbd5e1]">
                      {WEAPON_SHORT_DESC[inspectedWeapon.id]}
                    </p>
                    <p
                      data-testid="armory-weapon-lore"
                      className="mt-2 pl-2.5 border-l-2 border-[#38e8f2]/50 text-[11px] italic leading-relaxed text-[#94a3b8]"
                    >
                      {getWeaponLoreExcerpt(inspectedWeapon.id)}
                    </p>

                    <div className="mt-3 pt-2.5 border-t border-[#21293b] space-y-2 text-xs">
                      {(() => {
                        const kit = getWeaponSkillKit(inspectedWeapon.id);
                        return (
                          <>
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-[#94a3b8] shrink-0">Attack (LMB)</span>
                              <span
                                data-testid="armory-combo-sequence"
                                className="text-[#e2e8f0] text-right"
                              >
                                {inspectedWeapon.id === 'void_reapers'
                                  ? 'Rapid twin shots'
                                  : `${inspectedWeapon.mechanics.basicName} (${inspectedWeapon.comboSequence.length}-hit)`}
                              </span>
                            </div>
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-[#38e8f2] shrink-0 font-medium">
                                Special ({kit.rmb.inputHint})
                              </span>
                              <span
                                data-testid="armory-rmb-skill"
                                className="text-[#e2e8f0] text-right"
                              >
                                {kit.rmb.name}
                              </span>
                            </div>
                            <div className="flex items-baseline justify-between gap-3">
                              <span
                                className="shrink-0 font-medium"
                                style={{ color: kit.eSkill.accentHex }}
                              >
                                Skill (E)
                              </span>
                              <span
                                data-testid="armory-e-skill"
                                className="text-[#f8fafc] font-medium text-right"
                              >
                                {kit.eSkill.name}
                              </span>
                            </div>
                            <p className="text-[11px] leading-snug text-[#94a3b8] pl-2 border-l border-[#29354d]">
                              {kit.eSkill.description}
                            </p>
                            <div className="flex items-baseline justify-between gap-3">
                              <span
                                className="shrink-0 font-medium"
                                style={{ color: kit.ultimate.accentHex }}
                              >
                                Ultimate (F)
                              </span>
                              <span
                                data-testid="armory-f-skill"
                                className="text-[#f8fafc] font-medium text-right"
                              >
                                {kit.ultimate.name}
                              </span>
                            </div>
                            <p className="text-[11px] leading-snug text-[#94a3b8] pl-2 border-l border-[#29354d]">
                              {kit.ultimate.description}
                            </p>
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="text-[#94a3b8] shrink-0">Dash Attack</span>
                              <span className="text-[#e2e8f0] text-right">
                                {getDashHint(inspectedWeapon)}
                              </span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* 3 Core Stat Bars */}
                  <div className="md:col-span-5 md:pl-4 md:border-l md:border-[#21293b] space-y-2 font-mono-num">
                    {STAT_ROWS.map((row) => {
                      const val = inspectedWeapon.relativeStats[row.key];
                      return (
                        <div key={row.key}>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-[#94a3b8]">{row.label}</span>
                            <span className="text-[#e2e8f0]">{val}</span>
                          </div>
                          <div className="h-1.5 w-full bg-[#1a2132] overflow-hidden">
                            <div
                              className="h-full transition-[width] duration-200 bg-[#38e8f2]"
                              style={{ width: `${val}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Weapon Styles */}
                <div
                  data-testid="armory-aspects-section"
                  className="pt-3 border-t border-[#232c40]"
                >
                  <div className="text-xs font-medium text-[#94a3b8] mb-2">Style</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {weaponAspects.map((aspect) => {
                      const aspectOwned = profile.unlockedAspects.includes(aspect.id);
                      const aspectActive = equippedAspectId === aspect.id;
                      const canAffordAspect =
                        isUnlocked &&
                        !aspectOwned &&
                        profile.anomalyResidue >= aspect.unlockCostResidue;

                      return (
                        <div
                          key={aspect.id}
                          data-testid={`aspect-card-${aspect.id}`}
                          className="p-3 flex flex-col justify-between gap-2"
                          style={{
                            backgroundColor: aspectActive ? '#142030' : '#0c101b',
                            border: `1px solid ${
                              aspectActive
                                ? '#38e8f2'
                                : aspectOwned
                                ? 'rgba(56, 232, 242, 0.3)'
                                : '#232c40'
                            }`,
                          }}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[#f8fafc]">
                                {aspect.name}
                              </span>
                              {aspectActive && (
                                <span className="text-[11px] font-medium text-[#38e8f2]">
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-[#94a3b8] leading-snug">
                              {aspect.summary}
                            </p>
                          </div>

                          <div className="flex justify-end">
                            {!isUnlocked ? (
                              <span className="text-[11px] text-[#64748b]">Unlock weapon first</span>
                            ) : !aspectOwned ? (
                              <button
                                type="button"
                                disabled={!canAffordAspect}
                                data-testid={`aspect-unlock-${aspect.id}`}
                                onClick={() => handleUnlockAspect(aspect.id)}
                                className={
                                  canAffordAspect
                                    ? 'px-3 py-1 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-medium cursor-pointer'
                                    : 'px-3 py-1 bg-[#141824] border border-[#2a3347] text-[#64748b] text-xs cursor-not-allowed'
                                }
                              >
                                {canAffordAspect
                                  ? `Unlock · ${aspect.unlockCostResidue}`
                                  : `Need ${aspect.unlockCostResidue}`}
                              </button>
                            ) : !aspectActive ? (
                              <button
                                type="button"
                                data-testid={`aspect-select-${aspect.id}`}
                                onClick={() => handleSelectAspect(aspect.id)}
                                className="px-3 py-1 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-medium cursor-pointer"
                              >
                                Use
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Primary Weapon Action */}
                <div className="pt-3 border-t border-[#232c40] flex items-center justify-end gap-3">
                  {!isUnlocked ? (
                    <button
                      type="button"
                      disabled={!canAfford}
                      data-testid={`armory-unlock-${inspectedWeapon.id}`}
                      data-state={canAfford ? 'affordable' : 'unaffordable'}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleUnlock();
                      }}
                      className={
                        canAfford
                          ? 'px-6 py-2 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold tracking-[0.06em] transition-colors cursor-pointer'
                          : 'px-5 py-2 bg-[#141824] border border-[#2a3347] text-[#64748b] text-xs font-medium cursor-not-allowed'
                      }
                    >
                      {canAfford
                        ? `Unlock · ${inspectedWeapon.unlockCost}`
                        : `Need ${inspectedWeapon.unlockCost}`}
                    </button>
                  ) : isEquipped ? (
                    <button
                      type="button"
                      disabled
                      data-testid={`armory-equip-${inspectedWeapon.id}`}
                      data-state="equipped"
                      className="px-6 py-2 bg-[#14222e] border border-[#38e8f2]/45 text-[#38e8f2] text-xs font-semibold tracking-[0.06em] cursor-default"
                    >
                      Equipped
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`armory-equip-${inspectedWeapon.id}`}
                      data-state="unlocked"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleEquip();
                      }}
                      className="px-6 py-2 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold tracking-[0.06em] transition-colors cursor-pointer"
                    >
                      Equip
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
