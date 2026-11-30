/**
 * SHADOWSTEP — M9.4 Special Chambers, Temporary Corruption Modifiers, & Narrative Fragments.
 *
 * Pure decoupled event rules:
 * - Five special chamber types: Sanctuary, Fracture Trial, Anomaly Cache, Corrupted Shrine, Elite Hunt
 * - Temporary run-only corruption modifiers (explicit benefit + explicit penalty; never persist past run)
 * - Concise atmospheric narrative fragments discovered across sectors
 * - Deterministic option resolution and Residue economy reward alignment
 */

import type {
  ActiveChamberEventView,
  ActiveCorruptionModifier,
  CorruptionModifierId,
  NarrativeFragment,
  SpecialChamberCategory,
} from './types';

export interface CorruptionModifierSpec {
  readonly id: CorruptionModifierId;
  readonly name: string;
  readonly benefitText: string;
  readonly penaltyText: string;
  readonly accentHex: string;
  readonly weaponDamageMultDelta: number;
  readonly maxHpRatioMult: number;
  readonly residueBonusRateDelta: number;
  readonly enemyPressureMultDelta: number;
  readonly dashChargePenalty: number;
  readonly rarityUpgradeBoost: number;
  readonly hazardDamageMultDelta: number;
}

export const CORRUPTION_MODIFIERS: Readonly<Record<CorruptionModifierId, CorruptionModifierSpec>> =
  Object.freeze({
    glass_edge: {
      id: 'glass_edge',
      name: 'Glass Cannon',
      benefitText: '+30% Attack Damage this run',
      penaltyText: '-25% Max HP this run',
      accentHex: '#f43f5e',
      weaponDamageMultDelta: 0.3,
      maxHpRatioMult: 0.75,
      residueBonusRateDelta: 0,
      enemyPressureMultDelta: 0,
      dashChargePenalty: 0,
      rarityUpgradeBoost: 0,
      hazardDamageMultDelta: 0,
    },
    blood_harvest: {
      id: 'blood_harvest',
      name: 'High Stakes',
      benefitText: '+25% Currency earned this run',
      penaltyText: 'Enemies attack 18% faster',
      accentHex: '#f59e0b',
      weaponDamageMultDelta: 0,
      maxHpRatioMult: 1.0,
      residueBonusRateDelta: 0.25,
      enemyPressureMultDelta: 0.18,
      dashChargePenalty: 0,
      rarityUpgradeBoost: 0,
      hazardDamageMultDelta: 0,
    },
    bound_step: {
      id: 'bound_step',
      name: 'Heavy Step',
      benefitText: '+35% Stun & +22% Attack Damage',
      penaltyText: '-1 Max Dash Charge (min 1)',
      accentHex: '#b784f7',
      weaponDamageMultDelta: 0.22,
      maxHpRatioMult: 1.0,
      residueBonusRateDelta: 0,
      enemyPressureMultDelta: 0,
      dashChargePenalty: 1,
      rarityUpgradeBoost: 0,
      hazardDamageMultDelta: 0,
    },
    volatile_fissures: {
      id: 'volatile_fissures',
      name: 'Lucky Risk',
      benefitText: '+35% chance for Rare & Epic Powers',
      penaltyText: 'Take +25% damage from traps & hits',
      accentHex: '#38e8f2',
      weaponDamageMultDelta: 0,
      maxHpRatioMult: 1.0,
      residueBonusRateDelta: 0,
      enemyPressureMultDelta: 0,
      dashChargePenalty: 0,
      rarityUpgradeBoost: 0.35,
      hazardDamageMultDelta: 0.25,
    },
  });

export const CORRUPTION_MODIFIER_IDS: readonly CorruptionModifierId[] = Object.freeze(
  Object.keys(CORRUPTION_MODIFIERS) as CorruptionModifierId[]
);

export interface ComputedCorruptionEffects {
  weaponDamageMult: number;
  maxHpMult: number;
  dashChargePenalty: number;
  enemyPressureMult: number;
  rarityBoost: number;
  incomingHazardMult: number;
  residueBonusRate: number;
}

export function computeCorruptionEffects(
  active: readonly ActiveCorruptionModifier[]
): ComputedCorruptionEffects {
  let weaponDamageMult = 1.0;
  let maxHpMult = 1.0;
  let dashChargePenalty = 0;
  let enemyPressureMult = 1.0;
  let rarityBoost = 0;
  let incomingHazardMult = 1.0;
  let residueBonusRate = 0;

  for (const mod of active) {
    const spec = CORRUPTION_MODIFIERS[mod.id];
    if (!spec) continue;
    weaponDamageMult += spec.weaponDamageMultDelta;
    maxHpMult *= spec.maxHpRatioMult;
    dashChargePenalty += spec.dashChargePenalty;
    enemyPressureMult += spec.enemyPressureMultDelta;
    rarityBoost += spec.rarityUpgradeBoost;
    incomingHazardMult += spec.hazardDamageMultDelta;
    residueBonusRate += spec.residueBonusRateDelta;
  }

  return {
    weaponDamageMult,
    maxHpMult: Math.max(0.45, maxHpMult),
    dashChargePenalty,
    enemyPressureMult,
    rarityBoost,
    incomingHazardMult,
    residueBonusRate,
  };
}

export const NARRATIVE_FRAGMENTS: readonly NarrativeFragment[] = Object.freeze([
  {
    id: 'frag_transit_log',
    title: 'Line 04 Emergency Dispatch',
    sectorTag: 'SECTOR L4 · TRANSIT LOG',
    text: 'The 02:14 express never cleared the junction. Every watch on the platform stopped at the same second the ceiling tore open.',
  },
  {
    id: 'frag_substation_memo',
    title: 'Substation Load Report',
    sectorTag: 'GRID 09 · SUBSTATION',
    text: 'Turbines kept drawing forty megawatts three days after the city cut the feeders. Something underneath was drinking the grid.',
  },
  {
    id: 'frag_anchor_charter',
    title: 'Anchor Containment Note',
    sectorTag: 'THE ANCHOR · SUB-LEVEL 6',
    text: 'Basalt shielding holds the fracture back for twelve meters. Beyond the blast doors, concrete remembers shapes that never existed.',
  },
  {
    id: 'frag_office_voicemail',
    title: 'Floor 19 Unsent Draft',
    sectorTag: 'TOWER C · OFFICE FLOOR',
    text: 'Do not look at the reflection in the stairwell glass. It moves half a beat before you do.',
  },
  {
    id: 'frag_dock_manifest',
    title: 'Bay 7 Manifest Stamp',
    sectorTag: 'PORT SPUR · LOADING DOCK',
    text: 'Fourteen sealed containers marked OBSIDIAN BALLAST. Thirteen arrived empty; the fourteenth is still humming.',
  },
  {
    id: 'frag_concourse_pa',
    title: 'Atrium Loop Tape',
    sectorTag: 'CONCOURSE · NORTH WING',
    text: 'The escalators still turn in the dark. Whatever gathers at the top floor does not use the stairs.',
  },
]);

export function pickNarrativeFragment(seed: number, chamberNumber: number): NarrativeFragment {
  const idx = Math.abs((seed * 31 + chamberNumber * 17) | 0) % NARRATIVE_FRAGMENTS.length;
  return NARRATIVE_FRAGMENTS[idx];
}

export function buildSpecialChamberEventView(
  category: Exclude<SpecialChamberCategory, 'combat' | 'boss' | 'elite_hunt'>,
  chamberNumber: number,
  seed: number,
  activeCorruptions: readonly ActiveCorruptionModifier[],
  hasLevelableBoons = false
): ActiveChamberEventView {
  const fragment = pickNarrativeFragment(seed, chamberNumber);
  const ownedIds = new Set(activeCorruptions.map((c) => c.id));
  const availableCorruptions = CORRUPTION_MODIFIER_IDS.filter((id) => !ownedIds.has(id));
  const pickCorr = (offset: number): CorruptionModifierSpec => {
    const pool = availableCorruptions.length > 0 ? availableCorruptions : CORRUPTION_MODIFIER_IDS;
    const id = pool[Math.abs((seed + chamberNumber * 7 + offset) | 0) % pool.length];
    return CORRUPTION_MODIFIERS[id];
  };

  if (category === 'sanctuary') {
    return {
      chamberNumber,
      category,
      title: 'Heal Room',
      subtitle: 'Safe Room · No Enemies',
      description: 'Take a breather and heal up before the next fight.',
      resolved: false,
      options: [
        {
          id: 'sanctuary_heal',
          label: 'Big Heal',
          benefit: 'Heal 45% of your Max HP',
          costOrRisk: 'No downside',
          accentHex: '#38e8f2',
        },
        {
          id: 'sanctuary_fortify',
          label: 'Boost Max HP',
          benefit: '+15 Max HP & heal 20%',
          costOrRisk: 'No downside',
          accentHex: '#7cecf4',
        },
      ],
      fragment,
    };
  }

  if (category === 'anomaly_cache') {
    const cacheOptions = [
      {
        id: 'cache_boon',
        label: 'Rare Power',
        benefit: 'Pick a Rare or better Power',
        costOrRisk: 'No currency or heal',
        accentHex: '#c084fc',
      },
      ...(hasLevelableBoons
        ? [
            {
              id: 'cache_catalyst',
              label: 'Level Up a Power',
              benefit: 'Upgrade one of your Powers by +1 Level',
              costOrRisk: 'No new Power',
              accentHex: '#f59e0b',
            },
          ]
        : []),
      {
        id: 'cache_residue',
        label: 'Take Currency',
        benefit: '+20 Currency for permanent upgrades',
        costOrRisk: 'No Power upgrade',
        accentHex: '#38e8f2',
      },
      {
        id: 'cache_medkit',
        label: 'Medkit',
        benefit: 'Heal +35 HP',
        costOrRisk: 'No Power or Currency',
        accentHex: '#34d399',
      },
    ];
    return {
      chamberNumber,
      category,
      title: 'Bonus Chest',
      subtitle: 'Free Reward · Pick One',
      description: 'Choose one reward from the supply chest.',
      resolved: false,
      options: cacheOptions,
      fragment,
    };
  }

  if (category === 'corrupted_shrine') {
    const modA = pickCorr(0);
    const modB = pickCorr(1);
    return {
      chamberNumber,
      category,
      title: 'Risk & Reward',
      subtitle: 'Optional Trade · This Run Only',
      description: 'Take a big power boost with a tradeoff, or skip safely.',
      resolved: false,
      options: [
        {
          id: `shrine_accept:${modA.id}`,
          label: modA.name,
          benefit: modA.benefitText,
          costOrRisk: modA.penaltyText,
          accentHex: modA.accentHex,
        },
        {
          id: `shrine_accept:${modB.id}`,
          label: modB.name,
          benefit: modB.benefitText,
          costOrRisk: modB.penaltyText,
          accentHex: modB.accentHex,
        },
        {
          id: 'shrine_decline',
          label: 'Skip',
          benefit: 'Leave safely with no downside',
          costOrRisk: 'No bonus',
          accentHex: '#94a3b8',
        },
      ],
      fragment,
    };
  }

  // fracture_trial
  return {
    chamberNumber,
    category: 'fracture_trial',
    title: 'Hard Fight',
    subtitle: 'Optional Challenge',
    description: 'Fight a tough wave of enemies for bonus Currency and a Rare Power.',
    resolved: false,
    options: [
      {
        id: 'trial_accept',
        label: 'Start Hard Fight',
        benefit: '+25 Currency & a Rare/Epic Power if you win',
        costOrRisk: 'Tougher enemies',
        accentHex: '#f43f5e',
      },
      {
        id: 'trial_skip',
        label: 'Skip',
        benefit: 'Move on safely',
        costOrRisk: 'No bonus reward',
        accentHex: '#94a3b8',
      },
    ],
    fragment,
  };
}
