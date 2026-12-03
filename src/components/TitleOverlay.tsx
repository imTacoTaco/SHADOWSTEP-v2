import React, { useState } from 'react';
import type { ArenaModeId, WeaponId } from '../game/types';
import { getWeaponDefinition } from '../game/weapons';

interface TitleOverlayProps {
  spendableResidue: number;
  selectedWeaponId: WeaponId;
  selectedAspectName?: string;
  selectedArtifactName?: string | null;
  onEnterAnchorHub: () => void;
  onEnterTutorial: () => void;
  onStartDirectRun: () => void;
  onOpenAnchor: () => void;
  onOpenArmory: () => void;
  onOpenCodex?: () => void;
  onOpenStory?: () => void;
  watchedStoryCount?: number;
  totalStoryCount?: number;
  onOpenLore?: () => void;
  unreadLoreCount?: number;
  onStartChallenge: (challengeId: ArenaModeId) => void;
  onStartChapel: () => void;
  onOpenControls: () => void;
}

const PRACTICE_MAPS: Array<{
  id: ArenaModeId;
  label: string;
  accent: string;
}> = [
  { id: 'urban_garage', label: 'Garage', accent: '#38e8f2' },
  { id: 'urban_subway', label: 'Subway', accent: '#f43f5e' },
  { id: 'urban_rooftop', label: 'Boss Arena', accent: '#c084fc' },
];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  spendableResidue,
  selectedWeaponId,
  onEnterAnchorHub,
  onEnterTutorial,
  onStartDirectRun,
  onOpenAnchor,
  onOpenArmory,
  onOpenCodex,
  onOpenStory,
  watchedStoryCount = 0,
  totalStoryCount = 5,
  onOpenLore,
  unreadLoreCount = 0,
  onStartChallenge,
  onStartChapel,
  onOpenControls,
}) => {
  const [showModes, setShowModes] = useState(false);
  const equippedWeapon = getWeaponDefinition(selectedWeaponId);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
      style={{
        background:
          'linear-gradient(96deg, rgba(10, 12, 19, 0.88) 0%, rgba(14, 17, 26, 0.52) 38%, rgba(14, 17, 26, 0.08) 64%, transparent 100%)',
      }}
    >
      {/* Top breathing margin */}
      <div className="pt-8" />

      {/* Left negative-space minimalist title lockup */}
      <div className="px-10 md:px-16 max-w-xl pointer-events-auto">
        <svg
          viewBox="0 0 180 42"
          className="w-36 h-9 mb-4 overflow-visible"
          aria-hidden="true"
        >
          <path d="M 74 36 L 106 6 L 110 9 L 80 38 Z" fill="#f1f5f9" />
          <path d="M 114 36 L 82 6 L 78 9 L 108 38 Z" fill="#38e8f2" />
          <polygon
            points="94,14 100,21 94,28 88,21"
            fill="#0d111a"
            stroke="#f43f5e"
            strokeWidth="1.5"
          />
          <line x1="0" y1="21" x2="64" y2="21" stroke="#38e8f2" strokeOpacity="0.55" strokeWidth="1.2" />
          <line x1="124" y1="21" x2="180" y2="21" stroke="#f43f5e" strokeOpacity="0.55" strokeWidth="1.2" />
        </svg>

        <h1
          className="font-display text-5xl md:text-6xl font-bold tracking-[0.14em] text-[#f8fafc] hud-text-shadow leading-none"
          style={{ textWrap: 'balance' }}
        >
          SHADOWSTEP
        </h1>

        <div
          data-testid="title-equipped-weapon"
          data-weapon={equippedWeapon.id}
          className="mt-3 flex items-center gap-3 text-xs tracking-[0.12em] uppercase text-[#94a3b8] hud-text-shadow"
        >
          <span className="text-[#38e8f2] font-medium">{equippedWeapon.name}</span>
          {spendableResidue > 0 && (
            <span
              data-testid="title-anchor-residue"
              className="inline-flex items-center gap-1.5 pl-3 border-l border-[#334155] font-mono-num text-[#e2e8f0]"
            >
              <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0" aria-hidden="true">
                <polygon points="6,1 11,6 6,11 1,6" fill="#102936" stroke="#38e8f2" strokeWidth="1.3" />
              </svg>
              {spendableResidue}
            </span>
          )}
        </div>

        {/* Clean Primary CTA + Minimal Secondary Links */}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            data-testid="quick-start-run-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartDirectRun();
            }}
            className="px-9 py-3.5 bg-[#12222d] hover:bg-[#193242] active:bg-[#0e1922] text-[#f8fafc] border border-[#38e8f2] text-sm font-semibold tracking-[0.18em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#38e8f2]"
            style={{
              boxShadow: '0 12px 28px rgba(0, 0, 0, 0.58)',
            }}
          >
            Play
          </button>

          <button
            type="button"
            data-testid="enter-anchor-hub-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onEnterAnchorHub();
            }}
            className="px-5 py-3.5 bg-[#121622]/90 hover:bg-[#1b2233] text-[#e2e8f0] hover:text-[#f8fafc] border border-[#2d3748] hover:border-[#38e8f2]/75 text-sm font-medium tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#38e8f2]"
          >
            Safehouse
          </button>

          <button
            type="button"
            data-testid="enter-tutorial-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onEnterTutorial();
            }}
            className="px-5 py-3.5 bg-[#121622]/90 hover:bg-[#1b2233] text-[#c084fc] hover:text-[#f8fafc] border border-[#4c1d95]/80 hover:border-[#c084fc] text-sm font-medium tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#c084fc]"
          >
            Tutorial
          </button>
        </div>

        {/* Quiet Text Menu Row */}
        <nav
          aria-label="Main menu"
          className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium tracking-[0.15em] uppercase text-[#cbd5e1] hud-text-shadow"
        >
          <button
            type="button"
            data-testid="open-armory-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            className="py-1.5 hover:text-[#38e8f2] transition-colors cursor-pointer whitespace-nowrap"
          >
            Weapons
          </button>

          <button
            type="button"
            data-testid="open-anchor-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAnchor();
            }}
            className="py-1.5 hover:text-[#38e8f2] transition-colors cursor-pointer whitespace-nowrap"
          >
            Upgrades
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenControls();
            }}
            className="py-1.5 hover:text-[#38e8f2] transition-colors cursor-pointer whitespace-nowrap"
          >
            Controls
          </button>

          {onOpenCodex && (
            <button
              type="button"
              data-testid="open-codex-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCodex();
              }}
              className="py-1.5 hover:text-[#38e8f2] transition-colors cursor-pointer whitespace-nowrap"
            >
              Guide
            </button>
          )}

          {onOpenStory && (
            <button
              type="button"
              data-testid="open-story-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenStory();
              }}
              className="py-1.5 text-[#38e8f2] hover:text-[#f8fafc] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span>Story</span>
              <span
                aria-label={`${watchedStoryCount} of ${totalStoryCount} story chapters watched`}
                className="font-mono-num text-[10px] px-1.5 py-0.2 bg-[#0d1f29] border border-[#38e8f2]/55 text-[#7dd3fc]"
              >
                {watchedStoryCount}/{totalStoryCount}
              </span>
            </button>
          )}

          {onOpenLore && (
            <button
              type="button"
              data-testid="open-lore-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLore();
              }}
              className="py-1.5 hover:text-[#f59e0b] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <span>Lore</span>
              {unreadLoreCount > 0 && (
                <span
                  aria-label={`${unreadLoreCount} unread lore entries`}
                  className="font-mono-num text-[10px] px-1 py-0.2 bg-[#241b0e] border border-[#f59e0b]/60 text-[#fbbf24]"
                >
                  {unreadLoreCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            aria-expanded={showModes}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowModes((prev) => !prev);
            }}
            className="py-1.5 text-[#94a3b8] hover:text-[#f8fafc] transition-colors cursor-pointer whitespace-nowrap"
          >
            {showModes ? 'Hide Maps' : 'Practice Maps'}
          </button>
        </nav>

        {/* Optional Collapsed Practice Maps */}
        {showModes && (
          <div className="mt-4 pt-3.5 border-t border-[#2d3748]/70 flex flex-wrap items-center gap-2">
            {PRACTICE_MAPS.map((map) => (
              <button
                key={map.id}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartChallenge(map.id);
                }}
                className="px-3.5 py-2 bg-[#121622]/92 hover:bg-[#1a2232] border border-[#2d3748] hover:border-[#38e8f2]/70 text-xs font-medium tracking-[0.12em] uppercase text-[#e2e8f0] transition-colors cursor-pointer whitespace-nowrap"
              >
                {map.label}
              </button>
            ))}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onStartChapel();
              }}
              className="px-3.5 py-2 bg-[#121622]/92 hover:bg-[#1a2232] border border-[#2d3748] hover:border-[#94a3b8] text-xs font-medium tracking-[0.12em] uppercase text-[#94a3b8] hover:text-[#f8fafc] transition-colors cursor-pointer whitespace-nowrap"
            >
              Chapel
            </button>
          </div>
        )}
      </div>

      {/* Single minimal control hint */}
      <div className="px-10 md:px-16 pb-7 text-xs text-[#94a3b8] tracking-wide hud-text-shadow">
        WASD Move · Mouse Look · LMB Attack · RMB Special · Space Dash · Esc Pause
      </div>
    </div>
  );
};
