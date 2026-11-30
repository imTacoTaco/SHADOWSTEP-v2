import React, { useState } from 'react';
import {
  MIXED_CHALLENGES,
  MIXED_CHALLENGE_ORDER,
  TEST_ARENA_ORDER,
  TEST_ARENA_PRESETS,
} from '../game/enemyAi';
import { DARK_MYTHIC_HEX } from '../game/palette';
import type {
  ActiveBoon,
  ActiveCorruptionModifier,
  ArenaModeId,
  DeathLogSummary,
  EncounterMode,
  GamePhase,
  MixedChallengeId,
  PlayerProfile,
  RunStats,
  WeaponId,
} from '../game/types';
import { getWeaponDefinition } from '../game/weapons';

interface StatusModalProps {
  phase: Exclude<GamePhase, 'title' | 'playing' | 'boon_select' | 'catalyst_select' | 'chamber_event'>;
  encounterMode: EncounterMode;
  inAnchorHub: boolean;
  weaponId: WeaponId;
  runSeed: number;
  challengeLabel: string;
  chamberNumber: number;
  chamberTotal: number;
  activeBoons: ActiveBoon[];
  activeCorruptions: ActiveCorruptionModifier[];
  shards: number;
  hasCheckpoint: boolean;
  checkpointName: string;
  sealsTotal: number;
  discoveriesTotal: number;
  stats: RunStats;
  deathLog: DeathLogSummary | null;
  playerProfile: PlayerProfile;
  sensitivity: number;
  onSensitivityChange: (value: number) => void;
  masterVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  onMasterVolumeChange: (value: number) => void;
  onSfxVolumeChange: (value: number) => void;
  onAmbienceVolumeChange: (value: number) => void;
  onResume: () => void;
  onRespawnCheckpoint: () => void;
  onRestart: () => void;
  onEnterAnchorHub: () => void;
  onStartChallenge: (challengeId: ArenaModeId) => void;
  onStartMainChapel: () => void;
  onReturnTitle: () => void;
  onResetProfile: () => void;
  onOpenBuildOverview?: () => void;
}

function formatDuration(sec: number): string {
  const whole = Math.max(0, Math.floor(sec));
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  phase,
  encounterMode,
  inAnchorHub,
  weaponId,
  chamberNumber,
  chamberTotal,
  activeBoons,
  hasCheckpoint,
  checkpointName,
  stats,
  deathLog,
  playerProfile,
  sensitivity,
  onSensitivityChange,
  masterVolume,
  sfxVolume,
  ambienceVolume,
  onMasterVolumeChange,
  onSfxVolumeChange,
  onAmbienceVolumeChange,
  onResume,
  onRespawnCheckpoint,
  onRestart,
  onEnterAnchorHub,
  onStartChallenge,
  onReturnTitle,
  onResetProfile,
  onOpenBuildOverview,
}) => {
  const [practiceMapsOpen, setPracticeMapsOpen] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const isDevBuild = import.meta.env.DEV;
  const isPaused = phase === 'paused';
  const isVictory = phase === 'victory';
  const isDefeat = phase === 'defeat';
  const isAnomalyRun = encounterMode === 'anomaly_run';
  const isMixedTrial = encounterMode !== 'main' && !inAnchorHub;
  const weaponDef = getWeaponDefinition(weaponId);

  const canRespawnAtCheckpoint =
    !isMixedTrial && !inAnchorHub && !isVictory && !isPaused && hasCheckpoint;
  const currentChallengeIdx =
    isMixedTrial && encounterMode in MIXED_CHALLENGES
      ? MIXED_CHALLENGE_ORDER.indexOf(encounterMode as MixedChallengeId)
      : -1;
  const nextChallengeId: MixedChallengeId | null =
    currentChallengeIdx >= 0 && currentChallengeIdx < MIXED_CHALLENGE_ORDER.length - 1
      ? MIXED_CHALLENGE_ORDER[currentChallengeIdx + 1]
      : null;

  const heading = isPaused
    ? 'Paused'
    : isVictory
    ? 'Victory'
    : isAnomalyRun
    ? `Defeated · Room ${chamberNumber}/${chamberTotal}`
    : 'Defeated';

  const subtitle = isPaused
    ? inAnchorHub
      ? `Safehouse · ${weaponDef.name}`
      : isAnomalyRun
      ? `Room ${chamberNumber} of ${chamberTotal} · ${weaponDef.name}`
      : weaponDef.name
    : isVictory
    ? `Cleared in ${formatDuration(stats.elapsedSeconds)}`
    : deathLog
    ? `Defeated by ${deathLog.sourceName} (${deathLog.abilityName})`
    : `Survived ${formatDuration(stats.elapsedSeconds)}`;

  const frameBorderColor = isVictory
    ? `${DARK_MYTHIC_HEX.spectralCyan}77`
    : isPaused
    ? '#2d374c'
    : `${DARK_MYTHIC_HEX.dangerCoral}77`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'rgba(8, 10, 16, 0.84)', backdropFilter: 'blur(4px)' }}
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div
        className="relative w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto p-6"
        style={{
          backgroundColor: 'rgba(13, 16, 24, 0.98)',
          border: `1px solid ${frameBorderColor}`,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.78)',
        }}
      >
        <h2 className="font-display text-2xl font-bold tracking-[0.12em] text-[#f8fafc]">
          {heading}
        </h2>
        <p className="mt-1 text-xs text-[#94a3b8]">{subtitle}</p>

        {/* Active Powers Summary (Pause during Run) */}
        {isPaused && isAnomalyRun && !inAnchorHub && (
          <div
            data-testid="pause-build-overview"
            className="mt-4 pt-3.5 border-t border-[#232b3e] flex items-center justify-between gap-3"
          >
            <span className="text-xs text-[#cbd5e1]">
              {activeBoons.length === 0
                ? 'No powers yet'
                : `${activeBoons.length} active ${activeBoons.length === 1 ? 'power' : 'powers'}`}
            </span>
            {onOpenBuildOverview && (
              <button
                type="button"
                data-testid="pause-open-build-btn"
                onClick={onOpenBuildOverview}
                className="px-3 py-1 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2]/70 text-[#7cecf4] text-xs font-medium transition-colors cursor-pointer"
              >
                View Build [Tab]
              </button>
            )}
          </div>
        )}

        {/* Pause Sliders */}
        {isPaused && (
          <div className="mt-4 pt-4 border-t border-[#232b3e] space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs text-[#cbd5e1] mb-1">
                <label htmlFor="camera-sensitivity">Sensitivity</label>
                <span className="font-mono-num text-[#38e8f2]">{sensitivity.toFixed(1)}×</span>
              </div>
              <input
                id="camera-sensitivity"
                type="range"
                min="0.4"
                max="2.2"
                step="0.1"
                value={sensitivity}
                onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
                className="w-full accent-[#38e8f2] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-[#cbd5e1] mb-1">
                <label htmlFor="pause-master-vol">Master Volume</label>
                <span className="font-mono-num text-[#38e8f2]">
                  {Math.round(masterVolume * 100)}%
                </span>
              </div>
              <input
                id="pause-master-vol"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={masterVolume}
                onChange={(e) => onMasterVolumeChange(parseFloat(e.target.value))}
                className="w-full accent-[#38e8f2] cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between text-xs text-[#94a3b8] mb-1">
                  <label htmlFor="pause-sfx-vol">SFX</label>
                  <span className="font-mono-num text-[#38e8f2]">
                    {Math.round(sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  id="pause-sfx-vol"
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
                <div className="flex items-center justify-between text-xs text-[#94a3b8] mb-1">
                  <label htmlFor="pause-amb-vol">Music</label>
                  <span className="font-mono-num text-[#38e8f2]">
                    {Math.round(ambienceVolume * 100)}%
                  </span>
                </div>
                <input
                  id="pause-amb-vol"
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
        )}

        {/* Non-official Victory / Defeat Stats */}
        {(isVictory || isDefeat) && (
          <div
            data-testid={isDefeat ? 'death-log-section' : undefined}
            className="mt-4 pt-4 border-t border-[#232b3e] space-y-3"
          >
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-2.5 bg-[#0f131f] border border-[#222a3c]">
                <div className="font-mono-num text-lg font-bold text-[#38e8f2]">
                  {formatDuration(stats.elapsedSeconds)}
                </div>
                <div className="text-[11px] text-[#94a3b8]">Time</div>
              </div>
              <div className="p-2.5 bg-[#0f131f] border border-[#222a3c]">
                <div className="font-mono-num text-lg font-bold text-[#f8fafc]">{stats.kills}</div>
                <div className="text-[11px] text-[#94a3b8]">Kills</div>
              </div>
              <div className="p-2.5 bg-[#0f131f] border border-[#222a3c]">
                <div className="font-mono-num text-lg font-bold text-[#f8fafc]">
                  {Math.round(stats.damageDealt)}
                </div>
                <div className="text-[11px] text-[#94a3b8]">Damage</div>
              </div>
            </div>

            {isDefeat && deathLog && (
              <div className="p-3 bg-[#17121b] border border-[#f43f5e]/35 text-xs text-[#cbd5e1] leading-relaxed">
                {deathLog.tacticalHint}
              </div>
            )}
          </div>
        )}

        {/* Primary Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              Resume
            </button>
          ) : canRespawnAtCheckpoint ? (
            <button
              type="button"
              data-start="true"
              onClick={onRespawnCheckpoint}
              className="w-full py-2.5 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              Respawn · {checkpointName}
            </button>
          ) : isVictory && nextChallengeId ? (
            <button
              type="button"
              data-start="true"
              onClick={() => onStartChallenge(nextChallengeId)}
              className="w-full py-2.5 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              Next Map
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-2.5 bg-[#122430] hover:bg-[#193546] border border-[#38e8f2] text-[#f8fafc] text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              {isVictory ? 'Play Again' : 'Try Again'}
            </button>
          )}

          <div className="flex gap-2">
            {!inAnchorHub && (
              <button
                type="button"
                data-testid="status-return-anchor"
                onClick={onEnterAnchorHub}
                className="flex-1 py-2 bg-[#141a28] hover:bg-[#1c2538] border border-[#38e8f2]/45 text-[#7cecf4] text-xs font-medium transition-colors cursor-pointer"
              >
                Safehouse
              </button>
            )}
            {!inAnchorHub && (isPaused || canRespawnAtCheckpoint) && (
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 py-2 bg-[#161b28] hover:bg-[#202739] border border-[#334155] text-[#e2e8f0] text-xs font-medium transition-colors cursor-pointer"
              >
                Restart
              </button>
            )}
            <button
              type="button"
              onClick={onReturnTitle}
              className="flex-1 py-2 bg-[#161b28] hover:bg-[#202739] border border-[#334155] text-[#94a3b8] hover:text-[#f8fafc] text-xs font-medium transition-colors cursor-pointer"
            >
              Title
            </button>
          </div>
        </div>

        {/* Collapsible Practice Maps */}
        <div className="mt-4 pt-3 border-t border-[#232b3e]">
          <button
            type="button"
            onClick={() => setPracticeMapsOpen((v) => !v)}
            className="w-full flex items-center justify-between text-xs text-[#64748b] hover:text-[#cbd5e1] transition-colors cursor-pointer"
          >
            <span>Practice Maps</span>
            <span>{practiceMapsOpen ? 'Hide' : 'Show'}</span>
          </button>

          {practiceMapsOpen && (
            <div className="mt-2.5 space-y-2">
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'anomaly_run', label: 'Full Run' },
                    { id: 'urban_garage', label: 'Garage' },
                    { id: 'urban_subway', label: 'Subway' },
                    { id: 'urban_rooftop', label: 'Rooftop' },
                  ] as const
                ).map((item) => {
                  const active = encounterMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onStartChallenge(item.id)}
                      className="py-1.5 px-1 text-center text-[11px] font-medium transition-colors cursor-pointer truncate"
                      style={{
                        backgroundColor: active ? '#142430' : '#0f131f',
                        border: `1px solid ${active ? '#38e8f2' : '#263044'}`,
                        color: active ? '#38e8f2' : '#cbd5e1',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-5 gap-1">
                {TEST_ARENA_ORDER.map((id) => {
                  const spec = TEST_ARENA_PRESETS[id];
                  const active = encounterMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onStartChallenge(id)}
                      className="py-1 px-1 text-center text-[10px] transition-colors cursor-pointer truncate"
                      style={{
                        backgroundColor: active ? '#142430' : '#0f131f',
                        border: `1px solid ${active ? '#38e8f2' : '#263044'}`,
                        color: active ? '#38e8f2' : '#94a3b8',
                      }}
                    >
                      {spec.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {MIXED_CHALLENGE_ORDER.map((id) => {
                  const spec = MIXED_CHALLENGES[id];
                  const active = encounterMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onStartChallenge(id)}
                      className="py-1 px-1 text-center text-[10px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? '#142430' : '#0f131f',
                        border: `1px solid ${active ? '#38e8f2' : '#263044'}`,
                        color: active ? '#38e8f2' : '#94a3b8',
                      }}
                    >
                      Trial {spec.code}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isDevBuild && (
            <div className="mt-2.5 pt-2.5 border-t border-[#1e2638] flex items-center justify-between text-[11px] text-[#64748b]">
              <span className="font-mono-num">
                Save v{playerProfile.schemaVersion} · ◇ {playerProfile.anomalyResidue}
              </span>
              {!confirmingReset ? (
                <button
                  type="button"
                  data-testid="dev-profile-reset-btn"
                  onClick={() => setConfirmingReset(true)}
                  className="text-[#94a3b8] hover:text-[#fb7185] cursor-pointer"
                >
                  Reset Save
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="dev-profile-reset-confirm"
                    onClick={() => {
                      onResetProfile();
                      setConfirmingReset(false);
                    }}
                    className="text-[#fb7185] font-semibold cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="text-[#94a3b8] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
