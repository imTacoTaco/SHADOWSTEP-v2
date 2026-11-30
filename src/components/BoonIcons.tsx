import React from 'react';
import { getBoonRaritySpec } from '../game/boonCatalog';
import type {
  ActiveTemporaryBuff,
  ArtifactId,
  BoonFamily,
  BoonRarity,
} from '../game/types';

export const FamilyIcon: React.FC<{
  family: BoonFamily;
  color: string;
  className?: string;
}> = ({ family, color, className = 'w-6 h-6' }) => {
  switch (family) {
    case 'fracture':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <polygon points="14,2 25,14 14,26 3,14" stroke={color} strokeWidth="1.6" />
          <path d="M8 20L20 8M14.5 7l6.5 1-1 6.5" stroke="#f8fafc" strokeWidth="1.6" />
        </svg>
      );
    case 'momentum':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <polygon points="14,3 24,9 24,19 14,25 4,19 4,9" stroke={color} strokeWidth="1.6" />
          <path d="M15.5 6L9 15h6l-2.5 7L20 12h-6l1.5-6z" fill={color} />
        </svg>
      );
    case 'entropy':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke={color} strokeWidth="1.6" strokeDasharray="4 2.5" />
          <path
            d="M14 7c3.2 3 4.2 6 4.2 9a4.2 4.2 0 1 1-8.4 0c0-3 1-6 4.2-9z"
            fill={color}
            fillOpacity="0.85"
          />
        </svg>
      );
    case 'bastion':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M14 3l9 3.5V14c0 5.5-3.8 9.2-9 11-5.2-1.8-9-5.5-9-11V6.5L14 3z"
            stroke={color}
            strokeWidth="1.6"
          />
          <path d="M14 9v10M9 14h10" stroke="#f8fafc" strokeWidth="1.6" />
        </svg>
      );
    case 'resonance':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="9.5" stroke={color} strokeWidth="1.5" />
          <polygon points="14,5.5 21.5,14 14,22.5 6.5,14" stroke="#f8fafc" strokeWidth="1.5" />
          <circle cx="14" cy="14" r="2.6" fill={color} />
        </svg>
      );
    case 'void':
    default:
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <polygon points="14,2 24,14 14,26 4,14" stroke={color} strokeWidth="1.6" />
          <circle cx="14" cy="14" r="4.5" stroke="#f8fafc" strokeWidth="1.5" />
          <line x1="14" y1="2" x2="14" y2="9.5" stroke={color} strokeWidth="1.5" />
          <line x1="14" y1="18.5" x2="14" y2="26" stroke={color} strokeWidth="1.5" />
        </svg>
      );
  }
};

/**
 * Distinct geometric rarity emblem so rarity is NEVER communicated by color alone.
 * Common: single hollow diamond
 * Rare: twin layered diamond
 * Epic: 4-point faceted star prism
 * Legendary: radiant crowned octagon crest
 */
export const RarityEmblem: React.FC<{
  rarity: BoonRarity;
  className?: string;
}> = ({ rarity, className = 'w-3.5 h-3.5' }) => {
  const spec = getBoonRaritySpec(rarity);

  switch (spec.id) {
    case 'legendary':
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <polygon
            points="8,1 11,4 15,4 13,8 15,12 11,12 8,15 5,12 1,12 3,8 1,4 5,4"
            fill={`${spec.colorHex}33`}
            stroke={spec.colorHex}
            strokeWidth="1.35"
          />
          <polygon points="8,4.2 10.6,8 8,11.8 5.4,8" fill="#fef3c7" />
        </svg>
      );
    case 'epic':
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <polygon
            points="8,1 10.4,5.6 15,8 10.4,10.4 8,15 5.6,10.4 1,8 5.6,5.6"
            fill={`${spec.colorHex}30`}
            stroke={spec.colorHex}
            strokeWidth="1.35"
          />
          <circle cx="8" cy="8" r="2" fill="#f3e8ff" />
        </svg>
      );
    case 'rare':
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <polygon
            points="8,1.5 14.5,8 8,14.5 1.5,8"
            fill={`${spec.colorHex}26`}
            stroke={spec.colorHex}
            strokeWidth="1.35"
          />
          <polygon points="8,4.8 11.2,8 8,11.2 4.8,8" fill={spec.colorHex} />
        </svg>
      );
    case 'common':
    default:
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <polygon
            points="8,2.2 13.8,8 8,13.8 2.2,8"
            stroke={spec.colorHex}
            strokeWidth="1.4"
          />
          <circle cx="8" cy="8" r="1.4" fill={spec.colorHex} />
        </svg>
      );
  }
};

export const RarityLabel: React.FC<{
  rarity: BoonRarity;
  compact?: boolean;
}> = ({ rarity, compact = false }) => {
  const spec = getBoonRaritySpec(rarity);
  return (
    <span
      className="inline-flex items-center gap-1.5 font-mono-num uppercase tracking-[0.14em] font-semibold"
      style={{ color: spec.colorHex }}
    >
      <RarityEmblem rarity={rarity} className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      <span className={compact ? 'text-[10px]' : 'text-[11px]'}>{spec.label}</span>
    </span>
  );
};

export const CatalystIcon: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-5 h-5',
  color = '#38bdf8',
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <polygon points="12,2 21,8 18,20 6,20 3,8" stroke={color} strokeWidth="1.6" />
    <path d="M12 6v10M8.5 9.5L12 6l3.5 3.5" stroke="#f8fafc" strokeWidth="1.7" />
    <line x1="8" y1="18" x2="16" y2="18" stroke={color} strokeWidth="1.4" />
  </svg>
);

export const SynergyIcon: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-4 h-4',
  color = '#f59e0b',
}) => (
  <svg viewBox="0 0 20 20" className={className} fill="none" aria-hidden="true">
    <circle cx="7" cy="10" r="4.5" stroke={color} strokeWidth="1.5" />
    <circle cx="13" cy="10" r="4.5" stroke="#fde68a" strokeWidth="1.5" />
  </svg>
);

export const ArtifactIcon: React.FC<{
  artifactId: ArtifactId;
  color: string;
  className?: string;
}> = ({ artifactId, color, className = 'w-6 h-6' }) => {
  switch (artifactId) {
    case 'artifact_fracture_prism':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,2 21,12 12,22 3,12" stroke={color} strokeWidth="1.6" />
          <path d="M12 2v20M3 12h18" stroke="#f8fafc" strokeWidth="1.2" opacity="0.7" />
        </svg>
      );
    case 'artifact_bastion_seal':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M12 2.5l8 3.5v6.5c0 4.6-3.2 7.8-8 9.2-4.8-1.4-8-4.6-8-9.2V6l8-3.5z"
            stroke={color}
            strokeWidth="1.6"
          />
          <circle cx="12" cy="12" r="3" stroke="#f8fafc" strokeWidth="1.4" />
        </svg>
      );
    case 'artifact_gilded_shard':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <polygon points="12,2 16,9 22,12 16,15 12,22 8,15 2,12 8,9" stroke={color} strokeWidth="1.6" />
          <polygon points="12,7.5 14.5,12 12,16.5 9.5,12" fill={color} />
        </svg>
      );
    case 'artifact_momentum_coil':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth="1.5" strokeDasharray="5 2.5" />
          <path d="M8 12h8M13 8.5L16.5 12 13 15.5" stroke="#f8fafc" strokeWidth="1.6" />
        </svg>
      );
    case 'artifact_entropy_vial':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M9 3h6M10 3v5l-4.5 8.5A3 3 0 0 0 8.2 21h7.6a3 3 0 0 0 2.7-4.5L14 8V3" stroke={color} strokeWidth="1.6" />
          <line x1="7.5" y1="15.5" x2="16.5" y2="15.5" stroke="#f8fafc" strokeWidth="1.4" />
        </svg>
      );
    case 'artifact_resonance_core':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.5" />
          <circle cx="12" cy="12" r="4.5" stroke="#f8fafc" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="1.8" fill={color} />
        </svg>
      );
  }
};

export type BuffIconKind = 'shield' | 'damage' | 'weapon' | 'utility';

export const BuffIcon: React.FC<{
  kind?: BuffIconKind;
  color: string;
  className?: string;
}> = ({ kind = 'damage', color, className = 'w-3.5 h-3.5' }) => {
  switch (kind) {
    case 'shield':
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <path
            d="M8 1.5l5.5 2.2v4.5c0 3.2-2.2 5.4-5.5 6.4-3.3-1-5.5-3.2-5.5-6.4V3.7L8 1.5z"
            stroke={color}
            strokeWidth="1.4"
            fill={`${color}26`}
          />
        </svg>
      );
    case 'damage':
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <path d="M9 1.5L4 9h4l-1 5.5L12.5 7H8.5L9 1.5z" fill={color} />
        </svg>
      );
    case 'weapon':
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <polygon points="8,1.5 14.5,8 8,14.5 1.5,8" stroke={color} strokeWidth="1.4" />
          <circle cx="8" cy="8" r="2" fill={color} />
        </svg>
      );
    case 'utility':
    default:
      return (
        <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6" stroke={color} strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="8" cy="8" r="2" fill={color} />
        </svg>
      );
  }
};

export const BoonFamilyIcon = FamilyIcon;
export const ArtifactGlyph = ArtifactIcon;
export const BuffGlyph = BuffIcon;

/** Plain-English category names so players immediately understand what each power type does. */
export const SIMPLE_FAMILY_LABEL: Record<BoonFamily, string> = {
  fracture: 'Crit',
  momentum: 'Speed',
  entropy: 'Burn',
  bastion: 'Defense',
  void: 'Area',
  resonance: 'Weapon',
};

