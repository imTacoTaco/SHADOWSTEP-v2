import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  getNextQuickTipIndex,
  getQuickTipsForContext,
  type QuickTipContext,
} from '../game/quickTips';
import type { WeaponId } from '../game/types';

export interface QuickTipsOverlayProps {
  variant: 'hud' | 'loading';
  context: QuickTipContext;
  weaponId: WeaponId;
  /** Changing this key (e.g. entering a new room) advances to a fresh tip. */
  rotationKey?: string;
  /** Optional suppression when another bottom-center prompt is active. */
  hidden?: boolean;
}

const DISMISS_STORAGE_KEY = 'shadowstep.quickTipsDismissed';
const AUTO_ROTATE_MS = 16000;

function readDismissedPreference(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveDismissedPreference(dismissed: boolean): void {
  try {
    if (dismissed) {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(DISMISS_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability in restricted frames
  }
}

export const QuickTipsOverlay: React.FC<QuickTipsOverlayProps> = ({
  variant,
  context,
  weaponId,
  rotationKey,
  hidden = false,
}) => {
  const tips = useMemo(
    () => getQuickTipsForContext(context, weaponId),
    [context, weaponId]
  );

  const [tipIndex, setTipIndex] = useState(0);
  const [dismissed, setDismissed] = useState<boolean>(() =>
    variant === 'hud' ? readDismissedPreference() : false
  );
  const prevRotationKeyRef = useRef<string | undefined>(rotationKey);

  // Reset to the weapon-relevant tip when context or weapon changes
  useEffect(() => {
    setTipIndex(0);
    prevRotationKeyRef.current = rotationKey;
  }, [context, weaponId]);

  // Advance tip gently when entering a new room (skip initial mount)
  useEffect(() => {
    if (rotationKey === prevRotationKeyRef.current) return;
    prevRotationKeyRef.current = rotationKey;
    if (!rotationKey || tips.length <= 1) return;
    setTipIndex((prev) => getNextQuickTipIndex(prev, tips.length, 1));
  }, [rotationKey, tips.length]);

  // Auto-cycle slowly during HUD display
  useEffect(() => {
    if (variant !== 'hud' || dismissed || hidden || tips.length <= 1) return;
    const timer = window.setInterval(() => {
      setTipIndex((prev) => getNextQuickTipIndex(prev, tips.length, 1));
    }, AUTO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [variant, dismissed, hidden, tips.length]);

  if (hidden || tips.length === 0) return null;

  const activeTip = tips[tipIndex % tips.length];

  if (variant === 'loading') {
    return (
      <div
        data-testid="quick-tips-loading"
        className="mt-6 max-w-md px-5 py-2.5 text-center pointer-events-none"
        style={{
          borderTop: '1px solid rgba(56, 232, 242, 0.28)',
          borderBottom: '1px solid rgba(56, 232, 242, 0.16)',
          background:
            'linear-gradient(90deg, transparent 0%, rgba(12, 16, 26, 0.72) 18%, rgba(12, 16, 26, 0.72) 82%, transparent 100%)',
        }}
      >
        <div className="flex items-center justify-center gap-2 text-xs text-[#cbd5e1] hud-text-shadow">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#38e8f2] shrink-0">
            Tip
          </span>
          <span aria-hidden="true" className="text-[#475569]">
            ·
          </span>
          <span>{activeTip.text}</span>
        </div>
      </div>
    );
  }

  // Minimal collapsed toggle if the player dismissed HUD tips
  if (dismissed) {
    return (
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 hidden md:flex pointer-events-auto">
        <button
          type="button"
          data-testid="quick-tips-restore-btn"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setDismissed(false);
            saveDismissedPreference(false);
          }}
          className="px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#64748b] hover:text-[#cbd5e1] bg-[#0c101a]/65 border border-[#232c3f]/75 transition-colors cursor-pointer"
        >
          Tips
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="quick-tips-hud"
      data-tip-id={activeTip.id}
      className="fixed bottom-6 left-1/2 -translate-x-1/2 hidden md:flex items-center gap-2.5 max-w-lg px-3.5 py-1.5 pointer-events-auto"
      style={{
        backgroundColor: 'rgba(11, 14, 22, 0.78)',
        border: '1px solid rgba(56, 232, 242, 0.22)',
      }}
    >
      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#38e8f2] shrink-0">
        Tip
      </span>

      <span className="text-xs text-[#cbd5e1] leading-snug truncate" title={activeTip.text}>
        {activeTip.text}
      </span>

      {tips.length > 1 && (
        <button
          type="button"
          data-testid="quick-tips-next-btn"
          tabIndex={-1}
          aria-label="Next tip"
          title="Next tip"
          onClick={(e) => {
            e.currentTarget.blur();
            setTipIndex((prev) => getNextQuickTipIndex(prev, tips.length, 1));
          }}
          className="ml-0.5 p-0.5 text-[#64748b] hover:text-[#38e8f2] transition-colors cursor-pointer shrink-0"
        >
          <svg
            viewBox="0 0 16 16"
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M6 3.5L10.5 8 6 12.5" />
          </svg>
        </button>
      )}

      <button
        type="button"
        data-testid="quick-tips-dismiss-btn"
        tabIndex={-1}
        aria-label="Hide tips"
        title="Hide tips"
        onClick={(e) => {
          e.currentTarget.blur();
          setDismissed(true);
          saveDismissedPreference(true);
        }}
        className="p-0.5 text-[#64748b] hover:text-[#e2e8f0] transition-colors cursor-pointer shrink-0"
      >
        <svg
          viewBox="0 0 16 16"
          className="w-3.5 h-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
        </svg>
      </button>
    </div>
  );
};
