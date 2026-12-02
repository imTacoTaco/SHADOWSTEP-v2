import type { WeaponId } from './types';

export type QuickTipContext = 'combat' | 'hub' | 'loading';

export interface QuickTip {
  readonly id: string;
  readonly text: string;
  readonly contexts: readonly QuickTipContext[];
  readonly weaponId?: WeaponId;
}

export const QUICK_TIPS: readonly QuickTip[] = Object.freeze([
  // Weapon-specific combat & loading tips
  {
    id: 'weapon-daggers-blink',
    text: 'Throw (RMB) to Mark, then press E to Blink behind + 3-hit combo.',
    contexts: ['combat', 'loading'],
    weaponId: 'spectral_daggers',
  },
  {
    id: 'weapon-phase-blade-iaido',
    text: 'RMB fires piercing waves; E dashes through foes for 3 delayed Judgement Cuts.',
    contexts: ['combat', 'loading'],
    weaponId: 'phase_blade',
  },
  {
    id: 'weapon-void-bow-volley',
    text: 'RMB fires a 5-arrow fan; press E to call down Starfall orbital arrow rain.',
    contexts: ['combat', 'loading'],
    weaponId: 'void_bow',
  },
  {
    id: 'weapon-resonance-staff-pulse',
    text: 'LMB casts Bolts & Void Comets; F summons orbiting Arcane Familiar turrets.',
    contexts: ['combat', 'loading'],
    weaponId: 'resonance_staff',
  },
  {
    id: 'weapon-gravebreaker-charge',
    text: 'Hold RMB for a stun shockwave; press E to vault in with Titan Meteor Leap.',
    contexts: ['combat', 'loading'],
    weaponId: 'gravebreaker',
  },
  {
    id: 'weapon-reapers-heat',
    text: 'RMB fires a piercing beam; press E to vent 100% Heat in a 360° Bullet Storm.',
    contexts: ['combat', 'loading'],
    weaponId: 'void_reapers',
  },
  {
    id: 'weapon-scythe-horizon',
    text: 'RMB drops a pull field; press E to yank foes with chains and harvest HP.',
    contexts: ['combat', 'loading'],
    weaponId: 'rift_scythe',
  },

  // Core combat tips
  {
    id: 'combat-hades-cast',
    text: 'Every weapon has a unique E skill and F ultimate — test them in combat.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-hades-call',
    text: 'Press F for your weapon Ultimate — wait for 4 bars for Greater Overdrive.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-dash-invuln',
    text: 'Press Space to dash through enemy attacks — you dodge all damage mid-dash.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-dash-attack',
    text: 'Press LMB mid-dash or right after dashing to trigger a fast Dash-Strike.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-backstab',
    text: 'Dash behind enemies and attack their back for +50% Backstab damage.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-wall-slam',
    text: 'Knock enemies into walls or pillars to trigger bonus Wall Slam damage.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-tab-build',
    text: 'Press Tab anytime during a run to check your Powers and Combos.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-door-icons',
    text: 'Check the label above each exit door to pick your next reward.',
    contexts: ['combat', 'loading'],
  },
  {
    id: 'combat-combos',
    text: 'Combine matching Powers in one run to unlock rare Combo upgrades.',
    contexts: ['combat', 'loading'],
  },

  // Safehouse hub tips
  {
    id: 'hub-upgrades',
    text: 'Spend currency at the Upgrades terminal for permanent stats.',
    contexts: ['hub', 'loading'],
  },
  {
    id: 'hub-weapons',
    text: 'Swap weapons, styles, and charms at the Weapons rack before a run.',
    contexts: ['hub', 'loading'],
  },
  {
    id: 'hub-portal',
    text: 'Walk up to the Start Run gate and press E to begin.',
    contexts: ['hub'],
  },
]);

/**
 * Returns the ordered, deduplicated tips relevant to the current context and equipped weapon.
 * Weapon-specific tips are prioritized first when applicable.
 */
export function getQuickTipsForContext(
  context: QuickTipContext,
  weaponId: WeaponId
): readonly QuickTip[] {
  const matched = QUICK_TIPS.filter((tip) => {
    if (!tip.contexts.includes(context)) return false;
    if (tip.weaponId && tip.weaponId !== weaponId) return false;
    return true;
  });

  // Prioritize weapon-specific tip first so new players immediately learn their equipped weapon
  const weaponSpecific = matched.filter((tip) => tip.weaponId === weaponId);
  const general = matched.filter((tip) => !tip.weaponId);
  return [...weaponSpecific, ...general];
}

/**
 * Computes the next wrapped index cleanly for cycling tips forward or backward.
 */
export function getNextQuickTipIndex(
  currentIndex: number,
  total: number,
  delta = 1
): number {
  if (total <= 0) return 0;
  const normalized = ((currentIndex + delta) % total + total) % total;
  return normalized;
}
