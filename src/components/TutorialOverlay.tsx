import React, { useState } from 'react';
import { TUTORIAL_WEAPON_ORDER, type TutorialLobbySnapshot } from '../game/tutorialLobby';
import type { WeaponId } from '../game/types';
import { getWeaponDefinition } from '../game/weapons';
import { getWeaponSkillKit } from '../game/weaponSkills';

export interface TutorialOverlayProps {
  tutorial: TutorialLobbySnapshot;
  weaponId: WeaponId;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onRefillSkills: () => void;
  onStartRun: () => void;
}

const SHORT_WEAPON_NAMES: Record<WeaponId, string> = {
  spectral_daggers: 'Daggers',
  phase_blade: 'Blade',
  void_bow: 'Bow',
  resonance_staff: 'Staff',
  gravebreaker: 'Sword',
  void_reapers: 'Pistols',
  rift_scythe: 'Scythe',
};

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  tutorial,
  weaponId,
  onSelectWeapon,
  onRefillSkills,
  onStartRun,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const weaponDef = getWeaponDefinition(weaponId);
  const skillKit = getWeaponSkillKit(weaponId);

  return (
    <div data-testid="tutorial-lobby-overlay" className="fixed inset-0 z-20 pointer-events-none">
      {/* Top-Center Live 1-7 Weapon Switcher Strip */}
      <div
        data-testid="tutorial-weapon-bar"
        className="fixed top-4 left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-1 px-2 py-1.5"
        style={{
          backgroundColor: 'rgba(11, 14, 22, 0.9)',
          border: '1px solid rgba(56, 232, 242, 0.32)',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.65)',
        }}
      >
        <span className="px-2 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#94a3b8] whitespace-nowrap">
          Weapons
        </span>
        {TUTORIAL_WEAPON_ORDER.map((id, idx) => {
          const def = getWeaponDefinition(id);
          const active = id === weaponId;
          const tried = tutorial.triedWeapons.includes(id);
          return (
            <button
              key={id}
              type="button"
              data-testid={`tutorial-weapon-btn-${id}`}
              onClick={(e) => {
                e.currentTarget.blur();
                onSelectWeapon(id);
              }}
              className="relative flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium tracking-[0.06em] uppercase transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: active ? 'rgba(22, 34, 48, 0.96)' : 'rgba(15, 20, 30, 0.72)',
                border: `1px solid ${active ? def.accentHex : 'rgba(51, 65, 85, 0.7)'}`,
                color: active ? '#f8fafc' : '#cbd5e1',
                boxShadow: active ? `0 0 12px ${def.accentHex}38` : 'none',
              }}
              title={`${def.name} — Press ${idx + 1}`}
            >
              <span
                className="font-mono-num text-[10px] font-bold"
                style={{ color: active ? def.accentHex : '#64748b' }}
              >
                {idx + 1}
              </span>
              <span>{SHORT_WEAPON_NAMES[id]}</span>
              {tried && !active && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5"
                  style={{ backgroundColor: def.accentHex, opacity: 0.75 }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Right-Side Guided Training Checklist & Active Weapon Move Sheet */}
      <aside
        aria-label="Tutorial training guide"
        data-testid="tutorial-checklist-panel"
        className="fixed top-20 right-6 w-80 max-w-[calc(100vw-2rem)] pointer-events-auto"
        style={{
          backgroundColor: 'rgba(11, 14, 22, 0.92)',
          border: `1px solid ${tutorial.allCompleted ? '#38e8f2' : 'rgba(71, 85, 105, 0.72)'}`,
          boxShadow: '0 14px 36px rgba(0, 0, 0, 0.72)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#1e293b]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-bold tracking-[0.16em] uppercase text-[#f8fafc]">
                Training Lobby
              </span>
              <span
                data-testid="tutorial-progress-count"
                className="font-mono-num text-[11px] font-semibold"
                style={{ color: tutorial.allCompleted ? '#34d399' : '#38e8f2' }}
              >
                {tutorial.completedCount}/{tutorial.totalSteps}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] tracking-[0.06em] text-[#94a3b8]">
              {tutorial.allCompleted
                ? 'All core mechanics mastered — test freely or start a run'
                : 'Practice every move on the dummies ahead'}
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setCollapsed((prev) => !prev);
            }}
            aria-label={collapsed ? 'Expand tutorial panel' : 'Collapse tutorial panel'}
            className="px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94a3b8] hover:text-[#f8fafc] border border-[#334155] cursor-pointer"
          >
            {collapsed ? 'Show' : 'Hide'}
          </button>
        </div>

        {!collapsed && (
          <div className="p-3.5 space-y-3">
            {/* 6-Step Live Checklist */}
            <ol className="space-y-1.5">
              {tutorial.steps.map((step) => {
                const isCurrent = tutorial.activeStepId === step.id;
                return (
                  <li
                    key={step.id}
                    data-testid={`tutorial-step-${step.id}`}
                    data-completed={step.completed ? 'true' : 'false'}
                    className="px-2.5 py-1.5 transition-colors"
                    style={{
                      backgroundColor: step.completed
                        ? 'rgba(16, 42, 38, 0.45)'
                        : isCurrent
                        ? 'rgba(18, 36, 52, 0.78)'
                        : 'rgba(15, 20, 30, 0.5)',
                      borderLeft: `2px solid ${
                        step.completed ? '#34d399' : isCurrent ? '#38e8f2' : '#334155'
                      }`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="font-mono-num text-[10px] font-bold shrink-0"
                          style={{ color: step.completed ? '#34d399' : isCurrent ? '#38e8f2' : '#64748b' }}
                        >
                          {step.completed ? '✓' : '○'}
                        </span>
                        <span
                          className={`text-xs font-medium truncate ${
                            step.completed ? 'text-[#94a3b8] line-through' : 'text-[#f1f5f9]'
                          }`}
                        >
                          {step.title}
                        </span>
                      </div>
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 bg-[#0b0f18] border border-[#334155] text-[#cbd5e1] shrink-0">
                        {step.target > 1 && !step.completed
                          ? `${step.current}/${step.target}`
                          : step.keyHint}
                      </span>
                    </div>
                    {isCurrent && !step.completed && (
                      <p className="mt-1 text-[11px] leading-snug text-[#cbd5e1]">
                        {step.instruction}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>

            {/* Equipped Weapon Live Move Sheet */}
            <div
              data-testid="tutorial-weapon-movesheet"
              className="pt-2.5 border-t border-[#1e293b] space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className="text-xs font-bold tracking-[0.12em] uppercase"
                  style={{ color: weaponDef.accentHex }}
                >
                  {weaponDef.name}
                </span>
                <span className="text-[10px] tracking-[0.08em] uppercase text-[#94a3b8]">
                  {skillKit.stanceLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1 text-[11px] leading-snug text-[#cbd5e1]">
                <div>
                  <span className="font-mono-num font-bold text-[#f8fafc] mr-1.5">LMB</span>
                  <span className="text-[#94a3b8]">{weaponDef.mechanics.basicName}</span>
                </div>
                <div>
                  <span className="font-mono-num font-bold text-[#f8fafc] mr-1.5">RMB</span>
                  <span className="text-[#e2e8f0]">{skillKit.rmb.name}</span>
                  <span className="text-[#94a3b8]"> — {skillKit.rmb.description}</span>
                </div>
                <div>
                  <span
                    className="font-mono-num font-bold mr-1.5"
                    style={{ color: skillKit.eSkill.accentHex }}
                  >
                    E
                  </span>
                  <span className="text-[#f8fafc] font-medium">{skillKit.eSkill.name}</span>
                  <span className="text-[#94a3b8]"> — {skillKit.eSkill.description}</span>
                </div>
                <div>
                  <span
                    className="font-mono-num font-bold mr-1.5"
                    style={{ color: skillKit.ultimate.accentHex }}
                  >
                    F
                  </span>
                  <span className="text-[#f8fafc] font-medium">{skillKit.ultimate.name}</span>
                  <span className="text-[#94a3b8]"> — {skillKit.ultimate.description}</span>
                </div>
              </div>
            </div>

            {/* Utility Actions */}
            <div className="pt-2 border-t border-[#1e293b] flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="tutorial-refill-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRefillSkills();
                }}
                className="flex-1 px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.1em] uppercase bg-[#111827] hover:bg-[#1e293b] text-[#e2e8f0] border border-[#334155] hover:border-[#38e8f2] transition-colors cursor-pointer"
              >
                [G] Refill All
              </button>
              <button
                type="button"
                data-testid="tutorial-start-run-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartRun();
                }}
                className="flex-1 px-2.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase bg-[#12222d] hover:bg-[#193242] text-[#f8fafc] border border-[#38e8f2] transition-colors cursor-pointer"
              >
                Start Run
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
