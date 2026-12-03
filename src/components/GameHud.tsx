import React from 'react';
import { getBoonRaritySpec } from '../game/boonCatalog';
import { COMBAT_FORMS } from '../game/combat';
import { computeLowHpFxParams } from '../game/lowHpFx';
import { DARK_MYTHIC_HEX } from '../game/palette';
import type { CombatForm, HubStationId, HudSnapshot, SpecialChamberCategory, WeaponId } from '../game/types';
import { getWeaponSkillKit, type WeaponSkillIconKind } from '../game/weaponSkills';
import { BoonFamilyIcon, BuffGlyph, RarityEmblem, SynergyIcon } from './BoonIcons';
import { QuickTipsOverlay } from './QuickTipsOverlay';
import { TutorialOverlay } from './TutorialOverlay';

const WeaponESkillIcon: React.FC<{ kind: WeaponSkillIconKind }> = ({ kind }) => {
  switch (kind) {
    case 'judgement_slash':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 19L19 4M11 4l9 1-1 9M5 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'starfall_arrows':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M7 4v11m0 0l-2.5-2.5M7 15l2.5-2.5M13 3v13m0 0l-2.5-2.5M13 16l2.5-2.5M18 6v10m0 0l-2-2m2 2l2-2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 20h16" strokeLinecap="round" />
        </svg>
      );
    case 'aegis_barrier':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" />
          <circle cx="12" cy="11.5" r="2.6" />
        </svg>
      );
    case 'titan_meteor':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3v11m0 0l-4-4m4 4l4-4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 19c2.5-2.2 5.2-3.2 8-3.2s5.5 1 8 3.2" strokeLinecap="round" />
          <path d="M7 21h10" strokeLinecap="round" />
        </svg>
      );
    case 'bullet_cyclone':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3a9 9 0 0 1 8.5 6M21 12a9 9 0 0 1-6 8.5M12 21a9 9 0 0 1-8.5-6M3 12a9 9 0 0 1 6-8.5" strokeLinecap="round" />
        </svg>
      );
    case 'soul_chains':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M4 18l7-7m0 0l2-5 5-2-2 5-5 2z" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 10a6 6 0 0 1 8 8" strokeDasharray="2.5 2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M4 17l6-5-3-1 9-7-3 7 4 1-9 8 2-5-6 2z" />
        </svg>
      );
  }
};

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onToggleControls: () => void;
  onSwitchForm: (form: CombatForm) => void;
  onEnterDoor: (doorId: 'left' | 'right') => void;
  onInteractHubStation?: (stationId: HubStationId) => void;
  onOpenBuildOverview?: () => void;
  onOpenStory?: () => void;
  onEnterTutorial?: () => void;
  onTutorialSelectWeapon?: (weaponId: WeaponId) => void;
  onTutorialRefillSkills?: () => void;
  onTutorialStartRun?: () => void;
}

const CHAMBER_CATEGORY_LABEL: Record<SpecialChamberCategory, string> = {
  combat: 'Combat',
  boss: 'Boss',
  sanctuary: 'Heal',
  fracture_trial: 'Trial',
  anomaly_cache: 'Bonus',
  corrupted_shrine: 'Risk',
  elite_hunt: 'Elite',
};

/** Subtle carved gothic corner brackets (minimal hairline ornamentation, zero clutter). */
const GothicCorners: React.FC<{ color: string; size?: number }> = ({ color, size = 5 }) => (
  <>
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0"
      style={{
        width: size,
        height: size,
        borderTop: `1px solid ${color}`,
        borderLeft: `1px solid ${color}`,
      }}
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 right-0"
      style={{
        width: size,
        height: size,
        borderTop: `1px solid ${color}`,
        borderRight: `1px solid ${color}`,
      }}
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-0"
      style={{
        width: size,
        height: size,
        borderBottom: `1px solid ${color}`,
        borderLeft: `1px solid ${color}`,
      }}
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 right-0"
      style={{
        width: size,
        height: size,
        borderBottom: `1px solid ${color}`,
        borderRight: `1px solid ${color}`,
      }}
    />
  </>
);

const AbilitySocket: React.FC<{
  keyLabel: string;
  name: string;
  cooldown: number;
  maxCooldown: number;
  accentHex: string;
  active?: boolean;
  readyHighlight?: boolean;
  icon: React.ReactNode;
}> = ({ keyLabel, name, cooldown, maxCooldown, accentHex, active, readyHighlight, icon }) => {
  const onCd = cooldown > 0.05;
  const pct = maxCooldown > 0 ? Math.min(1, Math.max(0, cooldown / maxCooldown)) : 0;
  const highlighted = active || readyHighlight;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className="relative w-12 h-12 flex items-center justify-center overflow-hidden transition-colors"
        style={{
          backgroundColor: 'rgba(20, 21, 29, 0.92)',
          border: `1px solid ${
            highlighted
              ? accentHex
              : onCd
              ? 'rgba(56, 61, 76, 0.55)'
              : 'rgba(56, 61, 76, 0.95)'
          }`,
          boxShadow: readyHighlight
            ? `0 0 14px ${accentHex}40, inset 0 1px 0 ${accentHex}55`
            : highlighted
            ? `inset 0 1px 0 ${accentHex}45`
            : 'inset 0 1px 0 rgba(168, 163, 154, 0.14)',
        }}
      >
        <GothicCorners
          color={highlighted ? accentHex : onCd ? 'rgba(56, 61, 76, 0.55)' : 'rgba(168, 163, 154, 0.55)'}
          size={4}
        />

        {!onCd && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-2 h-px"
            style={{ backgroundColor: accentHex, opacity: highlighted ? 0.95 : 0.42 }}
          />
        )}

        {onCd && (
          <div
            className="absolute inset-x-0 bottom-0"
            style={{
              height: `${pct * 100}%`,
              backgroundColor: 'rgba(10, 11, 16, 0.78)',
            }}
          />
        )}

        <div
          className="relative z-10 transition-opacity"
          style={{
            color: onCd ? '#5a6070' : highlighted ? accentHex : DARK_MYTHIC_HEX.ancientBoneBright,
            opacity: onCd ? 0.22 : 1,
          }}
        >
          {icon}
        </div>

        {onCd && (
          <span className="absolute inset-0 z-20 flex items-center justify-center font-mono-num text-sm font-semibold text-[#e6e1d7] hud-text-shadow">
            {cooldown.toFixed(1)}
          </span>
        )}

        <span
          className="absolute top-0.5 right-1 z-20 font-mono-num text-[9px] leading-none text-[#a8a39a]"
          style={{ textShadow: '0 1px 2px #000' }}
        >
          {keyLabel}
        </span>
      </div>
      <span className="text-[10px] font-medium tracking-[0.1em] uppercase text-[#d8d3c9] hud-text-shadow whitespace-nowrap">
        {name}
      </span>
    </div>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onToggleControls,
  onEnterDoor,
  onInteractHubStation,
  onOpenBuildOverview,
  onOpenStory,
  onEnterTutorial,
  onTutorialSelectWeapon,
  onTutorialRefillSkills,
  onTutorialStartRun,
}) => {
  const formMeta = COMBAT_FORMS.assassin;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.ghostHp / hud.maxHp) * 100));
  const callReady = !hud.callActive && hud.callSegmentsReady >= 1;
  const callMaxReady = !hud.callActive && hud.callSegmentsReady >= 4;
  const isPhaseBlade = hud.weaponId === 'phase_blade';
  const isVoidBow = hud.weaponId === 'void_bow';
  const isResonanceStaff = hud.weaponId === 'resonance_staff';
  const isGravebreaker = hud.weaponId === 'gravebreaker';
  const isVoidReapers = hud.weaponId === 'void_reapers';
  const isRiftScythe = hud.weaponId === 'rift_scythe';
  const weaponAccent = isPhaseBlade
    ? '#a855f7'
    : isVoidBow
    ? '#818cf8'
    : isResonanceStaff
    ? '#c084fc'
    : isRiftScythe
    ? '#2dd4bf'
    : formMeta.accentHex;
  const lowHpFx = computeLowHpFxParams(hud.inAnchorHub ? 0 : hud.lowHpIntensity);

  const heatRatio =
    hud.weaponMaxHeat > 0 ? Math.max(0, Math.min(1, hud.weaponHeat / hud.weaponMaxHeat)) : 0;
  const heatWarning = !hud.weaponOverheated && heatRatio >= 0.72;

  const locationLabel =
    hud.encounterMode !== 'main'
      ? hud.challengeLabel || 'Arena'
      : hud.regionName || 'Chapel';

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none overflow-hidden"
      data-testid="game-hud"
      data-form={hud.form}
      data-weapon={hud.weaponId}
      data-mode={hud.encounterMode}
      data-in-hub={hud.inAnchorHub ? 'true' : 'false'}
      data-region={hud.regionId}
      data-seals={hud.sealsActivated}
      data-encounter={hud.encounterState}
      data-hp={hud.hp}
      data-low-hp-intensity={lowHpFx.intensity.toFixed(2)}
      data-low-hp-tier={lowHpFx.criticalTier}
      data-player-z={hud.playerPos.z}
    >
      {/* Subtle obsidian corner vignette scrim */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(12, 13, 19, 0.52) 100%)',
        }}
      />

      {/* ANCHOR HUB SAFE-MODE HUD */}
      {hud.inAnchorHub ? (
        <>
          {/* Top-Left Minimal Safehouse Header */}
          <div className="fixed top-6 left-7 flex flex-col gap-1" data-testid="anchor-hub-hud">
            <div className="flex items-center gap-3 text-xs font-semibold tracking-[0.16em] uppercase hud-text-shadow">
              <span className="text-[#f8fafc]">Safehouse</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span data-testid="hud-weapon-name" className="text-[#38e8f2]">
                {hud.weaponName}
              </span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span className="inline-flex items-center gap-1.5 font-mono-num text-[#eefbfe]">
                <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0" aria-hidden="true">
                  <polygon
                    points="6,0.8 11,6 6,11.2 1,6"
                    fill="rgba(16, 41, 54, 0.9)"
                    stroke="#38e8f2"
                    strokeWidth="1.2"
                  />
                  <polygon points="6,3.1 8.5,6 6,8.9 3.5,6" fill="#38e8f2" />
                </svg>
                <span>{hud.playerProfile.anomalyResidue}</span>
              </span>
              {onEnterTutorial && (
                <>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <button
                    type="button"
                    data-testid="hub-enter-tutorial-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onEnterTutorial();
                    }}
                    className="pointer-events-auto px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#c084fc] hover:text-[#f8fafc] bg-[#121622]/90 border border-[#4c1d95]/80 hover:border-[#c084fc] transition-colors cursor-pointer"
                  >
                    Tutorial Lobby
                  </button>
                </>
              )}
              {onOpenStory && (
                <>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <button
                    type="button"
                    data-testid="hub-open-story-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenStory();
                    }}
                    className="pointer-events-auto px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#38e8f2] hover:text-[#f8fafc] bg-[#101c26]/90 border border-[#38e8f2]/55 hover:border-[#38e8f2] transition-colors cursor-pointer"
                  >
                    Story Cinema
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Diegetic Station Interaction Prompt */}
          {hud.hubInteractPrompt && !hud.hubTransitioning && (
            <div className="fixed bottom-20 left-1/2 -translate-x-1/2 pointer-events-auto">
              <button
                type="button"
                data-testid="hub-interact-prompt"
                data-station={hud.hubInteractPrompt.stationId}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onInteractHubStation?.(hud.hubInteractPrompt!.stationId);
                }}
                className="relative px-6 py-3.5 text-left transition-transform hover:scale-[1.02] cursor-pointer"
                style={{
                  backgroundColor: 'rgba(12, 16, 25, 0.94)',
                  border: `1px solid ${hud.hubInteractPrompt.accentHex}`,
                  boxShadow: `0 14px 36px rgba(0, 0, 0, 0.72), inset 0 2px 0 ${hud.hubInteractPrompt.accentHex}`,
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="font-mono-num text-xs font-bold px-2 py-1 shrink-0"
                    style={{
                      color: hud.hubInteractPrompt.accentHex,
                      backgroundColor: 'rgba(10, 14, 22, 0.95)',
                      border: `1px solid ${hud.hubInteractPrompt.accentHex}88`,
                    }}
                  >
                    {hud.hubInteractPrompt.keyHint}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold tracking-[0.12em] uppercase text-[#f8fafc]">
                        {hud.hubInteractPrompt.title}
                      </span>
                      <span
                        className="text-[11px] font-semibold uppercase tracking-[0.12em]"
                        style={{ color: hud.hubInteractPrompt.accentHex }}
                      >
                        · {hud.hubInteractPrompt.actionLabel}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#94a3b8]">
                      {hud.hubInteractPrompt.subtitle}
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Departure Transition Fade */}
          {hud.hubTransitioning && (
            <div
              data-testid="hub-departure-overlay"
              className="fixed inset-0 z-30 flex flex-col items-center justify-center pointer-events-none"
              style={{
                backgroundColor: `rgba(7, 11, 19, ${Math.min(0.95, 0.25 + hud.hubTransitionProgress * 0.75)})`,
              }}
            >
              <div className="font-display text-2xl sm:text-3xl font-bold tracking-[0.22em] uppercase text-[#38e8f2] hud-text-shadow">
                Starting Run
              </div>
              <QuickTipsOverlay
                variant="loading"
                context="loading"
                weaponId={hud.weaponId}
              />
            </div>
          )}

          {/* Bottom-left minimal hub hint */}
          <div className="fixed bottom-6 left-7 text-xs text-[#94a3b8] hud-text-shadow">
            WASD Move · Space Dash · E Interact · Esc Pause
          </div>
        </>
      ) : (
        <>
          {hud.inTutorialLobby && hud.tutorialState && onTutorialSelectWeapon && onTutorialRefillSkills && onTutorialStartRun && (
            <TutorialOverlay
              tutorial={hud.tutorialState}
              weaponId={hud.weaponId}
              onSelectWeapon={onTutorialSelectWeapon}
              onRefillSkills={onTutorialRefillSkills}
              onStartRun={onTutorialStartRun}
            />
          )}
          {/* Low-HP proportional screen-space heartbeat vignette & chromatic aberration */}
          {lowHpFx.active && (
            <div
              aria-hidden="true"
              data-testid="low-hp-fx-overlay"
              className="fixed inset-0 pointer-events-none overflow-hidden"
              style={
                {
                  '--low-hp-pulse-duration': `${lowHpFx.pulseDurationSec}s`,
                  '--ca-shift': `${lowHpFx.aberrationShiftPx}px`,
                } as React.CSSProperties
              }
            >
              <div
                className="absolute inset-0"
                style={{
                  opacity: lowHpFx.vignetteBaseOpacity,
                  background: `radial-gradient(ellipse at 50% 50%, transparent ${lowHpFx.vignetteInnerClearPct}%, rgba(96, 12, 22, 0.56) 84%, rgba(164, 20, 34, 0.92) 100%)`,
                  boxShadow: `inset 0 0 ${lowHpFx.vignetteSpreadPx}px rgba(188, 28, 42, 0.78)`,
                }}
              />
              <div
                className="absolute inset-0 low-hp-vignette-pulse"
                style={{
                  background: `radial-gradient(ellipse at 50% 50%, transparent ${Math.min(
                    68,
                    lowHpFx.vignetteInnerClearPct + 4
                  )}%, rgba(190, 26, 40, ${lowHpFx.vignettePulseOpacity * 0.56}) 83%, rgba(225, 42, 56, ${lowHpFx.vignettePulseOpacity * 0.94}) 100%)`,
                  boxShadow: `inset 0 0 ${Math.round(
                    lowHpFx.vignetteSpreadPx * 1.1
                  )}px rgba(212, 34, 48, ${lowHpFx.vignettePulseOpacity * 0.88})`,
                }}
              />
              <div
                className="absolute -inset-2 low-hp-chroma-left mix-blend-screen"
                style={{
                  boxShadow: `inset ${Math.round(lowHpFx.aberrationShiftPx * 2.4)}px ${Math.round(
                    lowHpFx.aberrationShiftPx * 0.9
                  )}px ${Math.round(24 + lowHpFx.aberrationShiftPx * 4.2)}px rgba(235, 38, 66, ${
                    lowHpFx.aberrationOpacity * 0.72
                  })`,
                }}
              />
              <div
                className="absolute -inset-2 low-hp-chroma-right mix-blend-screen"
                style={{
                  boxShadow: `inset -${Math.round(lowHpFx.aberrationShiftPx * 2.4)}px -${Math.round(
                    lowHpFx.aberrationShiftPx * 0.9
                  )}px ${Math.round(24 + lowHpFx.aberrationShiftPx * 4.2)}px rgba(56, 208, 224, ${
                    lowHpFx.aberrationOpacity * 0.54
                  })`,
                }}
              />
            </div>
          )}

          {/* TOP-CENTER BOSS HEALTH BAR */}
          {hud.bossHud && (
            <div
              data-testid="boss-hp-bar"
              className="fixed top-6 left-1/2 -translate-x-1/2 w-[500px] max-w-[66vw] pointer-events-none"
            >
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="font-display text-sm font-bold tracking-[0.16em] uppercase text-[#f1f5f9] hud-text-shadow whitespace-nowrap shrink-0">
                    {hud.bossHud.name}
                  </span>
                  <span className="text-[10px] tracking-[0.14em] uppercase text-[#38e8f2] hud-text-shadow whitespace-nowrap">
                    {hud.bossHud.staggered ? 'STAGGERED' : hud.bossHud.subtitle}
                  </span>
                </div>
                <span className="font-mono-num text-xs font-semibold text-[#e2e8f0] hud-text-shadow shrink-0">
                  {hud.bossHud.hp} / {hud.bossHud.maxHp}
                </span>
              </div>
              <div
                className="relative h-2.5 w-full overflow-hidden"
                style={{
                  backgroundColor: 'rgba(13, 16, 24, 0.94)',
                  border: '1px solid rgba(56, 232, 242, 0.65)',
                  boxShadow: '0 6px 20px rgba(0, 0, 0, 0.72)',
                }}
              >
                <GothicCorners color="#f43f5e" size={4} />
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.bossHud.hp / hud.bossHud.maxHp) * 100))}%`,
                    background: hud.bossHud.staggered
                      ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                      : 'linear-gradient(90deg, #e11d48 0%, #f43f5e 65%, #38e8f2 100%)',
                  }}
                />
              </div>
            </div>
          )}

          {/* World-space Exit Door Indicators (Minimal: Reward + Short Clue + Enter) */}
          {hud.doorIndicators.map(
            (door) =>
              door.visible && (
                <button
                  key={door.id}
                  type="button"
                  data-testid={`door-indicator-${door.id}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onEnterDoor(door.id);
                  }}
                  className="fixed -translate-x-1/2 -translate-y-full px-4 py-2 text-center pointer-events-auto cursor-pointer transition-transform hover:scale-105 min-w-[150px]"
                  style={{
                    left: `${door.screenX}px`,
                    top: `${door.screenY}px`,
                    backgroundColor: 'rgba(13, 16, 25, 0.94)',
                    border: `1px solid ${door.accentHex}`,
                    boxShadow: `0 10px 24px rgba(0, 0, 0, 0.72), inset 0 2px 0 ${door.accentHex}`,
                  }}
                >
                  <div
                    className="text-xs font-bold tracking-[0.12em] uppercase whitespace-nowrap"
                    style={{ color: door.accentHex }}
                  >
                    {door.rewardLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#cbd5e1] whitespace-nowrap">
                    {CHAMBER_CATEGORY_LABEL[door.chamberCategory] ?? door.rewardSubtext}
                    {door.riskLevel === 'high' || door.riskLevel === 'extreme' ? ' · Hard' : ''}
                  </div>
                  {door.inInteractRange && (
                    <div className="mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#f8fafc]">
                      [E] Enter
                    </div>
                  )}
                </button>
              )
          )}

          {/* Minimalist 3rd-Person Center Aim Reticle (hidden in Safehouse) */}
          {!hud.inAnchorHub && (
            <div
              aria-hidden="true"
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            >
              <svg
                viewBox="0 0 28 28"
                className="w-7 h-7 transition-transform duration-75"
                style={{
                  transform: hud.hitMarkerTimer > 0 ? 'scale(1.22)' : hud.softLockActive ? 'scale(1.08)' : 'scale(1)',
                }}
              >
                <circle
                  cx="14"
                  cy="14"
                  r="1.7"
                  fill={
                    hud.hitMarkerTimer > 0
                      ? '#fbbf24'
                      : hud.softLockActive
                      ? DARK_MYTHIC_HEX.spectralCyanBright
                      : 'rgba(241, 245, 249, 0.85)'
                  }
                />
                <line
                  x1="14"
                  y1="4"
                  x2="14"
                  y2="8.5"
                  stroke={hud.softLockActive ? DARK_MYTHIC_HEX.spectralCyan : 'rgba(226, 232, 240, 0.55)'}
                  strokeWidth="1.25"
                />
                <line
                  x1="14"
                  y1="19.5"
                  x2="14"
                  y2="24"
                  stroke={hud.softLockActive ? DARK_MYTHIC_HEX.spectralCyan : 'rgba(226, 232, 240, 0.55)'}
                  strokeWidth="1.25"
                />
                <line
                  x1="4"
                  y1="14"
                  x2="8.5"
                  y2="14"
                  stroke={hud.softLockActive ? DARK_MYTHIC_HEX.spectralCyan : 'rgba(226, 232, 240, 0.55)'}
                  strokeWidth="1.25"
                />
                <line
                  x1="19.5"
                  y1="14"
                  x2="24"
                  y2="14"
                  stroke={hud.softLockActive ? DARK_MYTHIC_HEX.spectralCyan : 'rgba(226, 232, 240, 0.55)'}
                  strokeWidth="1.25"
                />
              </svg>
            </div>
          )}

          {/* World-space Enemy Health, Spectral Mark, Fracture Marks, Conduit Link & Shield Badges */}
          {hud.enemyIndicators.map(
            (en) =>
              en.visible && (
                <div
                  key={en.id}
                  className="fixed -translate-x-1/2 -translate-y-full flex flex-col items-center pointer-events-none"
                  style={{ left: `${en.screenX}px`, top: `${en.screenY}px` }}
                >
                  {en.marked && (
                    <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-medium tracking-[0.14em] uppercase text-[#52d9e2] hud-text-shadow">
                      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" aria-hidden="true">
                        <polygon points="6,0 12,6 6,12 0,6" fill={DARK_MYTHIC_HEX.spectralCyan} />
                      </svg>
                      <span>Marked</span>
                      <span className="font-mono-num">{en.markRemaining.toFixed(1)}s</span>
                    </div>
                  )}

                  {/* Isolated Rift Scythe Fracture Mark Pips (Cap 3) */}
                  {en.fractureMarks > 0 && (
                    <div
                      data-testid="enemy-fracture-marks"
                      className="mb-0.5 flex items-center gap-1 text-[9px] font-mono-num font-bold tracking-[0.12em] uppercase text-[#2dd4bf] hud-text-shadow"
                    >
                      {[0, 1, 2].map((pip) => (
                        <span
                          key={pip}
                          className="inline-block w-2 h-2 rotate-45"
                          style={{
                            backgroundColor:
                              pip < en.fractureMarks ? '#2dd4bf' : 'rgba(20, 32, 40, 0.8)',
                            border: '1px solid #2dd4bf',
                          }}
                        />
                      ))}
                      <span className="ml-0.5">{en.fractureMarkRemaining.toFixed(1)}s</span>
                    </div>
                  )}

                  {/* Lodged Hades Cast Rift Crystals (Boiling Blood +35%/+45%/+55%) */}
                  {(en.lodgedCrystals ?? 0) > 0 && (
                    <div
                      data-testid="enemy-lodged-crystals"
                      className="mb-0.5 flex items-center gap-1 text-[9px] font-mono-num font-bold tracking-[0.12em] uppercase text-[#fb7185] hud-text-shadow"
                    >
                      {Array.from({ length: Math.min(3, en.lodgedCrystals ?? 0) }).map((_, idx) => (
                        <span
                          key={idx}
                          className="inline-block w-2 h-2 rotate-45"
                          style={{
                            backgroundColor: '#f43f5e',
                            border: '1px solid #fecdd3',
                          }}
                        />
                      ))}
                      <span className="ml-0.5">+{35 + ((en.lodgedCrystals ?? 1) - 1) * 10}%</span>
                    </div>
                  )}

                  {en.softTargeted && (
                    <div className="flex items-center gap-1 mb-0.5">
                      <span className="text-[10px] tracking-[0.1em] uppercase text-[#eef3f5] hud-text-shadow whitespace-nowrap">
                        {en.name}
                      </span>
                    </div>
                  )}
                  <div
                    className="w-20 h-1.5 overflow-hidden"
                    style={{
                      backgroundColor: 'rgba(20, 21, 29, 0.9)',
                      border: `1px solid ${
                        en.marked
                          ? DARK_MYTHIC_HEX.spectralCyan
                          : en.fractureMarks > 0
                          ? '#2dd4bf'
                          : en.conduitLinked
                          ? '#b784f7'
                          : en.telegraphing
                          ? DARK_MYTHIC_HEX.emberGold
                          : en.softTargeted
                          ? 'rgba(82, 217, 226, 0.65)'
                          : DARK_MYTHIC_HEX.ironSlate
                      }`,
                    }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100))}%`,
                        backgroundColor: en.marked
                          ? DARK_MYTHIC_HEX.spectralCyan
                          : en.fractureMarks > 0
                          ? '#2dd4bf'
                          : en.telegraphing
                          ? DARK_MYTHIC_HEX.emberGold
                          : DARK_MYTHIC_HEX.dangerCoral,
                      }}
                    />
                  </div>
                </div>
              )
          )}

          {/* World-space floating damage numbers */}
          <div
            aria-hidden="true"
            data-testid="damage-popups-layer"
            className="fixed inset-0 pointer-events-none overflow-hidden"
          >
            {hud.damagePopups.map((pop) => {
              const isFractureShatter = pop.label === 'SHATTER';
              const isHorizonHit = pop.label === 'HORIZON';
              const isEntropyHit = pop.label === 'ENTROPY';
              const isMark = pop.kind === 'mark' || isFractureShatter;
              const isFinisher = pop.kind === 'finisher' || pop.label === 'NULLSHOT';
              const isFan = pop.kind === 'fan' || isHorizonHit;
              const isStagger = pop.kind === 'stagger';
              const numSize = isMark
                ? '30px'
                : isFinisher
                ? '26px'
                : isFan
                ? '22px'
                : isEntropyHit
                ? '17px'
                : '20px';
              const numColor =
                isFractureShatter
                  ? '#5eead4'
                  : isHorizonHit
                  ? '#d8b4fe'
                  : isEntropyHit
                  ? '#fdba74'
                  : isMark
                  ? '#ffffff'
                  : isFinisher
                  ? DARK_MYTHIC_HEX.spectralCyanBright
                  : isFan
                  ? DARK_MYTHIC_HEX.spectralCyan
                  : '#f3efe6';
              const accentGlow = isMark
                ? '0 0 14px rgba(82, 217, 226, 0.85), -1.5px 0 0 rgba(230, 109, 98, 0.55), 1.5px 0 0 rgba(82, 217, 226, 0.7)'
                : isFinisher
                ? '0 0 10px rgba(82, 217, 226, 0.6)'
                : pop.isLethal
                ? '0 0 10px rgba(230, 109, 98, 0.65)'
                : undefined;

              return (
                <div
                  key={pop.id}
                  data-testid="damage-popup"
                  data-kind={pop.kind}
                  data-amount={pop.amount}
                  className="fixed pointer-events-none flex flex-col items-center select-none damage-popup-motion"
                  style={{
                    left: `${pop.screenX}px`,
                    top: `${pop.screenY}px`,
                    opacity: pop.opacity,
                    transform: `translate3d(-50%, -50%, 0) scale(${pop.scale}) rotate(${pop.tiltDeg}deg)`,
                    willChange: 'transform, opacity',
                  }}
                >
                  {pop.label && (
                    <span
                      className="text-[10px] font-bold tracking-[0.18em] uppercase leading-none mb-0.5 damage-popup-stroke whitespace-nowrap"
                      style={{
                        color:
                          pop.label === 'BACKSTAB!' || pop.label === 'WALL SLAM!' || isStagger
                            ? DARK_MYTHIC_HEX.emberGoldBright
                            : pop.label === 'CALL!' || pop.label === 'CALL · KILL'
                            ? '#fbbf24'
                            : pop.label === 'CAST!' || pop.label === 'CAST · KILL'
                            ? '#fb7185'
                            : pop.label === 'DODGED!'
                            ? '#67f2fa'
                            : isFractureShatter
                            ? '#2dd4bf'
                            : pop.isLethal
                            ? DARK_MYTHIC_HEX.dangerCoralBright
                            : DARK_MYTHIC_HEX.spectralCyanBright,
                      }}
                    >
                      {pop.label}
                    </span>
                  )}
                  {pop.amount > 0 && (
                    <span
                      className="font-mono-num font-bold leading-none tracking-tight damage-popup-stroke"
                      style={{
                        fontSize: numSize,
                        color: numColor,
                        textShadow: accentGlow
                          ? `-1.5px -1.5px 0 #090b12, 1.5px -1.5px 0 #090b12, -1.5px 1.5px 0 #090b12, 1.5px 1.5px 0 #090b12, 0 3px 10px rgba(0, 0, 0, 0.9), ${accentGlow}`
                          : undefined,
                      }}
                    >
                      {pop.amount}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* TOP-LEFT CLUSTER: Vitality, Phase Defiance, Seed, Chamber Context, Corruptions & Boons */}
          <div className="fixed top-6 left-7 flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-baseline gap-2.5">
                <span
                  className="font-mono-num text-2xl font-semibold leading-none hud-text-shadow"
                  style={{
                    color: lowHpFx.active ? DARK_MYTHIC_HEX.dangerCoralBright : '#e6e1d7',
                    textShadow: lowHpFx.active
                      ? `-${lowHpFx.hudTextSplitPx}px 0 rgba(244, 63, 94, ${Math.min(
                          0.95,
                          0.45 + lowHpFx.intensity * 0.5
                        )}), ${lowHpFx.hudTextSplitPx}px 0 rgba(82, 217, 226, ${Math.min(
                          0.85,
                          0.35 + lowHpFx.intensity * 0.45
                        )}), 0 2px 10px rgba(4, 6, 12, 0.92)`
                      : undefined,
                  }}
                >
                  {hud.hp}
                </span>
                <span
                  className="text-[11px] tracking-[0.18em] uppercase hud-text-shadow"
                  style={{
                    color: lowHpFx.active ? DARK_MYTHIC_HEX.dangerCoral : '#a8a39a',
                  }}
                >
                  / {hud.maxHp}
                </span>
              </div>

              {hud.isAnomalyRun && hud.maxPhaseDefiances > 0 && (
                <div
                  className="flex items-center gap-1"
                  title="Extra Life"
                  data-testid="phase-defiance-pips"
                >
                  {Array.from({ length: hud.maxPhaseDefiances }).map((_, idx) => {
                    const filled = idx < hud.phaseDefiances;
                    return (
                      <svg key={idx} viewBox="0 0 14 14" className="w-3.5 h-3.5" aria-hidden="true">
                        <polygon
                          points="7,1 13,7 7,13 1,7"
                          fill={filled ? '#38e8f2' : 'rgba(20, 24, 34, 0.8)'}
                          stroke={filled ? '#e0fbff' : '#475569'}
                          strokeWidth="1.2"
                        />
                      </svg>
                    );
                  })}
                </div>
              )}

              {hud.chamberShieldActive && (
                <div
                  data-testid="hud-chamber-shield"
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#34d399]"
                  style={{
                    backgroundColor: 'rgba(13, 30, 26, 0.9)',
                    border: '1px solid rgba(52, 211, 153, 0.6)',
                  }}
                  title="Blocks the next hit"
                >
                  <BuffGlyph kind="shield" color="#34d399" className="w-3 h-3" />
                  <span>Shield</span>
                </div>
              )}

              {hud.veilActiveRemaining > 0 && (
                <span className="text-[11px] font-mono-num tracking-[0.1em] uppercase text-[#c49cf2] hud-text-shadow">
                  · Veil {hud.veilActiveRemaining.toFixed(1)}s
                </span>
              )}
            </div>

            {/* Vitality bar */}
            <div
              className="relative w-56 h-2.5 overflow-hidden"
              style={{
                backgroundColor: 'rgba(20, 21, 29, 0.92)',
                border: `1px solid ${
                  hud.maxHp > 0 && hud.hp / hud.maxHp <= 0.3
                    ? 'rgba(230, 109, 98, 0.72)'
                    : 'rgba(56, 61, 76, 0.95)'
                }`,
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55)',
              }}
            >
              <GothicCorners
                color={
                  hud.maxHp > 0 && hud.hp / hud.maxHp <= 0.3
                    ? DARK_MYTHIC_HEX.dangerCoral
                    : DARK_MYTHIC_HEX.ancientBone
                }
                size={3}
              />
              <div
                className="absolute inset-y-0 left-0"
                style={{
                  width: `${ghostPct}%`,
                  backgroundColor: 'rgba(168, 163, 154, 0.36)',
                }}
              />
              <div
                className="absolute inset-y-0 left-0"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor:
                    hud.maxHp > 0 && hud.hp / hud.maxHp <= 0.3
                      ? DARK_MYTHIC_HEX.dangerCoral
                      : DARK_MYTHIC_HEX.ancientBone,
                }}
              />
            </div>

            {/* Minimal Room Progress & Currency */}
            <div className="flex items-center gap-2.5 text-xs tracking-[0.1em] uppercase text-[#cbd5e1] hud-text-shadow">
              <span className="text-[#e2e8f0] font-medium">
                {hud.isAnomalyRun
                  ? `Room ${hud.chamberNumber}/${hud.chamberTotal}`
                  : locationLabel}
              </span>
              {hud.isAnomalyRun && (
                <>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span
                    data-testid="hud-residue-indicator"
                    className="inline-flex items-center gap-1.5 font-mono-num text-[#7cecf4]"
                  >
                    <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0" aria-hidden="true">
                      <polygon
                        points="6,0.8 11,6 6,11.2 1,6"
                        fill="rgba(16, 41, 54, 0.9)"
                        stroke="#38e8f2"
                        strokeWidth="1.2"
                      />
                      <polygon points="6,3.1 8.5,6 6,8.9 3.5,6" fill="#38e8f2" />
                    </svg>
                    <span className="font-semibold text-[#eefbfe]">{hud.runResidueEarned}</span>
                  </span>
                </>
              )}
              {hud.lastResidueGain && hud.lastResidueGain.opacity > 0.02 && (
                <span
                  key={hud.lastResidueGain.seq}
                  data-testid="hud-residue-pulse"
                  className="font-mono-num text-[11px] font-semibold residue-gain-pulse"
                  style={{
                    color: '#67f2fa',
                    opacity: hud.lastResidueGain.opacity,
                  }}
                >
                  {hud.lastResidueGain.label}
                </span>
              )}
            </div>

            {/* Active Temporary Run Corruptions */}
            {hud.activeCorruptions.length > 0 && (
              <div className="flex flex-col gap-1" data-testid="hud-active-corruptions">
                {hud.activeCorruptions.map((mod) => (
                  <div
                    key={mod.id}
                    className="flex items-center gap-2 px-2 py-0.5 max-w-[240px] text-[10px]"
                    style={{
                      backgroundColor: 'rgba(32, 14, 22, 0.88)',
                      borderLeft: '2px solid #f43f5e',
                    }}
                  >
                    <span className="font-semibold text-[#fda4af] truncate">
                      {mod.name}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Active Combo Counter */}
            {hud.comboCount >= 2 && (
              <div className="mt-0.5 flex items-baseline gap-2">
                <span
                  className="font-mono-num text-2xl font-semibold leading-none hud-text-shadow"
                  style={{ color: weaponAccent }}
                >
                  {hud.comboCount}×
                </span>
                <span className="text-[10px] tracking-[0.18em] uppercase text-[#a8a39a] hud-text-shadow">
                  Chain
                </span>
              </div>
            )}

            {/* Compact Active Boons Icon Strip + [Tab] Build Inspector Trigger */}
            {hud.isAnomalyRun && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 max-w-[340px]" data-testid="active-boons-strip">
                {hud.activeBoons.slice(0, 7).map((boon) => {
                  const raritySpec = getBoonRaritySpec(boon.rarity);
                  return (
                    <div
                      key={boon.id}
                      data-testid={`hud-boon-tile-${boon.id}`}
                      title={`${boon.name} (${raritySpec.label}${boon.level > 1 ? ` · Lv.${boon.level}` : ''}) — ${boon.shortStat}`}
                      className="relative w-9 h-9 flex items-center justify-center pointer-events-auto"
                      style={{
                        backgroundColor: 'rgba(13, 16, 24, 0.92)',
                        border: `1px solid ${raritySpec.colorHex}`,
                        boxShadow:
                          boon.rarity === 'legendary'
                            ? `inset 0 0 8px ${raritySpec.colorHex}33`
                            : undefined,
                      }}
                    >
                      <BoonFamilyIcon
                        family={boon.family}
                        color={boon.accentHex}
                        className="w-4 h-4"
                      />
                      <span className="absolute -top-1 -left-1 bg-[#0b0e16] p-[1px]">
                        <RarityEmblem rarity={boon.rarity} className="w-2.5 h-2.5" />
                      </span>
                      {boon.level > 1 && (
                        <span
                          className="absolute -bottom-1 -right-1 px-1 bg-[#0b0e16] border font-mono-num text-[9px] font-bold leading-tight text-[#f8fafc]"
                          style={{ borderColor: raritySpec.colorHex }}
                        >
                          L{boon.level}
                        </span>
                      )}
                    </div>
                  );
                })}
                {hud.activeBoons.length > 7 && (
                  <span className="px-1.5 py-1 bg-[#0f1420]/90 border border-[#334155] font-mono-num text-[10px] font-semibold text-[#cbd5e1]">
                    +{hud.activeBoons.length - 7}
                  </span>
                )}
                {onOpenBuildOverview && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-open-build-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenBuildOverview();
                    }}
                    className="pointer-events-auto h-9 px-2.5 bg-[#121926]/92 hover:bg-[#1a2838] border border-[#38e8f2]/55 hover:border-[#38e8f2] text-[10px] font-mono-num font-semibold uppercase tracking-[0.12em] text-[#7cecf4] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    [Tab] Build{hud.activeBoons.length > 0 ? ` (${hud.activeBoons.length})` : ''}
                  </button>
                )}
              </div>
            )}

            {/* Dedicated Temporary Combat Buffs Row (distinct from persistent run Boons) */}
            {hud.activeBuffs.length > 0 && (
              <div
                className="mt-1 flex flex-wrap items-center gap-1.5 max-w-[360px]"
                data-testid="active-buffs-row"
              >
                {hud.activeBuffs.map((buff) => {
                  const pct =
                    !buff.isReadyState && buff.durationSec > 0
                      ? Math.max(0, Math.min(100, (buff.remainingSec / buff.durationSec) * 100))
                      : null;
                  const iconKind = buff.id.includes('shield') || buff.id.includes('ward')
                    ? 'shield'
                    : buff.id.includes('heat') || buff.id.includes('horizon')
                    ? 'weapon'
                    : 'damage';
                  return (
                    <div
                      key={buff.id}
                      data-testid={`hud-buff-${buff.id}`}
                      className="relative px-2 py-1 flex items-center gap-1.5 overflow-hidden"
                      style={{
                        backgroundColor: 'rgba(13, 18, 28, 0.92)',
                        border: `1px solid ${buff.accentHex}80`,
                      }}
                    >
                      <BuffGlyph kind={iconKind} color={buff.accentHex} className="w-3 h-3 shrink-0" />
                      <span className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[#f1f5f9] whitespace-nowrap">
                        {buff.label}
                      </span>
                      {buff.shortValue && (
                        <span
                          className="font-mono-num text-[10px] font-semibold"
                          style={{ color: buff.accentHex }}
                        >
                          {buff.shortValue}
                        </span>
                      )}
                      {typeof buff.stacks === 'number' && buff.stacks > 0 && (
                        <span
                          className="font-mono-num text-[10px] font-bold"
                          style={{ color: buff.accentHex }}
                        >
                          ×{buff.stacks}
                        </span>
                      )}
                      {!buff.isReadyState && buff.remainingSec > 0 && (
                        <span className="font-mono-num text-[10px] text-[#cbd5e1]">
                          {buff.remainingSec.toFixed(1)}s
                        </span>
                      )}
                      {pct !== null && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 left-0 h-[2px]"
                          style={{ width: `${pct}%`, backgroundColor: buff.accentHex }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Non-blocking Synergy / Catalyst Notification Toast */}
          {hud.synergyToast && (
            <div
              key={hud.synergyToast.seq}
              data-testid="synergy-toast"
              className={`fixed ${hud.bossHud ? 'top-24' : 'top-7'} left-1/2 -translate-x-1/2 px-5 py-2.5 flex items-center gap-3 pointer-events-none`}
              style={{
                opacity: hud.synergyToast.opacity,
                backgroundColor: 'rgba(18, 15, 12, 0.95)',
                border: `1px solid ${hud.synergyToast.accentHex}`,
                boxShadow: `0 12px 28px rgba(0, 0, 0, 0.72), inset 0 2px 0 ${hud.synergyToast.accentHex}`,
              }}
            >
              <SynergyIcon color={hud.synergyToast.accentHex} className="w-5 h-5 shrink-0" />
              <div>
                <div
                  className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: hud.synergyToast.accentHex }}
                >
                  {hud.synergyToast.title}
                </div>
                <div className="text-xs text-[#f8fafc]">{hud.synergyToast.subtitle}</div>
              </div>
            </div>
          )}

          {/* CONTEXTUAL CHARGE / TELEPORT / INTERACT CUE (Isometric Hades layout — 3D floor reticle tracks cursor) */}
          <div className="fixed left-1/2 bottom-24 -translate-x-1/2 pointer-events-none flex flex-col items-center">
            {hud.specialCharging ? (
              <div
                data-testid="rupture-charge-bar"
                data-charge={hud.specialChargeRatio.toFixed(2)}
                className="mt-3 flex flex-col items-center gap-1"
              >
                <div
                  className="w-36 h-1.5 overflow-hidden"
                  style={{
                    backgroundColor: 'rgba(13, 16, 24, 0.92)',
                    border: `1px solid ${
                      hud.specialChargeRatio >= 0.99 ? '#e0fbff' : 'rgba(56, 232, 242, 0.72)'
                    }`,
                  }}
                >
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.max(4, Math.min(100, hud.specialChargeRatio * 100))}%`,
                      background:
                        hud.specialChargeRatio >= 0.99
                          ? 'linear-gradient(90deg, #38e8f2, #e0fbff)'
                          : '#38e8f2',
                    }}
                  />
                </div>
                <div className="text-[10px] font-mono-num font-semibold tracking-[0.18em] uppercase text-[#7cecf4] hud-text-shadow whitespace-nowrap">
                  {hud.specialChargeRatio >= 0.99 ? 'Slam Ready' : 'Charging Slam'}
                </div>
              </div>
            ) : hud.weaponNullshotCharging ? (
              <div
                data-testid="nullshot-charge-bar"
                className="mt-3 flex flex-col items-center gap-1"
              >
                <div className="w-32 h-1.5 overflow-hidden bg-[#0d1018]/92 border border-[#38e8f2]">
                  <div
                    className="h-full bg-[#38e8f2]"
                    style={{
                      width: `${Math.max(10, Math.min(100, hud.weaponNullshotChargeRatio * 100))}%`,
                    }}
                  />
                </div>
                <div className="text-[10px] font-mono-num font-semibold tracking-[0.18em] uppercase text-[#7cecf4] hud-text-shadow whitespace-nowrap">
                  Charging Beam
                </div>
              </div>
            ) : hud.callActive ? (
              <div
                data-testid="call-active-bar"
                className="mt-3 flex flex-col items-center gap-1"
              >
                <div
                  className="w-40 h-1.5 overflow-hidden"
                  style={{
                    backgroundColor: 'rgba(13, 16, 24, 0.94)',
                    border: `1px solid ${hud.callIsGreater ? '#f43f5e' : '#38e8f2'}`,
                  }}
                >
                  <div
                    className="h-full"
                    style={{
                      width: `${
                        hud.callDuration > 0
                          ? Math.max(0, Math.min(100, (hud.callRemaining / hud.callDuration) * 100))
                          : 0
                      }%`,
                      background: hud.callIsGreater
                        ? 'linear-gradient(90deg, #f43f5e, #fbbf24)'
                        : 'linear-gradient(90deg, #38e8f2, #a855f7)',
                    }}
                  />
                </div>
                <div
                  className="text-[10px] font-mono-num font-bold tracking-[0.18em] uppercase hud-text-shadow whitespace-nowrap"
                  style={{ color: hud.callIsGreater ? '#fda4af' : '#7cecf4' }}
                >
                  {hud.callIsGreater ? 'GREATER CALL' : 'STORM CALL'} · {hud.callRemaining.toFixed(1)}s
                </div>
              </div>
            ) : hud.interactPrompt ? (
              <div className="mt-3 text-[11px] font-medium tracking-[0.14em] uppercase text-[#d39a56] hud-text-shadow whitespace-nowrap">
                {hud.interactPrompt}
              </div>
            ) : null}
          </div>

          {/* BOTTOM-LEFT: Clean Weapon Name + Active Mark Cue */}
          <div className="fixed bottom-6 left-7 flex flex-col gap-1 pointer-events-none">
            <div className="flex items-center gap-2">
              {isGravebreaker ? (
                <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path d="M3 15L15 3" stroke={weaponAccent} strokeWidth="1.9" />
                  <path d="M10.5 3H15V7.5" fill="none" stroke={DARK_MYTHIC_HEX.ancientBoneBright} strokeWidth="1.2" />
                  <path d="M4.5 10.5L7.5 13.5" stroke={DARK_MYTHIC_HEX.ancientBoneBright} strokeWidth="1.6" />
                </svg>
              ) : isVoidReapers ? (
                <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path d="M2.5 7.5h10.5l1.5 1.5H9.5l-1 4.5H6l.8-3.8H2.5z" fill="none" stroke={weaponAccent} strokeWidth="1.4" />
                  <path d="M7 4.5h8.5" stroke={DARK_MYTHIC_HEX.ancientBoneBright} strokeWidth="1.3" />
                </svg>
              ) : isRiftScythe ? (
                <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path d="M3.5 15L13 5.5" stroke={DARK_MYTHIC_HEX.ancientBoneBright} strokeWidth="1.4" strokeDasharray="2.5 1.8" />
                  <path d="M9.5 4C13.5 3.2 16 5.8 15 10.5C13.2 8 11.4 6.8 8.8 6.4Z" fill="none" stroke={weaponAccent} strokeWidth="1.5" />
                </svg>
              ) : (
                <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <polygon
                    points="9,1 16,9 9,17 2,9"
                    fill="none"
                    stroke={weaponAccent}
                    strokeWidth="1.4"
                  />
                  <line x1="5.5" y1="12.5" x2="12.5" y2="5.5" stroke={weaponAccent} strokeWidth="1.4" />
                  <line x1="12.5" y1="12.5" x2="5.5" y2="5.5" stroke={DARK_MYTHIC_HEX.ancientBoneBright} strokeWidth="1.15" />
                </svg>
              )}
              <span
                data-testid="hud-weapon-name"
                className="font-display text-sm tracking-[0.14em] uppercase hud-text-shadow"
                style={{ color: weaponAccent }}
              >
                {hud.weaponName}
              </span>
            </div>

            {hud.weaponSupportsMark && hud.hasMarkedTarget && (
              <div className="text-[11px] font-mono-num text-[#52d9e2] hud-text-shadow">
                Marked · {hud.markedRemaining.toFixed(1)}s
              </div>
            )}
          </div>

          {/* BOTTOM-RIGHT: Modular Weapon Telemetry + Combat Kit Cooldown Sockets */}
          <div className="fixed bottom-6 right-7 flex flex-col items-end gap-2.5">
            {/* Void Reapers: Anomaly Heat Gauge */}
            {isVoidReapers && (
              <div
                data-testid="void-reapers-heat-bar"
                data-overheated={hud.weaponOverheated ? 'true' : 'false'}
                className="w-56 px-2.5 py-1.5"
                style={{
                  backgroundColor: 'rgba(13, 16, 24, 0.9)',
                  border: `1px solid ${
                    hud.weaponOverheated
                      ? '#f43f5e'
                      : heatWarning
                      ? '#f59e0b'
                      : 'rgba(56, 232, 242, 0.45)'
                  }`,
                }}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-[0.13em] mb-1">
                  <span
                    style={{
                      color: hud.weaponOverheated
                        ? '#fb7185'
                        : heatWarning
                        ? '#fbbf24'
                        : '#7cecf4',
                    }}
                  >
                    {hud.weaponOverheated
                      ? `OVERHEATED · ${hud.weaponOverheatRemaining.toFixed(1)}s`
                      : heatWarning
                      ? 'HIGH HEAT · +25% BEAM'
                      : 'HEAT'}
                  </span>
                  <span className="text-[#e2e8f0]">{Math.round(hud.weaponHeat)}%</span>
                </div>
                <div className="h-1.5 w-full bg-[#1a2232] overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-75"
                    style={{
                      width: `${Math.round(heatRatio * 100)}%`,
                      backgroundColor: hud.weaponOverheated
                        ? '#f43f5e'
                        : heatWarning
                        ? '#f59e0b'
                        : '#38e8f2',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Rift Scythe / Resonance Staff: Pull Vortex Field Status */}
            {(isRiftScythe || isResonanceStaff) && hud.eventHorizonActive && (
              <div
                data-testid="rift-scythe-horizon-bar"
                className="w-52 px-2.5 py-1.5"
                style={{
                  backgroundColor: 'rgba(16, 14, 28, 0.92)',
                  border: `1px solid ${isResonanceStaff ? '#c084fc' : '#b784f7'}`,
                }}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-num uppercase tracking-[0.14em] mb-1">
                  <span className="text-[#d8b4fe]">
                    {isResonanceStaff ? 'RESONANCE PULSE' : 'PULL FIELD'}
                  </span>
                  <span className="text-[#f8fafc]">{hud.eventHorizonRemaining.toFixed(1)}s</span>
                </div>
                <div className="h-1 w-full bg-[#1c1a30] overflow-hidden">
                  <div
                    className="h-full bg-[#b784f7]"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.eventHorizonRemaining / 2.0) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Ability Sockets */}
            <div className="flex items-end gap-3" data-testid="hud-combat-sockets">
              <AbilitySocket
                keyLabel="LMB"
                name={
                  isVoidReapers
                    ? hud.weaponOverheated
                      ? 'Cooling'
                      : 'Shoot'
                    : isVoidBow
                    ? `Arrow ${hud.comboStep || 1}/3`
                    : `Attack ${hud.comboStep || 1}/3`
                }
                cooldown={isVoidReapers && hud.weaponOverheated ? hud.weaponOverheatRemaining : 0}
                maxCooldown={isVoidReapers ? hud.weaponOverheatDuration : 1}
                accentHex={weaponAccent}
                active={hud.comboStep > 0 || (isVoidReapers && !hud.weaponOverheated && heatRatio > 0.1)}
                icon={
                  isGravebreaker ? (
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9">
                      <path d="M5 19L19 5M13 5h6v6M6.5 13.5l4 4" />
                    </svg>
                  ) : isVoidReapers ? (
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <path d="M4 10h12l2 2h-6l-1.5 5H7.5l1-4.5H4z" />
                      <line x1="18" y1="9" x2="21" y2="9" />
                    </svg>
                  ) : isVoidBow ? (
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <path d="M6 18C13 18 18 13 18 6" />
                      <line x1="6" y1="18" x2="18" y2="6" strokeDasharray="2 2" />
                      <path d="M8 8l10-2-2 10" />
                    </svg>
                  ) : isResonanceStaff ? (
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <line x1="5" y1="19" x2="14" y2="10" />
                      <circle cx="16.5" cy="7.5" r="3.2" />
                    </svg>
                  ) : isRiftScythe ? (
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <path d="M5 19L16.5 7.5" strokeDasharray="3 2" />
                      <path d="M12 5.5c4.5-1 8 2 7 7.5-2-2.5-4.5-4-7.5-4.5z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <path d="M5 19L18 6M14 5l5 1-1 5M7 15l2 2" />
                    </svg>
                  )
                }
              />

              <div data-testid="hud-special-socket">
                <AbilitySocket
                  keyLabel="RMB"
                  name={
                    isGravebreaker
                      ? hud.specialCharging
                        ? 'Charging'
                        : 'Slam'
                      : isVoidReapers
                      ? 'Beam'
                      : isPhaseBlade
                      ? 'Sever'
                      : isVoidBow
                      ? 'Volley'
                      : isResonanceStaff
                      ? 'Pulse'
                      : isRiftScythe
                      ? 'Pull'
                      : 'Throw'
                  }
                  cooldown={hud.specialCooldown}
                  maxCooldown={hud.specialMaxCooldown}
                  accentHex={isRiftScythe ? '#b784f7' : weaponAccent}
                  active={
                    isGravebreaker
                      ? hud.specialCharging
                      : isVoidReapers
                      ? hud.weaponNullshotCharging || heatWarning
                      : isRiftScythe || isResonanceStaff
                      ? hud.eventHorizonActive
                      : hud.hasMarkedTarget
                  }
                  readyHighlight={
                    (hud.specialCharging && hud.specialChargeRatio >= 0.99) ||
                    (isVoidReapers && heatWarning && hud.specialCooldown <= 0.05)
                  }
                  icon={
                    isGravebreaker ? (
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                        <path d="M12 4v12M8 10l4 6 4-6" />
                        <path d="M4 19h16M7 16l-2 3M17 16l2 3" />
                      </svg>
                    ) : isVoidReapers ? (
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <line x1="3" y1="12" x2="21" y2="12" />
                        <circle cx="12" cy="12" r="4" />
                        <polyline points="17,8 21,12 17,16" />
                      </svg>
                    ) : isRiftScythe ? (
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                        <circle cx="12" cy="12" r="7.5" strokeDasharray="4 2" />
                        <circle cx="12" cy="12" r="2.5" fill="currentColor" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                        <path d="M12 4v15M12 4l-2 3m2-3l2 3" />
                        <path d="M6 7l5 11M18 7l-5 11" />
                      </svg>
                    )
                  }
                />
              </div>

              {/* E — Unique Per-Weapon Signature Skill! */}
              {(() => {
                const skillKit = getWeaponSkillKit(hud.weaponId);
                const eSkill = skillKit.eSkill;
                const ult = skillKit.ultimate;
                const eReady = hud.weaponSkillCooldown <= 0.05;
                const isShadowBlinkWeapon = eSkill.id === 'shadow_blink';

                return (
                  <>
                    {isShadowBlinkWeapon ? (
                      <div
                        className="flex flex-col items-center"
                        data-testid="hud-blink-socket"
                        data-weapon-eskill={eSkill.id}
                        data-marked-target={hud.hasMarkedTarget ? 'true' : 'false'}
                        data-blink-ready={
                          hud.hasMarkedTarget && hud.markedTargetInRange && hud.blinkCooldown <= 0.05
                            ? 'true'
                            : 'false'
                        }
                      >
                        <div
                          className="mb-1 flex items-center gap-1"
                          aria-label={
                            hud.hasMarkedTarget
                              ? hud.markedTargetInRange
                                ? 'Target marked in blink range'
                                : 'Target marked out of blink range'
                              : 'Throw to mark enemy'
                          }
                        >
                          <span
                            className="block w-2 h-2 rotate-45 transition-all"
                            style={{
                              backgroundColor: hud.hasMarkedTarget
                                ? hud.markedTargetInRange
                                  ? '#38e8f2'
                                  : '#f59e0b'
                                : 'rgba(51, 65, 85, 0.55)',
                              border: `1px solid ${
                                hud.hasMarkedTarget
                                  ? hud.markedTargetInRange
                                    ? '#e0f2fe'
                                    : '#fde68a'
                                  : '#475569'
                              }`,
                              boxShadow:
                                hud.hasMarkedTarget && hud.markedTargetInRange && hud.blinkCooldown <= 0.05
                                  ? '0 0 8px rgba(56, 232, 242, 0.9)'
                                  : 'none',
                            }}
                          />
                          <span
                            className="text-[9px] font-bold tracking-[0.14em] uppercase"
                            style={{
                              color: hud.hasMarkedTarget
                                ? hud.markedTargetInRange
                                  ? '#67f5ff'
                                  : '#fbbf24'
                                : '#64748b',
                            }}
                          >
                            {hud.hasMarkedTarget
                              ? hud.markedTargetInRange
                                ? 'Marked'
                                : 'Too Far'
                              : 'No Mark'}
                          </span>
                        </div>
                        <AbilitySocket
                          keyLabel="E"
                          name={
                            hud.hasMarkedTarget && hud.markedTargetInRange && hud.blinkCooldown <= 0.05
                              ? 'Blink!'
                              : 'Blink'
                          }
                          cooldown={hud.blinkCooldown}
                          maxCooldown={hud.blinkMaxCooldown}
                          accentHex={
                            hud.hasMarkedTarget && !hud.markedTargetInRange ? '#f59e0b' : eSkill.accentHex
                          }
                          active={hud.hasMarkedTarget && hud.markedTargetInRange}
                          readyHighlight={
                            hud.hasMarkedTarget && hud.markedTargetInRange && hud.blinkCooldown <= 0.05
                          }
                          icon={<WeaponESkillIcon kind={eSkill.iconKind} />}
                        />
                      </div>
                    ) : (
                      <div
                        className="flex flex-col items-center"
                        data-testid="hud-eskill-socket"
                        data-weapon-eskill={eSkill.id}
                        data-eskill-ready={eReady ? 'true' : 'false'}
                        data-eskill-cooldown={hud.weaponSkillCooldown.toFixed(2)}
                      >
                        <div className="mb-1 flex items-center gap-1">
                          <span
                            className="block w-2 h-2 rotate-45 transition-all"
                            style={{
                              backgroundColor: eReady ? eSkill.accentHex : 'rgba(51, 65, 85, 0.55)',
                              border: `1px solid ${eReady ? '#f8fafc' : '#475569'}`,
                              boxShadow: eReady ? `0 0 8px ${eSkill.accentHex}` : 'none',
                            }}
                          />
                          <span
                            className="text-[9px] font-bold tracking-[0.14em] uppercase"
                            style={{
                              color: eReady ? eSkill.accentHex : '#64748b',
                            }}
                          >
                            {eReady
                              ? isVoidReapers && (heatWarning || hud.weaponOverheated)
                                ? 'Vent!'
                                : isResonanceStaff && hud.veilActiveRemaining > 0.1
                                ? 'Shielded'
                                : eSkill.readyHint
                              : 'Recharging'}
                          </span>
                        </div>
                        <AbilitySocket
                          keyLabel="E"
                          name={eSkill.shortLabel}
                          cooldown={hud.weaponSkillCooldown}
                          maxCooldown={hud.weaponSkillMaxCooldown}
                          accentHex={eSkill.accentHex}
                          active={
                            eReady ||
                            (isResonanceStaff && hud.veilActiveRemaining > 0.1)
                          }
                          readyHighlight={
                            eReady &&
                            (isVoidReapers ? heatWarning || hud.weaponOverheated : true)
                          }
                          icon={<WeaponESkillIcon kind={eSkill.iconKind} />}
                        />
                      </div>
                    )}

                    {/* F — Per-Weapon Overdrive Ultimate (4-Segment Gauge) */}
                    <div
                      className="flex flex-col items-center"
                      data-testid="hud-call-socket"
                      data-weapon-ultimate={ult.id}
                      data-call-gauge={Math.round(hud.callGauge)}
                      data-call-segments={hud.callSegmentsReady}
                      data-call-active={hud.callActive ? 'true' : 'false'}
                    >
                      <div
                        className="mb-1 flex items-center gap-0.5 w-12"
                        aria-label={`${ult.name} gauge ${Math.round(hud.callGauge)}%`}
                      >
                        {[0, 1, 2, 3].map((seg) => {
                          const segFill = hud.callActive
                            ? hud.callDuration > 0
                              ? Math.max(0, Math.min(1, hud.callRemaining / hud.callDuration))
                              : 0
                            : Math.max(0, Math.min(1, (hud.callGauge - seg * 25) / 25));
                          const isFilled = segFill >= 0.99;
                          return (
                            <div
                              key={seg}
                              className="flex-1 h-1.5 overflow-hidden"
                              style={{
                                backgroundColor: 'rgba(30, 36, 52, 0.85)',
                                border: `1px solid ${
                                  hud.callActive || callMaxReady
                                    ? '#f43f5e'
                                    : isFilled
                                    ? ult.accentHex
                                    : 'rgba(71, 85, 105, 0.7)'
                                }`,
                              }}
                            >
                              <div
                                className="h-full"
                                style={{
                                  width: `${Math.round(segFill * 100)}%`,
                                  backgroundColor:
                                    hud.callActive || callMaxReady
                                      ? '#f43f5e'
                                      : isFilled
                                      ? ult.accentHex
                                      : '#38e8f2',
                                }}
                              />
                            </div>
                          );
                        })}
                      </div>
                      <AbilitySocket
                        keyLabel="F"
                        name={
                          hud.callActive
                            ? ult.shortLabel
                            : callMaxReady
                            ? `${ult.shortLabel}!`
                            : callReady
                            ? `${ult.shortLabel} ${hud.callSegmentsReady}/4`
                            : `${ult.shortLabel} ${Math.round(hud.callGauge)}%`
                        }
                        cooldown={hud.callActive ? hud.callRemaining : 0}
                        maxCooldown={hud.callActive ? Math.max(0.1, hud.callDuration) : 1}
                        accentHex={callMaxReady || hud.callIsGreater ? '#f43f5e' : ult.accentHex}
                        active={hud.callActive || callReady}
                        readyHighlight={callMaxReady || hud.callActive}
                        icon={
                          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <polygon points="13,2 4.5,13.5 11.5,13.5 10.5,22 19.5,10.5 12.5,10.5" />
                          </svg>
                        }
                      />
                    </div>
                  </>
                );
              })()}

              <div className="flex flex-col items-center">
                <div
                  className="mb-1 flex items-center gap-1"
                  aria-label={`Dash charges ${hud.dashCharges} of ${hud.dashMaxCharges}`}
                >
                  {Array.from({ length: hud.dashMaxCharges }).map((_, i) => (
                    <span
                      key={i}
                      className="block w-3 h-1"
                      style={{
                        backgroundColor: i < hud.dashCharges ? '#38e8f2' : 'rgba(71, 85, 105, 0.5)',
                      }}
                    />
                  ))}
                </div>
                <AbilitySocket
                  keyLabel="SPC"
                  name={`Dash ${hud.dashCharges}/${hud.dashMaxCharges}`}
                  cooldown={hud.dashCharges === 0 ? hud.dashCooldown : 0}
                  maxCooldown={hud.dashMaxCooldown}
                  accentHex={DARK_MYTHIC_HEX.spectralCyan}
                  active={hud.dashCharges > 0}
                  icon={
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <path d="M4 12h13M13 7l6 5-6 5" />
                      <line x1="2" y1="8" x2="7" y2="8" />
                      <line x1="2" y1="16" x2="7" y2="16" />
                    </svg>
                  }
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* TOP-RIGHT UTILITY ICONS (Shared across Hub & Combat) */}
      <div className="fixed top-6 right-7 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Controls overlay"
          title="Controls (H)"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleControls();
          }}
          className="relative w-10 h-10 flex items-center justify-center bg-[#14151d]/90 hover:bg-[#1e212e] border border-[#383d4c] hover:border-[#a8a39a]/65 text-[#a8a39a] hover:text-[#e6e1d7] transition-colors cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.9.4-1 1-1 1.7" />
            <circle cx="12" cy="17" r="0.6" fill="currentColor" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          title={muted ? 'Unmute (M)' : 'Mute (M)'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="relative w-10 h-10 flex items-center justify-center bg-[#14151d]/90 hover:bg-[#1e212e] border border-[#383d4c] hover:border-[#a8a39a]/65 text-[#a8a39a] hover:text-[#e6e1d7] transition-colors cursor-pointer"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M11 5L6 9H3v6h3l5 4V5z" />
              <path d="M22 9l-6 6M16 9l6 6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M11 5L6 9H3v6h3l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          )}
        </button>

        {!hud.inAnchorHub && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart encounter"
            title="Restart (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="relative w-10 h-10 flex items-center justify-center bg-[#14151d]/90 hover:bg-[#1e212e] border border-[#383d4c] hover:border-[#a8a39a]/65 text-[#a8a39a] hover:text-[#e6e1d7] transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause game"
          title="Pause (P / Esc)"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="relative w-10 h-10 flex items-center justify-center bg-[#14151d]/90 hover:bg-[#1e212e] border border-[#383d4c] hover:border-[#a8a39a]/65 text-[#a8a39a] hover:text-[#e6e1d7] transition-colors cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7">
            <rect x="6" y="5" width="4" height="14" />
            <rect x="14" y="5" width="4" height="14" />
          </svg>
        </button>
      </div>

      {/* MINIMAL LOCATION / ROOM BANNER */}
      {hud.bannerOpacity > 0.02 && (
        <div
          className={`fixed ${hud.bossHud ? 'top-24' : 'top-16'} left-1/2 -translate-x-1/2 text-center pointer-events-none px-6 py-2`}
          style={{
            opacity: hud.bannerOpacity,
            background:
              'linear-gradient(90deg, transparent 0%, rgba(8, 12, 18, 0.65) 24%, rgba(8, 12, 18, 0.65) 76%, transparent 100%)',
          }}
        >
          <div className="font-display text-lg tracking-[0.2em] text-[#f0ece4] hud-text-shadow">
            {hud.bannerText
              .replace(/THE ANCHOR/gi, 'SAFEHOUSE')
              .replace(/CHAMBER/gi, 'ROOM')
              .replace(/^SECTOR\s+[A-Z0-9]+\s*·\s*/i, '')}
          </div>
        </div>
      )}

      {/* IN-RUN TACTICAL STORY RADIO TRANSMISSION (VERA / SUBJECT ZERO-4) */}
      {hud.storyComm && hud.storyComm.opacity > 0.02 && !hud.inTutorialLobby && !hud.inAnchorHub && (
        <div
          data-testid="hud-story-comm"
          className="fixed bottom-16 left-6 max-w-md px-4 py-3 pointer-events-none"
          style={{
            opacity: hud.storyComm.opacity,
            backgroundColor: 'rgba(9, 13, 22, 0.92)',
            borderLeft: `3px solid ${hud.storyComm.accentHex}`,
            borderTop: '1px solid rgba(148, 163, 184, 0.2)',
            borderRight: '1px solid rgba(148, 163, 184, 0.16)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.72)',
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block w-1.5 h-1.5 animate-pulse"
                style={{ backgroundColor: hud.storyComm.accentHex }}
              />
              <span
                className="text-[10px] font-mono-num font-bold uppercase tracking-[0.16em]"
                style={{ color: hud.storyComm.accentHex }}
              >
                {hud.storyComm.speaker}
              </span>
            </div>
            <span className="text-[9px] font-mono-num uppercase tracking-[0.14em] text-[#64748b]">
              {hud.storyComm.callsign}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#f1f5f9]">
            {hud.storyComm.text}
          </p>
        </div>
      )}

      {/* ATMOSPHERIC FIELD TRANSMISSION / LORE CAPTION */}
      {!hud.storyComm && hud.loreOpacity > 0.02 && hud.loreText && !hud.inTutorialLobby && (
        <div
          data-testid="hud-lore-caption"
          className="fixed bottom-16 left-6 max-w-md px-4 py-2.5 pointer-events-none"
          style={{
            opacity: hud.loreOpacity,
            backgroundColor: 'rgba(10, 13, 21, 0.88)',
            borderLeft: '2px solid #38e8f2',
            borderTop: '1px solid rgba(56, 232, 242, 0.22)',
            borderRight: '1px solid rgba(56, 232, 242, 0.16)',
            borderBottom: '1px solid rgba(56, 232, 242, 0.16)',
            boxShadow: '0 10px 26px rgba(0, 0, 0, 0.65)',
          }}
        >
          <div className="text-[10px] font-mono-num font-semibold uppercase tracking-[0.16em] text-[#38e8f2]">
            {hud.loreTitle}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#e2e8f0]">
            {hud.loreText}
          </p>
        </div>
      )}

      {/* MINIMAL QUICK TIPS STRIP (Bottom-Center HUD) */}
      <QuickTipsOverlay
        variant="hud"
        context={hud.inAnchorHub ? 'hub' : 'combat'}
        weaponId={hud.weaponId}
        rotationKey={`${hud.encounterMode}:${hud.chamberNumber}`}
        hidden={hud.hubTransitioning || Boolean(hud.hubInteractPrompt)}
      />
    </div>
  );
};
