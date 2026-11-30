/**
 * Pure Sentinel & Sanctum Exemplar Combat AI, centralized difficulty tuning,
 * expanded multi-step moveset, modest movement prediction, obstacle-aware chapel
 * navigation, multi-enemy flanking, anti-stuck recovery, and anti-stagger-lock logic.
 * Decoupled from Three.js so every combat rule is deterministically unit-tested.
 */

import { groundHeightAt, hasLineOfSight, isBlockedByCollider } from './physics';
import { URBAN_GARAGE_SPAWN } from './urbanGaragePhysics';
import { URBAN_SUBWAY_SPAWN } from './urbanSubwayPhysics';
import { URBAN_ROOFTOP_SPAWN } from './urbanRooftopPhysics';
import { NEW_URBAN_CHAMBERS_PHYSICS, isNewUrbanChamberId } from './urbanChambersPhysics';
import { CHAMBER_CATALOG } from './chamberCatalog';
import type {
  ArenaModeId,
  EnemyArchetype,
  EnemyAttackKind,
  EnemyVariant,
  MixedChallengeId,
  SentinelVariant,
  TestArenaId,
  Vec3,
} from './types';

/**
 * Centralized enemy combat tuning configuration exposed for fast playtest iteration.
 * Keeps difficulty driven by tempo, mobility, attack variety, and intelligence—not HP sponges.
 */
export const ENEMY_COMBAT_TUNING = {
  /** Fast post-detection reaction delay (seconds) */
  alertDuration: {
    sentinel: 0.28,
    exemplar: 0.24,
    ash_stalker: 0.2,
    void_acolyte: 0.32,
    hollow: 0.19,
    warden: 0.26,
    fractured: 0.28,
    fractured_boss: 0.22,
    whisper: 0.3,
    revenant: 0.18,
    bulwark: 0.3,
    conduit: 0.32,
    architect: 0.24,
    devourer: 0.2,
  },
  /** Minimum global recovery/cooldown floor between consecutive attack sequences */
  globalCooldownFloor: {
    sentinel: 0.42,
    exemplar: 0.28,
    ash_stalker: 0.32,
    void_acolyte: 0.85,
    hollow: 0.3,
    warden: 0.4,
    fractured: 0.78,
    fractured_boss: 0.28,
    whisper: 0.9,
    revenant: 0.32,
    bulwark: 0.56,
    conduit: 1.1,
    architect: 0.36,
    devourer: 0.28,
  },
  /** Distance beyond which enemies break into Sprint Pursuit */
  sprintPursueThreshold: {
    sentinel: 6.4,
    exemplar: 5.6,
    ash_stalker: 5.0,
    void_acolyte: 17.5,
    hollow: 4.8,
    warden: 6.0,
    fractured: 16.5,
    fractured_boss: 5.4,
    whisper: 18.0,
    revenant: 4.6,
    bulwark: 6.8,
    conduit: 16.0,
    architect: 15.0,
    devourer: 4.8,
  },
  /** Modest velocity lead prediction during early telegraph tracking & pursuit (locks past trackingLockRatio) */
  prediction: {
    sentinelLeadSeconds: 0.24,
    sentinelMaxLeadDist: 1.65,
    exemplarLeadSeconds: 0.3,
    exemplarMaxLeadDist: 2.15,
    stalkerLeadSeconds: 0.28,
    stalkerMaxLeadDist: 1.95,
    acolyteLeadSeconds: 0.18,
    acolyteMaxLeadDist: 1.25,
  },
  /** Anti-backstab / repeated behind-attack pressure */
  behindPressure: {
    gainPerBackHit: 0.62,
    gainPerSecondBehind: 0.55,
    decayPerSecondFront: 0.45,
    triggerThreshold: 1.0,
    repositionDuration: 0.34,
    repositionCooldown: 2.4,
  },
  /** Anti-kiting / player retreat detection */
  retreatPressure: {
    awaySpeedThreshold: 3.2,
    gainPerSecond: 0.9,
    decayPerSecond: 0.55,
    triggerThreshold: 0.72,
  },
  /** Multi-enemy flanking & handoff fairness */
  multiEnemy: {
    /** Brief fairness buffer after a melee enemy's strike finishes before another melee enemy can telegraph */
    handoffGraceSeconds: 0.22,
    /** Opposing flank target distance around player for a waiting melee Sentinel */
    flankDistance: 4.15,
    /** Distance beyond which a waiting Sentinel sprints aggressively to close into flank range */
    flankSprintDistance: 6.6,
    /** Minimum angular separation from active attacker's ray (radians, ~110 deg) */
    flankAngleOffsetRad: 1.92,
  },
  /** Exemplar Sanctum Judgment special attack cooldown (seconds) */
  exemplarSpecialCooldown: 7.5,
  /** Ash Stalker (fast melee flanker) specific behavior tuning */
  stalker: {
    /** Probability of performing an imperfect reactive evade when player commits a strike at close range */
    reactiveEvadeChance: 0.34,
    /** Cooldown between reactive evasive rolls so it can always be cornered/punished */
    reactiveEvadeCooldown: 3.4,
    /** Duration of evasive shadow roll / backstep */
    evadeDuration: 0.28,
    /** Chance to weave back out briefly after finishing quick slash or dagger combo */
    postAttackRetreatChance: 0.52,
    /** Extra recovery time if the high-commitment forward pounce whiffs (rewards sidestep punish!) */
    pounceMissRecovery: 0.98,
    /** Multiplier boosting pounce/combo selection when player is in attack/cast recovery */
    recoveryExploitWeightBoost: 2.35,
    /** Preferred lateral flanking radius when circling the player */
    flankOrbitDist: 4.35,
    /** Max seconds allowed to orbit before forcing a direct cut-in (never permanently passive!) */
    maxOrbitSeconds: 2.1,
  },
  /** Void Acolyte (ranged spellcaster & area denial) specific behavior tuning */
  acolyte: {
    idealMinDist: 7.4,
    idealMaxDist: 13.6,
    panicCloseDist: 3.65,
    /** Straight-line dodgeable Void Bolt projectile speed (m/s, zero homing!) */
    voidBoltSpeed: 15.6,
    voidBoltRadius: 0.42,
    voidBoltMaxAge: 2.3,
    /** Visible countdown before Abyssal Sigil ground hazard detonates (seconds) */
    sigilDelay: 1.15,
    sigilRadius: 2.65,
    sigilDamage: 20,
    sigilVerticalTolerance: 1.5,
    sigilCooldown: 6.4,
    /** Emergency close-range defensive knockback pulse cooldown (seconds) */
    pulseCooldown: 6.8,
    pulseKnockback: 11.5,
    /** Max continuous retreat time before standing ground to cast (never endlessly flees!) */
    maxConsecutiveRetreatSeconds: 2.1,
    /** Minimum buffer distance between melee threat and Acolyte sigil timing for fairness */
    meleeOverlapSafeDist: 4.4,
  },
} as const;

export type AttackStepAnimStyle =
  | 'quick'
  | 'combo1'
  | 'combo2'
  | 'combo3'
  | 'gap_closer'
  | 'cleave'
  | 'slam'
  | 'judgment'
  | 'stalker_slash'
  | 'stalker_combo1'
  | 'stalker_combo2'
  | 'stalker_pounce'
  | 'void_bolt'
  | 'abyssal_sigil'
  | 'void_pulse';

export interface AttackStepSpec {
  animStyle: AttackStepAnimStyle;
  /** Anticipation / telegraph window before this step strikes */
  telegraphDuration: number;
  /** Normalized telegraph progress [0..1] after which facing locks so skilled dodges always evade */
  trackingLockRatio: number;
  /** Active strike duration */
  attackDuration: number;
  /** Timestamp inside attackDuration when hit geometry evaluates */
  hitTime: number;
  /** Forward lunge speed during active strike */
  lungeSpeed: number;
  /** Maximum melee reach */
  hitRange: number;
  /** Cosine of half-angle of front hit cone (-1 for 360-degree radial ring) */
  hitArcCos: number;
  /** Optional circular impact shockwave radius ahead of Sentinel (Overhead Slam / Combo3) */
  impactShockRadius: number;
  /** Optional safe inner eye radius for hollow-ring attacks (Sanctum Judgment: dash/blink IN to counter!) */
  innerSafeRadius: number;
  /** Vertical tolerance for hit evaluation (allows jumping over ground shockwaves) */
  verticalTolerance: number;
  /** Damage dealt by this step */
  damage: number;
}

export interface SentinelAttackSpec {
  kind: EnemyAttackKind;
  minRange: number;
  maxRange: number;
  /** Ordered sequence of 1, 2, or 3 strike steps with inter-hit telegraph/dodge windows */
  steps: AttackStepSpec[];
  /** Post-sequence vulnerable recovery window rewarding player punish timing */
  recoveryDuration: number;
  /** Cooldown before this Sentinel can initiate another attack sequence */
  cooldownAfter: number;
  /** Convenience mirror of first step's telegraphDuration for readability & tuning inspection */
  telegraphDuration: number;
}

export interface SentinelVariantSpec {
  variant: SentinelVariant;
  displayName: string;
  maxHp: number;
  radius: number;
  scale: number;
  patrolSpeed: number;
  pursueSpeed: number;
  sprintPursueSpeed: number;
  strafeSpeed: number;
  repositionSpeed: number;
  detectRange: number;
  preferredMinDist: number;
  preferredMaxDist: number;
  maxPoise: number;
  staggerDuration: number;
  staggerImmunityDuration: number;
  availableAttacks: EnemyAttackKind[];
  attacks: Partial<Record<EnemyAttackKind, SentinelAttackSpec>>;
}

function makeAttack(
  kind: EnemyAttackKind,
  minRange: number,
  maxRange: number,
  steps: AttackStepSpec[],
  recoveryDuration: number,
  cooldownAfter: number
): SentinelAttackSpec {
  return {
    kind,
    minRange,
    maxRange,
    steps,
    recoveryDuration,
    cooldownAfter,
    telegraphDuration: steps[0].telegraphDuration,
  };
}

export const SENTINEL_VARIANTS: Record<SentinelVariant, SentinelVariantSpec> = {
  sentinel: {
    variant: 'sentinel',
    displayName: 'Chapel Sentinel',
    maxHp: 145,
    radius: 0.68,
    scale: 1.2,
    patrolSpeed: 1.95,
    pursueSpeed: 5.5,
    sprintPursueSpeed: 6.8,
    strafeSpeed: 3.35,
    repositionSpeed: 7.4,
    detectRange: 16.0,
    preferredMinDist: 2.15,
    preferredMaxDist: 3.15,
    maxPoise: 62,
    staggerDuration: 0.44,
    staggerImmunityDuration: 2.45,
    availableAttacks: ['quick_slash', 'two_hit_combo', 'gap_closer', 'cleave', 'overhead_slam'],
    attacks: {
      quick_slash: makeAttack(
        'quick_slash',
        0.0,
        2.75,
        [
          {
            animStyle: 'quick',
            telegraphDuration: 0.36,
            trackingLockRatio: 0.56,
            attackDuration: 0.18,
            hitTime: 0.06,
            lungeSpeed: 4.8,
            hitRange: 2.75,
            hitArcCos: 0.66, // ~96 deg crisp front snap
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.8,
            damage: 11,
          },
        ],
        0.48,
        0.82
      ),
      two_hit_combo: makeAttack(
        'two_hit_combo',
        0.8,
        3.55,
        [
          {
            animStyle: 'combo1',
            telegraphDuration: 0.44,
            trackingLockRatio: 0.58,
            attackDuration: 0.22,
            hitTime: 0.07,
            lungeSpeed: 5.4,
            hitRange: 3.15,
            hitArcCos: 0.52, // ~116 deg forehand diagonal slash
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 12,
          },
          {
            animStyle: 'combo2',
            // Distinct readable pause/telegraph between Hit 1 and Hit 2 -> fair mid-combo dodge window!
            telegraphDuration: 0.36,
            trackingLockRatio: 0.52,
            attackDuration: 0.24,
            hitTime: 0.08,
            lungeSpeed: 6.4,
            hitRange: 3.4,
            hitArcCos: 0.38, // ~134 deg reverse cross sweep
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 16,
          },
        ],
        0.84,
        1.25
      ),
      gap_closer: makeAttack(
        'gap_closer',
        4.6,
        10.4,
        [
          {
            animStyle: 'gap_closer',
            telegraphDuration: 0.46,
            trackingLockRatio: 0.54,
            attackDuration: 0.3,
            hitTime: 0.16,
            lungeSpeed: 14.8,
            hitRange: 3.15,
            hitArcCos: 0.8, // ~72 deg narrow piercing thrust — clean lateral dodge!
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 15,
          },
        ],
        0.74,
        1.15
      ),
      cleave: makeAttack(
        'cleave',
        0.0,
        3.65,
        [
          {
            animStyle: 'cleave',
            telegraphDuration: 0.54,
            trackingLockRatio: 0.58,
            attackDuration: 0.26,
            hitTime: 0.08,
            lungeSpeed: 4.5,
            hitRange: 3.6,
            hitArcCos: 0.32, // ~142 deg wide horizontal sweep — safe behind!
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 17,
          },
        ],
        0.76,
        1.12
      ),
      overhead_slam: makeAttack(
        'overhead_slam',
        2.6,
        6.5,
        [
          {
            animStyle: 'slam',
            telegraphDuration: 0.78,
            trackingLockRatio: 0.54,
            attackDuration: 0.34,
            hitTime: 0.16,
            lungeSpeed: 9.2,
            hitRange: 3.7,
            hitArcCos: 0.78, // ~76 deg corridor + shockwave
            impactShockRadius: 2.1,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 24,
          },
        ],
        1.04,
        1.55
      ),
    },
  },
  exemplar: {
    variant: 'exemplar',
    displayName: 'Sanctum Exemplar',
    maxHp: 285,
    radius: 0.76,
    scale: 1.34,
    patrolSpeed: 2.1,
    pursueSpeed: 6.2,
    sprintPursueSpeed: 7.55,
    strafeSpeed: 3.85,
    repositionSpeed: 8.6,
    detectRange: 20.0,
    preferredMinDist: 2.35,
    preferredMaxDist: 3.5,
    maxPoise: 96,
    staggerDuration: 0.42,
    staggerImmunityDuration: 3.1,
    availableAttacks: [
      'quick_slash',
      'exemplar_three_hit',
      'gap_closer',
      'cleave',
      'overhead_slam',
      'sanctum_judgment',
    ],
    attacks: {
      quick_slash: makeAttack(
        'quick_slash',
        0.0,
        2.95,
        [
          {
            animStyle: 'quick',
            telegraphDuration: 0.31,
            trackingLockRatio: 0.54,
            attackDuration: 0.17,
            hitTime: 0.055,
            lungeSpeed: 5.4,
            hitRange: 2.95,
            hitArcCos: 0.64,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 13,
          },
        ],
        0.42,
        0.65
      ),
      exemplar_three_hit: makeAttack(
        'exemplar_three_hit',
        0.8,
        3.95,
        [
          {
            animStyle: 'combo1',
            telegraphDuration: 0.38,
            trackingLockRatio: 0.56,
            attackDuration: 0.2,
            hitTime: 0.065,
            lungeSpeed: 6.0,
            hitRange: 3.35,
            hitArcCos: 0.5,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 13,
          },
          {
            animStyle: 'combo2',
            // Crisp inter-hit dodge beat
            telegraphDuration: 0.32,
            trackingLockRatio: 0.5,
            attackDuration: 0.22,
            hitTime: 0.075,
            lungeSpeed: 7.0,
            hitRange: 3.65,
            hitArcCos: 0.36,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 15,
          },
          {
            animStyle: 'combo3',
            // Deliberately delayed 3rd execution strike — punishes panic-rolls, rewards patience!
            telegraphDuration: 0.52,
            trackingLockRatio: 0.48,
            attackDuration: 0.3,
            hitTime: 0.13,
            lungeSpeed: 8.4,
            hitRange: 3.9,
            hitArcCos: 0.44,
            impactShockRadius: 1.85,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 22,
          },
        ],
        1.1,
        1.28
      ),
      gap_closer: makeAttack(
        'gap_closer',
        4.6,
        11.2,
        [
          {
            animStyle: 'gap_closer',
            telegraphDuration: 0.4,
            trackingLockRatio: 0.52,
            attackDuration: 0.31,
            hitTime: 0.15,
            lungeSpeed: 16.5,
            hitRange: 3.35,
            hitArcCos: 0.8,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.8,
            damage: 18,
          },
        ],
        0.66,
        0.95
      ),
      cleave: makeAttack(
        'cleave',
        0.0,
        3.9,
        [
          {
            animStyle: 'cleave',
            telegraphDuration: 0.48,
            trackingLockRatio: 0.56,
            attackDuration: 0.24,
            hitTime: 0.075,
            lungeSpeed: 5.2,
            hitRange: 3.85,
            hitArcCos: 0.28,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 20,
          },
        ],
        0.7,
        0.92
      ),
      overhead_slam: makeAttack(
        'overhead_slam',
        2.6,
        7.0,
        [
          {
            animStyle: 'slam',
            // Deliberately delayed windup (0.86s) vs standard Sentinel (0.78s)
            telegraphDuration: 0.86,
            trackingLockRatio: 0.5,
            attackDuration: 0.36,
            hitTime: 0.16,
            lungeSpeed: 10.2,
            hitRange: 3.95,
            hitArcCos: 0.76,
            impactShockRadius: 2.35,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 28,
          },
        ],
        1.06,
        1.35
      ),
      sanctum_judgment: makeAttack(
        'sanctum_judgment',
        2.8,
        6.6,
        [
          {
            animStyle: 'judgment',
            // Hollow-ring shockwave: outer danger band 2.55m..6.8m, SAFE INNER EYE < 2.55m!
            // Counterplay: Dash/Blink INWARD for a huge punish, escape past 6.8m, or jump over!
            telegraphDuration: 0.84,
            trackingLockRatio: 0.4,
            attackDuration: 0.32,
            hitTime: 0.1,
            lungeSpeed: 0,
            hitRange: 6.8,
            hitArcCos: -1, // 360-degree radial ring
            impactShockRadius: 0,
            innerSafeRadius: 2.55,
            verticalTolerance: 1.35,
            damage: 24,
          },
        ],
        1.18,
        1.3
      ),
    },
  },
  ash_stalker: {
    variant: 'ash_stalker',
    displayName: 'Ash Stalker',
    maxHp: 85,
    radius: 0.52,
    scale: 1.04,
    patrolSpeed: 2.5,
    pursueSpeed: 6.9,
    sprintPursueSpeed: 8.6,
    strafeSpeed: 5.4,
    repositionSpeed: 9.8,
    detectRange: 18.0,
    preferredMinDist: 2.2,
    preferredMaxDist: 4.6,
    maxPoise: 34,
    staggerDuration: 0.54,
    staggerImmunityDuration: 1.75,
    availableAttacks: ['stalker_quick_slash', 'stalker_dagger_combo', 'stalker_pounce'],
    attacks: {
      stalker_quick_slash: makeAttack(
        'stalker_quick_slash',
        0.0,
        2.6,
        [
          {
            animStyle: 'stalker_slash',
            telegraphDuration: 0.31,
            trackingLockRatio: 0.55,
            attackDuration: 0.16,
            hitTime: 0.055,
            lungeSpeed: 6.2,
            hitRange: 2.55,
            hitArcCos: 0.62, // crisp dual-dagger cross slice
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 10,
          },
        ],
        0.46,
        0.72
      ),
      stalker_dagger_combo: makeAttack(
        'stalker_dagger_combo',
        0.7,
        3.35,
        [
          {
            animStyle: 'stalker_combo1',
            telegraphDuration: 0.35,
            trackingLockRatio: 0.56,
            attackDuration: 0.17,
            hitTime: 0.06,
            lungeSpeed: 6.8,
            hitRange: 2.8,
            hitArcCos: 0.55,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 10,
          },
          {
            animStyle: 'stalker_combo2',
            // Crisp readable inter-hit dodge window
            telegraphDuration: 0.28,
            trackingLockRatio: 0.5,
            attackDuration: 0.2,
            hitTime: 0.075,
            lungeSpeed: 8.2,
            hitRange: 3.1,
            hitArcCos: 0.42,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 13,
          },
        ],
        0.68,
        1.05
      ),
      stalker_pounce: makeAttack(
        'stalker_pounce',
        3.8,
        9.4,
        [
          {
            animStyle: 'stalker_pounce',
            // Low predator crouch telegraph -> explosive leaping lunge; high recovery if sidestepped!
            telegraphDuration: 0.52,
            trackingLockRatio: 0.5,
            attackDuration: 0.32,
            hitTime: 0.17,
            lungeSpeed: 17.2,
            hitRange: 2.9,
            hitArcCos: 0.78, // narrow corridor -> clean lateral dodge!
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.7,
            damage: 16,
          },
        ],
        0.96,
        1.35
      ),
    },
  },
  void_acolyte: {
    variant: 'void_acolyte',
    displayName: 'Void Acolyte',
    maxHp: 78,
    radius: 0.54,
    scale: 1.12,
    patrolSpeed: 1.7,
    pursueSpeed: 4.2,
    sprintPursueSpeed: 5.1,
    strafeSpeed: 3.1,
    repositionSpeed: 5.8,
    detectRange: 20.0,
    preferredMinDist: 7.4,
    preferredMaxDist: 13.6,
    maxPoise: 28,
    staggerDuration: 0.58,
    staggerImmunityDuration: 1.55,
    availableAttacks: ['void_bolt', 'abyssal_sigil', 'void_pulse'],
    attacks: {
      void_bolt: makeAttack(
        'void_bolt',
        3.2,
        17.0,
        [
          {
            animStyle: 'void_bolt',
            // Readable cast channel -> fires straight non-homing dodgeable projectile!
            telegraphDuration: 0.58,
            trackingLockRatio: 0.62,
            attackDuration: 0.24,
            hitTime: 0.06,
            lungeSpeed: 0,
            hitRange: 17.0,
            hitArcCos: 0.92,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 2.6,
            damage: 14,
          },
        ],
        0.52,
        1.65
      ),
      abyssal_sigil: makeAttack(
        'abyssal_sigil',
        4.2,
        16.0,
        [
          {
            animStyle: 'abyssal_sigil',
            // Ritual channel -> spawns delayed ground sigil hazard with 1.15s visible countdown!
            telegraphDuration: 0.56,
            trackingLockRatio: 0.55,
            attackDuration: 0.28,
            hitTime: 0.08,
            lungeSpeed: 0,
            hitRange: 16.0,
            hitArcCos: -1,
            impactShockRadius: 2.65,
            innerSafeRadius: 0,
            verticalTolerance: 1.5,
            damage: 20,
          },
        ],
        0.66,
        1.95
      ),
      void_pulse: makeAttack(
        'void_pulse',
        0.0,
        3.55,
        [
          {
            animStyle: 'void_pulse',
            // Emergency close-range defensive knockback pulse (long cooldown: 6.8s!)
            telegraphDuration: 0.42,
            trackingLockRatio: 0.4,
            attackDuration: 0.24,
            hitTime: 0.07,
            lungeSpeed: 0,
            hitRange: 3.4,
            hitArcCos: -1, // 360-degree radial pushback
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 10,
          },
        ],
        0.64,
        1.4
      ),
    },
  },
  // === SHADOWSTEP CONCEPT SHEET ENEMY ROSTER ===
  hollow: {
    variant: 'hollow',
    displayName: 'The Hollow',
    maxHp: 72,
    radius: 0.5,
    scale: 1.05,
    patrolSpeed: 2.35,
    pursueSpeed: 6.85,
    sprintPursueSpeed: 8.65,
    strafeSpeed: 4.55,
    repositionSpeed: 9.8,
    detectRange: 18.0,
    preferredMinDist: 1.75,
    preferredMaxDist: 2.85,
    maxPoise: 32,
    staggerDuration: 0.52,
    staggerImmunityDuration: 1.65,
    availableAttacks: ['stalker_quick_slash', 'stalker_dagger_combo', 'stalker_pounce'],
    attacks: {
      stalker_quick_slash: makeAttack(
        'stalker_quick_slash',
        0.0,
        2.5,
        [
          {
            animStyle: 'stalker_slash',
            telegraphDuration: 0.28,
            trackingLockRatio: 0.56,
            attackDuration: 0.16,
            hitTime: 0.05,
            lungeSpeed: 6.2,
            hitRange: 2.55,
            hitArcCos: 0.62,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.7,
            damage: 9,
          },
        ],
        0.4,
        0.72
      ),
      stalker_dagger_combo: makeAttack(
        'stalker_dagger_combo',
        0.5,
        3.1,
        [
          {
            animStyle: 'stalker_combo1',
            telegraphDuration: 0.34,
            trackingLockRatio: 0.58,
            attackDuration: 0.16,
            hitTime: 0.055,
            lungeSpeed: 6.6,
            hitRange: 2.75,
            hitArcCos: 0.54,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.7,
            damage: 10,
          },
          {
            animStyle: 'stalker_combo2',
            telegraphDuration: 0.28,
            trackingLockRatio: 0.52,
            attackDuration: 0.18,
            hitTime: 0.06,
            lungeSpeed: 7.4,
            hitRange: 2.95,
            hitArcCos: 0.44,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.7,
            damage: 13,
          },
        ],
        0.64,
        1.02
      ),
      stalker_pounce: makeAttack(
        'stalker_pounce',
        3.6,
        8.6,
        [
          {
            animStyle: 'stalker_pounce',
            telegraphDuration: 0.44,
            trackingLockRatio: 0.52,
            attackDuration: 0.28,
            hitTime: 0.14,
            lungeSpeed: 16.5,
            hitRange: 2.85,
            hitArcCos: 0.78,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.7,
            damage: 15,
          },
        ],
        0.9,
        1.28
      ),
    },
  },
  warden: {
    variant: 'warden',
    displayName: 'The Warden',
    maxHp: 165,
    radius: 0.7,
    scale: 1.24,
    patrolSpeed: 1.9,
    pursueSpeed: 5.35,
    sprintPursueSpeed: 6.85,
    strafeSpeed: 3.15,
    repositionSpeed: 7.2,
    detectRange: 18.0,
    preferredMinDist: 2.15,
    preferredMaxDist: 3.25,
    maxPoise: 72,
    staggerDuration: 0.46,
    staggerImmunityDuration: 2.5,
    availableAttacks: ['quick_slash', 'two_hit_combo', 'gap_closer', 'cleave', 'overhead_slam'],
    attacks: {
      quick_slash: makeAttack(
        'quick_slash',
        0.0,
        2.85,
        [
          {
            animStyle: 'quick',
            telegraphDuration: 0.36,
            trackingLockRatio: 0.56,
            attackDuration: 0.18,
            hitTime: 0.06,
            lungeSpeed: 5.0,
            hitRange: 2.85,
            hitArcCos: 0.64,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.8,
            damage: 12,
          },
        ],
        0.48,
        0.8
      ),
      two_hit_combo: makeAttack(
        'two_hit_combo',
        0.8,
        3.65,
        [
          {
            animStyle: 'combo1',
            telegraphDuration: 0.42,
            trackingLockRatio: 0.58,
            attackDuration: 0.22,
            hitTime: 0.07,
            lungeSpeed: 5.5,
            hitRange: 3.2,
            hitArcCos: 0.5,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 13,
          },
          {
            animStyle: 'combo2',
            telegraphDuration: 0.35,
            trackingLockRatio: 0.52,
            attackDuration: 0.24,
            hitTime: 0.08,
            lungeSpeed: 6.5,
            hitRange: 3.45,
            hitArcCos: 0.36,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 17,
          },
        ],
        0.82,
        1.22
      ),
      gap_closer: makeAttack(
        'gap_closer',
        4.4,
        10.4,
        [
          {
            animStyle: 'gap_closer',
            telegraphDuration: 0.44,
            trackingLockRatio: 0.54,
            attackDuration: 0.3,
            hitTime: 0.16,
            lungeSpeed: 15.2,
            hitRange: 3.2,
            hitArcCos: 0.78,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 16,
          },
        ],
        0.74,
        1.15
      ),
      cleave: makeAttack(
        'cleave',
        0.0,
        3.75,
        [
          {
            animStyle: 'cleave',
            telegraphDuration: 0.52,
            trackingLockRatio: 0.56,
            attackDuration: 0.26,
            hitTime: 0.08,
            lungeSpeed: 4.6,
            hitRange: 3.7,
            hitArcCos: 0.3,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 18,
          },
        ],
        0.76,
        1.12
      ),
      overhead_slam: makeAttack(
        'overhead_slam',
        2.5,
        6.8,
        [
          {
            animStyle: 'slam',
            telegraphDuration: 0.76,
            trackingLockRatio: 0.54,
            attackDuration: 0.34,
            hitTime: 0.16,
            lungeSpeed: 9.4,
            hitRange: 3.8,
            hitArcCos: 0.76,
            impactShockRadius: 2.35,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 24,
          },
        ],
        1.0,
        1.5
      ),
    },
  },
  fractured: {
    variant: 'fractured',
    displayName: 'The Fractured',
    maxHp: 96,
    radius: 0.56,
    scale: 1.15,
    patrolSpeed: 1.85,
    pursueSpeed: 4.5,
    sprintPursueSpeed: 5.5,
    strafeSpeed: 3.4,
    repositionSpeed: 6.4,
    detectRange: 21.0,
    preferredMinDist: 7.2,
    preferredMaxDist: 13.4,
    maxPoise: 34,
    staggerDuration: 0.56,
    staggerImmunityDuration: 1.65,
    availableAttacks: ['void_bolt', 'abyssal_sigil', 'void_pulse'],
    attacks: {
      void_bolt: makeAttack(
        'void_bolt',
        3.0,
        17.5,
        [
          {
            animStyle: 'void_bolt',
            telegraphDuration: 0.54,
            trackingLockRatio: 0.6,
            attackDuration: 0.24,
            hitTime: 0.06,
            lungeSpeed: 0,
            hitRange: 17.5,
            hitArcCos: 0.92,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 2.6,
            damage: 15,
          },
        ],
        0.5,
        1.55
      ),
      abyssal_sigil: makeAttack(
        'abyssal_sigil',
        4.0,
        16.5,
        [
          {
            animStyle: 'abyssal_sigil',
            telegraphDuration: 0.54,
            trackingLockRatio: 0.55,
            attackDuration: 0.28,
            hitTime: 0.08,
            lungeSpeed: 0,
            hitRange: 16.5,
            hitArcCos: -1,
            impactShockRadius: 2.75,
            innerSafeRadius: 0,
            verticalTolerance: 1.5,
            damage: 21,
          },
        ],
        0.64,
        1.85
      ),
      void_pulse: makeAttack(
        'void_pulse',
        0.0,
        3.65,
        [
          {
            animStyle: 'void_pulse',
            telegraphDuration: 0.4,
            trackingLockRatio: 0.4,
            attackDuration: 0.24,
            hitTime: 0.07,
            lungeSpeed: 0,
            hitRange: 3.55,
            hitArcCos: -1,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 11,
          },
        ],
        0.62,
        1.35
      ),
    },
  },
  fractured_boss: {
    variant: 'fractured_boss',
    displayName: 'The Fractured Prime',
    maxHp: 340,
    radius: 0.8,
    scale: 1.42,
    patrolSpeed: 2.2,
    pursueSpeed: 6.4,
    sprintPursueSpeed: 7.9,
    strafeSpeed: 4.0,
    repositionSpeed: 8.8,
    detectRange: 24.0,
    preferredMinDist: 2.4,
    preferredMaxDist: 3.6,
    maxPoise: 112,
    staggerDuration: 0.44,
    staggerImmunityDuration: 3.2,
    availableAttacks: [
      'quick_slash',
      'exemplar_three_hit',
      'gap_closer',
      'cleave',
      'overhead_slam',
      'sanctum_judgment',
    ],
    attacks: {
      quick_slash: makeAttack(
        'quick_slash',
        0.0,
        3.0,
        [
          {
            animStyle: 'quick',
            telegraphDuration: 0.3,
            trackingLockRatio: 0.54,
            attackDuration: 0.17,
            hitTime: 0.055,
            lungeSpeed: 5.6,
            hitRange: 3.05,
            hitArcCos: 0.62,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 14,
          },
        ],
        0.4,
        0.62
      ),
      exemplar_three_hit: makeAttack(
        'exemplar_three_hit',
        0.8,
        4.1,
        [
          {
            animStyle: 'combo1',
            telegraphDuration: 0.36,
            trackingLockRatio: 0.56,
            attackDuration: 0.2,
            hitTime: 0.065,
            lungeSpeed: 6.2,
            hitRange: 3.45,
            hitArcCos: 0.5,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 14,
          },
          {
            animStyle: 'combo2',
            telegraphDuration: 0.32,
            trackingLockRatio: 0.52,
            attackDuration: 0.21,
            hitTime: 0.07,
            lungeSpeed: 6.8,
            hitRange: 3.55,
            hitArcCos: 0.36,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 16,
          },
          {
            animStyle: 'combo3',
            telegraphDuration: 0.44,
            trackingLockRatio: 0.5,
            attackDuration: 0.28,
            hitTime: 0.12,
            lungeSpeed: 8.2,
            hitRange: 3.9,
            hitArcCos: 0.58,
            impactShockRadius: 2.35,
            innerSafeRadius: 0,
            verticalTolerance: 1.95,
            damage: 22,
          },
        ],
        0.88,
        1.15
      ),
      gap_closer: makeAttack(
        'gap_closer',
        4.5,
        11.2,
        [
          {
            animStyle: 'gap_closer',
            telegraphDuration: 0.42,
            trackingLockRatio: 0.52,
            attackDuration: 0.3,
            hitTime: 0.15,
            lungeSpeed: 16.2,
            hitRange: 3.4,
            hitArcCos: 0.78,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 18,
          },
        ],
        0.68,
        1.05
      ),
      cleave: makeAttack(
        'cleave',
        0.0,
        3.95,
        [
          {
            animStyle: 'cleave',
            telegraphDuration: 0.48,
            trackingLockRatio: 0.55,
            attackDuration: 0.25,
            hitTime: 0.08,
            lungeSpeed: 5.0,
            hitRange: 3.95,
            hitArcCos: 0.24,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 20,
          },
        ],
        0.68,
        1.0
      ),
      overhead_slam: makeAttack(
        'overhead_slam',
        2.5,
        7.0,
        [
          {
            animStyle: 'slam',
            telegraphDuration: 0.72,
            trackingLockRatio: 0.54,
            attackDuration: 0.32,
            hitTime: 0.15,
            lungeSpeed: 10.2,
            hitRange: 4.0,
            hitArcCos: 0.74,
            impactShockRadius: 2.55,
            innerSafeRadius: 0,
            verticalTolerance: 1.95,
            damage: 26,
          },
        ],
        0.95,
        1.35
      ),
      sanctum_judgment: makeAttack(
        'sanctum_judgment',
        2.2,
        9.2,
        [
          {
            animStyle: 'judgment',
            telegraphDuration: 0.92,
            trackingLockRatio: 0.45,
            attackDuration: 0.32,
            hitTime: 0.1,
            lungeSpeed: 0,
            hitRange: 8.6,
            hitArcCos: -1,
            impactShockRadius: 8.4,
            innerSafeRadius: 2.65,
            verticalTolerance: 2.2,
            damage: 28,
          },
        ],
        1.15,
        1.65
      ),
    },
  },
  // === M9.2 FOUR NEW ENEMY ARCHETYPES ===
  whisper: {
    variant: 'whisper',
    displayName: 'The Whisper',
    maxHp: 82,
    radius: 0.52,
    scale: 1.1,
    patrolSpeed: 1.8,
    pursueSpeed: 4.3,
    sprintPursueSpeed: 5.2,
    strafeSpeed: 3.3,
    repositionSpeed: 6.2,
    detectRange: 22.0,
    preferredMinDist: 8.2,
    preferredMaxDist: 14.4,
    maxPoise: 26,
    staggerDuration: 0.62,
    staggerImmunityDuration: 1.5,
    availableAttacks: ['whisper_orb', 'void_pulse'],
    attacks: {
      whisper_orb: makeAttack(
        'whisper_orb',
        3.2,
        18.5,
        [
          {
            animStyle: 'void_bolt',
            telegraphDuration: 0.62,
            trackingLockRatio: 0.58,
            attackDuration: 0.26,
            hitTime: 0.06,
            lungeSpeed: 0,
            hitRange: 18.5,
            hitArcCos: 0.92,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 2.6,
            damage: 14,
          },
        ],
        0.58,
        1.6
      ),
      void_pulse: makeAttack(
        'void_pulse',
        0.0,
        3.5,
        [
          {
            animStyle: 'void_pulse',
            telegraphDuration: 0.44,
            trackingLockRatio: 0.4,
            attackDuration: 0.24,
            hitTime: 0.07,
            lungeSpeed: 0,
            hitRange: 3.4,
            hitArcCos: -1,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 10,
          },
        ],
        0.64,
        1.5
      ),
    },
  },

  revenant: {
    variant: 'revenant',
    displayName: 'The Revenant',
    maxHp: 94,
    radius: 0.54,
    scale: 1.08,
    patrolSpeed: 2.5,
    pursueSpeed: 7.1,
    sprintPursueSpeed: 8.9,
    strafeSpeed: 5.5,
    repositionSpeed: 10.0,
    detectRange: 19.0,
    preferredMinDist: 2.0,
    preferredMaxDist: 4.5,
    maxPoise: 38,
    staggerDuration: 0.52,
    staggerImmunityDuration: 1.75,
    availableAttacks: ['stalker_quick_slash', 'stalker_dagger_combo', 'revenant_lunge'],
    attacks: {
      stalker_quick_slash: makeAttack(
        'stalker_quick_slash',
        0.0,
        2.6,
        [
          {
            animStyle: 'stalker_slash',
            telegraphDuration: 0.3,
            trackingLockRatio: 0.54,
            attackDuration: 0.16,
            hitTime: 0.05,
            lungeSpeed: 6.4,
            hitRange: 2.6,
            hitArcCos: 0.6,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 11,
          },
        ],
        0.48,
        0.74
      ),
      stalker_dagger_combo: makeAttack(
        'stalker_dagger_combo',
        0.6,
        3.3,
        [
          {
            animStyle: 'stalker_combo1',
            telegraphDuration: 0.34,
            trackingLockRatio: 0.55,
            attackDuration: 0.17,
            hitTime: 0.055,
            lungeSpeed: 7.0,
            hitRange: 2.85,
            hitArcCos: 0.52,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 11,
          },
          {
            animStyle: 'stalker_combo2',
            telegraphDuration: 0.28,
            trackingLockRatio: 0.5,
            attackDuration: 0.2,
            hitTime: 0.07,
            lungeSpeed: 8.0,
            hitRange: 3.1,
            hitArcCos: 0.42,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 14,
          },
        ],
        0.72,
        1.08
      ),
      revenant_lunge: makeAttack(
        'revenant_lunge',
        3.4,
        9.0,
        [
          {
            animStyle: 'stalker_pounce',
            telegraphDuration: 0.5,
            trackingLockRatio: 0.48,
            attackDuration: 0.32,
            hitTime: 0.15,
            lungeSpeed: 17.6,
            hitRange: 3.0,
            hitArcCos: 0.76,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.75,
            damage: 17,
          },
        ],
        0.96,
        1.32
      ),
    },
  },

  bulwark: {
    variant: 'bulwark',
    displayName: 'The Bulwark',
    maxHp: 195,
    radius: 0.78,
    scale: 1.32,
    patrolSpeed: 1.65,
    pursueSpeed: 4.35,
    sprintPursueSpeed: 5.4,
    strafeSpeed: 2.4,
    repositionSpeed: 5.5,
    detectRange: 18.0,
    preferredMinDist: 2.1,
    preferredMaxDist: 3.3,
    maxPoise: 96,
    staggerDuration: 0.62,
    staggerImmunityDuration: 2.75,
    availableAttacks: ['bulwark_cleave', 'overhead_slam', 'gap_closer'],
    attacks: {
      bulwark_cleave: makeAttack(
        'bulwark_cleave',
        0.0,
        3.85,
        [
          {
            animStyle: 'cleave',
            telegraphDuration: 0.62,
            trackingLockRatio: 0.52,
            attackDuration: 0.28,
            hitTime: 0.09,
            lungeSpeed: 4.2,
            hitRange: 3.85,
            hitArcCos: 0.26,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 21,
          },
        ],
        0.92,
        1.28
      ),
      overhead_slam: makeAttack(
        'overhead_slam',
        2.4,
        6.2,
        [
          {
            animStyle: 'slam',
            telegraphDuration: 0.84,
            trackingLockRatio: 0.5,
            attackDuration: 0.34,
            hitTime: 0.16,
            lungeSpeed: 7.8,
            hitRange: 3.9,
            hitArcCos: 0.72,
            impactShockRadius: 2.4,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 26,
          },
        ],
        1.1,
        1.65
      ),
      gap_closer: makeAttack(
        'gap_closer',
        4.6,
        9.2,
        [
          {
            animStyle: 'gap_closer',
            telegraphDuration: 0.56,
            trackingLockRatio: 0.5,
            attackDuration: 0.32,
            hitTime: 0.16,
            lungeSpeed: 13.4,
            hitRange: 3.3,
            hitArcCos: 0.76,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.8,
            damage: 19,
          },
        ],
        0.88,
        1.35
      ),
    },
  },

  conduit: {
    variant: 'conduit',
    displayName: 'The Conduit',
    maxHp: 90,
    radius: 0.54,
    scale: 1.14,
    patrolSpeed: 1.85,
    pursueSpeed: 4.2,
    sprintPursueSpeed: 5.0,
    strafeSpeed: 3.2,
    repositionSpeed: 5.8,
    detectRange: 21.0,
    preferredMinDist: 7.0,
    preferredMaxDist: 12.2,
    maxPoise: 30,
    staggerDuration: 0.68,
    staggerImmunityDuration: 1.5,
    availableAttacks: ['conduit_link', 'void_bolt', 'void_pulse'],
    attacks: {
      conduit_link: makeAttack(
        'conduit_link',
        3.5,
        16.5,
        [
          {
            animStyle: 'abyssal_sigil',
            telegraphDuration: 0.64,
            trackingLockRatio: 0.52,
            attackDuration: 0.28,
            hitTime: 0.08,
            lungeSpeed: 0,
            hitRange: 16.5,
            hitArcCos: -1,
            impactShockRadius: 2.4,
            innerSafeRadius: 0,
            verticalTolerance: 1.6,
            damage: 16,
          },
        ],
        0.72,
        2.1
      ),
      void_bolt: makeAttack(
        'void_bolt',
        3.0,
        16.5,
        [
          {
            animStyle: 'void_bolt',
            telegraphDuration: 0.58,
            trackingLockRatio: 0.58,
            attackDuration: 0.24,
            hitTime: 0.06,
            lungeSpeed: 0,
            hitRange: 16.5,
            hitArcCos: 0.92,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 2.5,
            damage: 12,
          },
        ],
        0.56,
        1.8
      ),
      void_pulse: makeAttack(
        'void_pulse',
        0.0,
        3.5,
        [
          {
            animStyle: 'void_pulse',
            telegraphDuration: 0.44,
            trackingLockRatio: 0.4,
            attackDuration: 0.24,
            hitTime: 0.07,
            lungeSpeed: 0,
            hitRange: 3.4,
            hitArcCos: -1,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.85,
            damage: 10,
          },
        ],
        0.64,
        1.5
      ),
    },
  },

  // === M9.2 TWO NEW 3-PHASE BOSSES ===
  architect: {
    variant: 'architect',
    displayName: 'The Architect',
    maxHp: 390,
    radius: 0.84,
    scale: 1.48,
    patrolSpeed: 2.0,
    pursueSpeed: 5.0,
    sprintPursueSpeed: 6.2,
    strafeSpeed: 3.8,
    repositionSpeed: 7.8,
    detectRange: 25.0,
    preferredMinDist: 5.6,
    preferredMaxDist: 11.4,
    maxPoise: 120,
    staggerDuration: 0.52,
    staggerImmunityDuration: 3.4,
    availableAttacks: ['architect_lance', 'architect_lattice', 'void_pulse', 'sanctum_judgment'],
    attacks: {
      architect_lance: makeAttack(
        'architect_lance',
        3.2,
        20.0,
        [
          {
            animStyle: 'void_bolt',
            telegraphDuration: 0.54,
            trackingLockRatio: 0.56,
            attackDuration: 0.26,
            hitTime: 0.06,
            lungeSpeed: 0,
            hitRange: 20.0,
            hitArcCos: 0.94,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 2.6,
            damage: 18,
          },
        ],
        0.54,
        1.15
      ),
      architect_lattice: makeAttack(
        'architect_lattice',
        2.5,
        20.0,
        [
          {
            animStyle: 'abyssal_sigil',
            telegraphDuration: 0.62,
            trackingLockRatio: 0.5,
            attackDuration: 0.3,
            hitTime: 0.09,
            lungeSpeed: 0,
            hitRange: 20.0,
            hitArcCos: -1,
            impactShockRadius: 2.5,
            innerSafeRadius: 0,
            verticalTolerance: 1.8,
            damage: 24,
          },
        ],
        0.86,
        1.65
      ),
      void_pulse: makeAttack(
        'void_pulse',
        0.0,
        4.2,
        [
          {
            animStyle: 'void_pulse',
            telegraphDuration: 0.44,
            trackingLockRatio: 0.4,
            attackDuration: 0.26,
            hitTime: 0.07,
            lungeSpeed: 0,
            hitRange: 4.1,
            hitArcCos: -1,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 2.0,
            damage: 16,
          },
        ],
        0.72,
        1.4
      ),
      sanctum_judgment: makeAttack(
        'sanctum_judgment',
        2.2,
        12.0,
        [
          {
            animStyle: 'judgment',
            telegraphDuration: 0.94,
            trackingLockRatio: 0.42,
            attackDuration: 0.34,
            hitTime: 0.1,
            lungeSpeed: 0,
            hitRange: 8.8,
            hitArcCos: -1,
            impactShockRadius: 8.6,
            innerSafeRadius: 2.7,
            verticalTolerance: 2.2,
            damage: 28,
          },
        ],
        1.18,
        1.8
      ),
    },
  },

  devourer: {
    variant: 'devourer',
    displayName: 'The Devourer',
    maxHp: 420,
    radius: 0.88,
    scale: 1.52,
    patrolSpeed: 2.4,
    pursueSpeed: 6.9,
    sprintPursueSpeed: 8.8,
    strafeSpeed: 4.2,
    repositionSpeed: 9.2,
    detectRange: 25.0,
    preferredMinDist: 2.2,
    preferredMaxDist: 3.8,
    maxPoise: 128,
    staggerDuration: 0.5,
    staggerImmunityDuration: 3.4,
    availableAttacks: ['devourer_bite', 'exemplar_three_hit', 'devourer_charge', 'overhead_slam'],
    attacks: {
      devourer_bite: makeAttack(
        'devourer_bite',
        0.0,
        3.5,
        [
          {
            animStyle: 'quick',
            telegraphDuration: 0.36,
            trackingLockRatio: 0.54,
            attackDuration: 0.2,
            hitTime: 0.065,
            lungeSpeed: 6.8,
            hitRange: 3.4,
            hitArcCos: 0.58,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 18,
          },
        ],
        0.54,
        0.72
      ),
      exemplar_three_hit: makeAttack(
        'exemplar_three_hit',
        0.8,
        4.2,
        [
          {
            animStyle: 'combo1',
            telegraphDuration: 0.36,
            trackingLockRatio: 0.55,
            attackDuration: 0.2,
            hitTime: 0.065,
            lungeSpeed: 6.6,
            hitRange: 3.55,
            hitArcCos: 0.48,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 15,
          },
          {
            animStyle: 'combo2',
            telegraphDuration: 0.32,
            trackingLockRatio: 0.5,
            attackDuration: 0.22,
            hitTime: 0.075,
            lungeSpeed: 7.4,
            hitRange: 3.7,
            hitArcCos: 0.34,
            impactShockRadius: 0,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 18,
          },
          {
            animStyle: 'combo3',
            telegraphDuration: 0.48,
            trackingLockRatio: 0.48,
            attackDuration: 0.3,
            hitTime: 0.13,
            lungeSpeed: 8.6,
            hitRange: 4.1,
            hitArcCos: 0.5,
            impactShockRadius: 2.5,
            innerSafeRadius: 0,
            verticalTolerance: 1.95,
            damage: 24,
          },
        ],
        1.02,
        1.22
      ),
      devourer_charge: makeAttack(
        'devourer_charge',
        4.2,
        13.5,
        [
          {
            animStyle: 'gap_closer',
            telegraphDuration: 0.56,
            trackingLockRatio: 0.48,
            attackDuration: 0.42,
            hitTime: 0.2,
            lungeSpeed: 18.8,
            hitRange: 3.8,
            hitArcCos: 0.72,
            impactShockRadius: 1.8,
            innerSafeRadius: 0,
            verticalTolerance: 1.9,
            damage: 24,
          },
        ],
        1.08,
        1.4
      ),
      overhead_slam: makeAttack(
        'overhead_slam',
        2.2,
        7.0,
        [
          {
            animStyle: 'slam',
            telegraphDuration: 0.74,
            trackingLockRatio: 0.52,
            attackDuration: 0.34,
            hitTime: 0.16,
            lungeSpeed: 10.6,
            hitRange: 4.2,
            hitArcCos: 0.7,
            impactShockRadius: 2.8,
            innerSafeRadius: 0,
            verticalTolerance: 1.95,
            damage: 28,
          },
        ],
        1.02,
        1.38
      ),
    },
  },
};

export function getEnemyArchetypeForVariant(variant: EnemyVariant): EnemyArchetype {
  if (variant === 'ash_stalker' || variant === 'hollow' || variant === 'revenant') return 'lancer';
  if (
    variant === 'void_acolyte' ||
    variant === 'fractured' ||
    variant === 'whisper' ||
    variant === 'conduit' ||
    variant === 'architect'
  ) {
    return 'cantor';
  }
  return 'warden';
}

export function isRangedVariant(variant: EnemyVariant): boolean {
  return (
    variant === 'void_acolyte' ||
    variant === 'fractured' ||
    variant === 'whisper' ||
    variant === 'conduit' ||
    variant === 'architect'
  );
}

export function isBossVariant(variant: EnemyVariant): boolean {
  return (
    variant === 'exemplar' ||
    variant === 'fractured_boss' ||
    variant === 'architect' ||
    variant === 'devourer'
  );
}

export function isFlankerVariant(variant: EnemyVariant): boolean {
  return variant === 'ash_stalker' || variant === 'hollow' || variant === 'revenant';
}

export function getAttackSpec(
  variant: SentinelVariant,
  kind: EnemyAttackKind
): SentinelAttackSpec {
  const cfg = SENTINEL_VARIANTS[variant];
  const fallback = cfg.attacks[cfg.availableAttacks[0]]!;
  return cfg.attacks[kind] ?? fallback;
}

export interface AntiStuckTracker {
  sampleX: number;
  sampleZ: number;
  sampleTimer: number;
  detourTimer: number;
  detourDirX: number;
  detourDirZ: number;
}

export function createAntiStuckTracker(x: number, z: number): AntiStuckTracker {
  return {
    sampleX: x,
    sampleZ: z,
    sampleTimer: 0,
    detourTimer: 0,
    detourDirX: 0,
    detourDirZ: 0,
  };
}

/**
 * Computes a modest, capped movement-predicted aim point so fast players running in
 * straight lines can be intercepted, while timed dodges, sudden direction cuts, or
 * Shadow Blink cleanly break tracking once the telegraph locks.
 */
export function computePredictedAimPoint(
  enemyPos: Vec3,
  playerPos: Vec3,
  playerVx: number,
  playerVz: number,
  variant: SentinelVariant
): { x: number; z: number } {
  const leadSec =
    variant === 'exemplar' || variant === 'fractured_boss' || variant === 'architect' || variant === 'devourer'
      ? ENEMY_COMBAT_TUNING.prediction.exemplarLeadSeconds
      : variant === 'ash_stalker' || variant === 'hollow' || variant === 'revenant'
      ? ENEMY_COMBAT_TUNING.prediction.stalkerLeadSeconds
      : variant === 'void_acolyte' || variant === 'fractured' || variant === 'whisper' || variant === 'conduit'
      ? ENEMY_COMBAT_TUNING.prediction.acolyteLeadSeconds
      : ENEMY_COMBAT_TUNING.prediction.sentinelLeadSeconds;
  const maxLead =
    variant === 'exemplar' || variant === 'fractured_boss' || variant === 'architect' || variant === 'devourer'
      ? ENEMY_COMBAT_TUNING.prediction.exemplarMaxLeadDist
      : variant === 'ash_stalker' || variant === 'hollow' || variant === 'revenant'
      ? ENEMY_COMBAT_TUNING.prediction.stalkerMaxLeadDist
      : variant === 'void_acolyte' || variant === 'fractured' || variant === 'whisper' || variant === 'conduit'
      ? ENEMY_COMBAT_TUNING.prediction.acolyteMaxLeadDist
      : ENEMY_COMBAT_TUNING.prediction.sentinelMaxLeadDist;

  // Scale down prediction at point-blank distance so close-range cuts feel fair
  const dist = Math.hypot(playerPos.x - enemyPos.x, playerPos.z - enemyPos.z);
  const distFactor = Math.min(1, Math.max(0.25, (dist - 1.2) / 4.2));

  let offX = playerVx * leadSec * distFactor;
  let offZ = playerVz * leadSec * distFactor;
  const offLen = Math.hypot(offX, offZ);
  if (offLen > maxLead && offLen > 0.001) {
    offX = (offX / offLen) * maxLead;
    offZ = (offZ / offLen) * maxLead;
  }

  return {
    x: playerPos.x + offX,
    z: playerPos.z + offZ,
  };
}

/**
 * Picks an intermediate architectural routing target if the Sentinel and goal sit on
 * different chapel elevations (e.g. Northern Sanctuary Dais vs Crossing, or Side Galleries).
 */
export function resolveElevationWaypoint(from: Vec3, goal: Vec3): Vec3 {
  const heightDiff = Math.abs(goal.y - from.y);
  if (heightDiff < 0.55) return goal;

  // Region 3 -> Region 4 Abyssal Causeway Stairs (Z: -67..-74.5, y: 1.2 -> 2.4)
  if (goal.z < -73.0 && goal.y >= 1.8 && from.y < 1.8) {
    if (Math.abs(from.x) > 3.6 || from.z > -66.0) {
      return { x: 0, y: 1.2, z: -66.2 };
    }
    return { x: Math.max(-3.5, Math.min(3.5, goal.x)), y: 1.8, z: -71.0 };
  }
  if (from.y >= 1.8 && goal.y < 1.8 && from.z < -72.0) {
    return { x: 0, y: 1.8, z: -69.5 };
  }

  // Region 2 -> Region 3 Sanctuary Stairs (Z: -14..-17.8, y: 0 -> 1.2)
  if (goal.z < -15.5 && goal.y >= 0.65 && from.y < 0.55) {
    if (Math.abs(from.x) > 4.6 || from.z > -12.5) {
      return { x: 0, y: 0, z: -13.6 };
    }
    return { x: Math.max(-4.5, Math.min(4.5, goal.x)), y: 0.6, z: -16.2 };
  }

  // Region 2 West Gallery (y = 1.6) — choose nearest of South Ramp (z=7.4) or North Ramp (z=-14.2)
  if (goal.x < -11.4 && goal.z > -15.5 && goal.z < 9.0 && goal.y >= 0.9 && from.y < 0.85) {
    const useNorth = from.z < -3.5;
    if (useNorth) {
      if (from.z > -11.2 || from.x > -11.5) return { x: -13.8, y: 0, z: -14.4 };
      return { x: -13.8, y: 1.2, z: -10.8 };
    }
    if (from.z < 4.5 || from.x > -11.5) {
      return { x: -13.8, y: 0, z: 7.4 };
    }
    return { x: -13.8, y: 1.2, z: 3.4 };
  }

  // Region 2 East Gallery (y = 1.6) — choose nearest of South Ramp or North Ramp
  if (goal.x > 11.4 && goal.z > -15.5 && goal.z < 9.0 && goal.y >= 0.9 && from.y < 0.85) {
    const useNorth = from.z < -3.5;
    if (useNorth) {
      if (from.z > -11.2 || from.x < 11.5) return { x: 13.8, y: 0, z: -14.4 };
      return { x: 13.8, y: 1.2, z: -10.8 };
    }
    if (from.z < 4.5 || from.x < 11.5) {
      return { x: 13.8, y: 0, z: 7.4 };
    }
    return { x: 13.8, y: 1.2, z: 3.4 };
  }

  // Descending from elevated areas back to Cloister floor (y = 0)
  if (from.y >= 0.85 && goal.y < 0.45) {
    if (from.z < -16.0) return { x: 0, y: 0.6, z: -14.2 };
    if (from.x < -11.2 && from.z > -15.5) {
      return from.z < -3.5 ? { x: -13.8, y: 0.8, z: -13.6 } : { x: -13.8, y: 0.8, z: 6.2 };
    }
    if (from.x > 11.2 && from.z > -15.5) {
      return from.z < -3.5 ? { x: 13.8, y: 0.8, z: -13.6 } : { x: 13.8, y: 0.8, z: 6.2 };
    }
  }

  return goal;
}

const WHISKER_ANGLES = [
  0,
  0.42,
  -0.42,
  0.86,
  -0.86,
  1.32,
  -1.32,
  1.82,
  -1.82,
  2.4,
  -2.4,
];

/**
 * Computes a smooth, obstacle-avoiding horizontal unit movement direction from `from` toward `goal`,
 * probing around chapel pillars, walls, and abyss boundaries.
 */
export function computeNavigationSteer(
  from: Vec3,
  goal: Vec3,
  radius: number,
  prevDirX = 0,
  prevDirZ = 0,
  preferSign = 1
): { x: number; z: number } {
  const waypoint = resolveElevationWaypoint(from, goal);
  const dx = waypoint.x - from.x;
  const dz = waypoint.z - from.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return { x: 0, z: 0 };

  const baseAngle = Math.atan2(dz, dx);
  const probeNear = Math.min(1.25, Math.max(0.65, dist * 0.55));
  const probeFar = Math.min(2.55, Math.max(1.25, dist * 0.92));

  let bestScore = -Infinity;
  let bestX = dx / dist;
  let bestZ = dz / dist;

  for (let i = 0; i < WHISKER_ANGLES.length; i++) {
    const offset = WHISKER_ANGLES[i];
    const ang = baseAngle + offset;
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);

    const nX = from.x + cx * probeNear;
    const nZ = from.z + cz * probeNear;
    const fX = from.x + cx * probeFar;
    const fZ = from.z + cz * probeFar;

    const nearFloor = groundHeightAt(nX, nZ, from.y + 0.15);
    const nearBlocked = nearFloor === null || isBlockedByCollider(nX, nearFloor, nZ, radius + 0.1);
    if (nearBlocked) continue;

    const farFloor = groundHeightAt(fX, fZ, nearFloor + 0.15);
    const farBlocked = farFloor === null || isBlockedByCollider(fX, farFloor, fZ, radius + 0.08);

    let score = Math.cos(offset) * 2.2;
    if (farBlocked) score -= 1.15;
    if (prevDirX !== 0 || prevDirZ !== 0) {
      score += (cx * prevDirX + cz * prevDirZ) * 0.55;
    }
    if (offset !== 0 && Math.sign(offset) === Math.sign(preferSign)) {
      score += 0.12;
    }

    if (score > bestScore) {
      bestScore = score;
      bestX = cx;
      bestZ = cz;
    }
  }

  return { x: bestX, z: bestZ };
}

/**
 * Computes an active opposing-flank goal for the waiting Sentinel in Encounter 2,
 * cutting off the player's escape vector relative to the active attacker instead of
 * passively orbiting at long range.
 */
export function computeFlankGoal(
  enemyPos: Vec3,
  playerPos: Vec3,
  activeAllyPos: Vec3 | null,
  strafeDir: number,
  flankDist = ENEMY_COMBAT_TUNING.multiEnemy.flankDistance
): Vec3 {
  let baseAngle: number;
  if (activeAllyPos) {
    // Anchor angle from player -> active attacker, then offset ~110° to form a crisp pincer!
    const ax = activeAllyPos.x - playerPos.x;
    const az = activeAllyPos.z - playerPos.z;
    baseAngle = Math.atan2(az, ax) + strafeDir * ENEMY_COMBAT_TUNING.multiEnemy.flankAngleOffsetRad;
  } else {
    const ex = enemyPos.x - playerPos.x;
    const ez = enemyPos.z - playerPos.z;
    baseAngle = Math.atan2(ez, ex) + strafeDir * 0.85;
  }

  const gx = playerPos.x + Math.cos(baseAngle) * flankDist;
  const gz = playerPos.z + Math.sin(baseAngle) * flankDist;
  const floorY = groundHeightAt(gx, gz, playerPos.y + 0.25);

  if (floorY !== null && !isBlockedByCollider(gx, floorY, gz, 0.85)) {
    return { x: gx, y: floorY, z: gz };
  }

  // Try mirror flank side if primary flank sits over abyss or inside a pillar
  const altAngle = baseAngle - strafeDir * ENEMY_COMBAT_TUNING.multiEnemy.flankAngleOffsetRad * 2;
  const ax2 = playerPos.x + Math.cos(altAngle) * flankDist;
  const az2 = playerPos.z + Math.sin(altAngle) * flankDist;
  const altFloor = groundHeightAt(ax2, az2, playerPos.y + 0.25);
  if (altFloor !== null && !isBlockedByCollider(ax2, altFloor, az2, 0.85)) {
    return { x: ax2, y: altFloor, z: az2 };
  }

  return playerPos;
}

/**
 * Basic anti-stuck monitor: if an actively moving Sentinel makes < 0.28m progress over 0.65s,
 * chooses an open-space escape vector (preferring arena center or lateral clearance) for 0.9s.
 */
export function updateAntiStuck(
  tracker: AntiStuckTracker,
  x: number,
  y: number,
  z: number,
  radius: number,
  wantsToMove: boolean,
  dt: number
): { active: boolean; dirX: number; dirZ: number; flipped: boolean } {
  if (tracker.detourTimer > 0) {
    tracker.detourTimer = Math.max(0, tracker.detourTimer - dt);
    return {
      active: tracker.detourTimer > 0,
      dirX: tracker.detourDirX,
      dirZ: tracker.detourDirZ,
      flipped: false,
    };
  }

  if (!wantsToMove) {
    tracker.sampleX = x;
    tracker.sampleZ = z;
    tracker.sampleTimer = 0;
    return { active: false, dirX: 0, dirZ: 0, flipped: false };
  }

  tracker.sampleTimer += dt;
  if (tracker.sampleTimer < 0.65) {
    return { active: false, dirX: 0, dirZ: 0, flipped: false };
  }

  const moved = Math.hypot(x - tracker.sampleX, z - tracker.sampleZ);
  tracker.sampleX = x;
  tracker.sampleZ = z;
  tracker.sampleTimer = 0;

  if (moved >= 0.28) {
    return { active: false, dirX: 0, dirZ: 0, flipped: false };
  }

  const toCenterX = 0 - x;
  const toCenterZ = -3 - z;
  const cLen = Math.hypot(toCenterX, toCenterZ) || 1;
  const baseAng = Math.atan2(toCenterZ / cLen, toCenterX / cLen);

  let bestScore = -Infinity;
  let escapeX = toCenterX / cLen;
  let escapeZ = toCenterZ / cLen;

  for (let i = 0; i < 8; i++) {
    const ang = baseAng + (i * Math.PI) / 4;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const px = x + dx * 1.65;
    const pz = z + dz * 1.65;
    const fy = groundHeightAt(px, pz, y + 0.15);
    if (fy === null || isBlockedByCollider(px, fy, pz, radius + 0.12)) continue;
    const score =
      Math.cos(ang - baseAng) +
      (groundHeightAt(x + dx * 2.8, z + dz * 2.8, fy + 0.15) !== null ? 0.5 : 0);
    if (score > bestScore) {
      bestScore = score;
      escapeX = dx;
      escapeZ = dz;
    }
  }

  tracker.detourDirX = escapeX;
  tracker.detourDirZ = escapeZ;
  tracker.detourTimer = 0.9;
  return { active: true, dirX: escapeX, dirZ: escapeZ, flipped: true };
}

export interface CombatDecisionContext {
  variant: SentinelVariant;
  enemyPos: Vec3;
  enemyYaw: number;
  playerPos: Vec3;
  lastAttack: EnemyAttackKind | null;
  consecutiveSame: number;
  behindPressure: number;
  repositionCooldown: number;
  retreatPressure: number;
  specialCooldown: number;
  roll: number;
}

export type SentinelCombatDecision =
  | { type: 'attack'; spec: SentinelAttackSpec }
  | { type: 'reposition' }
  | { type: 'none' };

/**
 * Context-sensitive combat decision-maker:
 * - Close range: Quick Slash, Two-Hit / Exemplar Three-Hit Combo, or Cleave
 * - Mid range: Cleave, Combo, Overhead Slam, or Exemplar Sanctum Judgment special
 * - Long range / Retreating player: Decisive Gap-Closer lunge
 * - Repeated behind attacks: Agile Reposition backstep-pivot (never instant 180° hit!)
 * - Prevents monotonous attack spam via anti-repeat filtering and weighted roll selection.
 */
export function selectSentinelCombatAction(ctx: CombatDecisionContext): SentinelCombatDecision {
  const cfg = SENTINEL_VARIANTS[ctx.variant];
  const dx = ctx.playerPos.x - ctx.enemyPos.x;
  const dz = ctx.playerPos.z - ctx.enemyPos.z;
  const dist = Math.hypot(dx, dz);
  const heightDiff = Math.abs(ctx.playerPos.y - ctx.enemyPos.y);
  if (heightDiff > 2.2) return { type: 'none' };

  // Never initiate an attack through a solid chapel wall or pillar
  if (!hasLineOfSight(ctx.enemyPos, ctx.playerPos)) return { type: 'none' };

  // Compute facing dot: +1 = player directly in front, -1 = player directly behind
  const fwdX = -Math.sin(ctx.enemyYaw);
  const fwdZ = -Math.cos(ctx.enemyYaw);
  const facingDot = dist > 0.001 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
  const playerBehind = facingDot < -0.22;

  // Repeated attacks from behind -> agile reposition backstep-pivot to reset angle cleanly!
  if (
    playerBehind &&
    dist < 4.4 &&
    ctx.behindPressure >= ENEMY_COMBAT_TUNING.behindPressure.triggerThreshold &&
    ctx.repositionCooldown <= 0
  ) {
    return { type: 'reposition' };
  }

  // If player is directly behind without reposition ready, prefer readable wide Cleave (or reposition if too far)
  if (playerBehind && dist <= (cfg.attacks.cleave?.maxRange ?? 3.6)) {
    const cleaveSpec = cfg.attacks.cleave;
    if (cleaveSpec) return { type: 'attack', spec: cleaveSpec };
  }

  // Gather candidate attacks valid for current range & cooldowns
  const weighted: Array<{ spec: SentinelAttackSpec; weight: number }> = [];
  const comboKind: EnemyAttackKind =
    ctx.variant === 'exemplar' || ctx.variant === 'fractured_boss'
      ? 'exemplar_three_hit'
      : 'two_hit_combo';

  for (const kind of cfg.availableAttacks) {
    const spec = cfg.attacks[kind];
    if (!spec) continue;
    if (dist < spec.minRange || dist > spec.maxRange) continue;
    if (kind === 'sanctum_judgment' && ctx.specialCooldown > 0) continue;

    // Anti-repeat guard: heavily suppress same move after 1-2 consecutive uses
    let weight = 1.0;
    if (ctx.lastAttack === kind) {
      if (ctx.consecutiveSame >= 2 || kind === 'overhead_slam' || kind === 'sanctum_judgment') {
        weight *= 0.08;
      } else {
        weight *= 0.35;
      }
    }

    // Context-sensitive weighting by distance band & player behavior
    if (kind === 'quick_slash') {
      weight *= dist <= 2.4 ? 1.55 : 0.9;
    } else if (kind === comboKind) {
      weight *= dist <= 3.4 ? 1.75 : 1.15;
    } else if (kind === 'cleave') {
      weight *= dist >= 1.8 && dist <= 3.6 ? 1.25 : 0.8;
    } else if (kind === 'overhead_slam') {
      weight *= dist >= 3.0 && dist <= 6.2 ? 1.35 : 0.7;
    } else if (kind === 'gap_closer') {
      const retreatBoost =
        ctx.retreatPressure >= ENEMY_COMBAT_TUNING.retreatPressure.triggerThreshold ? 2.6 : 1.0;
      weight *= (dist >= 5.2 ? 2.4 : 1.1) * retreatBoost;
    } else if (kind === 'sanctum_judgment') {
      // High signature priority for Exemplar when off special cooldown in mid-range!
      weight *= dist >= 3.0 && dist <= 6.2 ? 2.8 : 1.3;
    }

    weighted.push({ spec, weight });
  }

  if (weighted.length === 0) return { type: 'none' };

  // If multiple candidates exist and one was repeated >=2 times, exclude it completely so loops never lock
  const filtered =
    weighted.length > 1 && ctx.consecutiveSame >= 2
      ? weighted.filter((w) => w.spec.kind !== ctx.lastAttack)
      : weighted;
  const pool = filtered.length > 0 ? filtered : weighted;

  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  const clampedRoll = Math.max(0, Math.min(0.999999, ctx.roll));
  let cursor = clampedRoll * totalWeight;
  for (const item of pool) {
    cursor -= item.weight;
    if (cursor <= 0) {
      return { type: 'attack', spec: item.spec };
    }
  }
  return { type: 'attack', spec: pool[pool.length - 1].spec };
}

/**
 * Convenience wrapper returning an attack spec directly (for simple range/variety queries).
 */
export function selectSentinelAttack(
  variant: SentinelVariant,
  enemyPos: Vec3,
  playerPos: Vec3,
  lastAttack: EnemyAttackKind | null,
  consecutiveSame: number,
  roll: number
): SentinelAttackSpec | null {
  const dx = playerPos.x - enemyPos.x;
  const dz = playerPos.z - enemyPos.z;
  const yaw = Math.atan2(-dx, -dz);
  const res = selectSentinelCombatAction({
    variant,
    enemyPos,
    enemyYaw: yaw,
    playerPos,
    lastAttack,
    consecutiveSame,
    behindPressure: 0,
    repositionCooldown: 0,
    retreatPressure: 0,
    specialCooldown: 0,
    roll,
  });
  return res.type === 'attack' ? res.spec : null;
}

/**
 * Evaluates whether a specific attack step strikes the player.
 * Supports:
 * - Forward arc melee swings (Quick Slash, Combo steps, Cleave, Gap-Closer)
 * - Forward impact shockwave (Overhead Slam, Exemplar Combo Finisher)
 * - Hollow-ring radial AoE with safe inner eye & jump clearance (Sanctum Judgment)
 * Always enforces solid chapel wall & pillar line-of-sight!
 */
export function evaluateEnemyStepHit(
  step: AttackStepSpec,
  enemyPos: Vec3,
  attackDirX: number,
  attackDirZ: number,
  playerPos: Vec3,
  playerRadius: number
): boolean {
  if (Math.abs(playerPos.y - enemyPos.y) > step.verticalTolerance) return false;
  if (!hasLineOfSight(enemyPos, playerPos)) return false;

  const dx = playerPos.x - enemyPos.x;
  const dz = playerPos.z - enemyPos.z;
  const dist = Math.hypot(dx, dz);

  // Hollow-ring special attack (Sanctum Judgment): safe INSIDE innerSafeRadius AND outside hitRange!
  if (step.innerSafeRadius > 0) {
    const innerEdge = step.innerSafeRadius - playerRadius * 0.25;
    const outerEdge = step.hitRange + playerRadius * 0.35;
    return dist >= innerEdge && dist <= outerEdge;
  }

  // Circular shockwave impact centered 1.65m ahead of the Sentinel's blade drop
  if (step.impactShockRadius > 0) {
    const impactX = enemyPos.x + attackDirX * 1.65;
    const impactZ = enemyPos.z + attackDirZ * 1.65;
    const impactDist = Math.hypot(playerPos.x - impactX, playerPos.z - impactZ);
    if (impactDist <= step.impactShockRadius + playerRadius * 0.45) {
      return true;
    }
  }

  if (dist > step.hitRange + playerRadius * 0.38) return false;
  if (dist < 0.001) return true;

  const dot = (dx / dist) * attackDirX + (dz / dist) * attackDirZ;
  return dot >= step.hitArcCos;
}

/**
 * Backward-compatible single-step evaluator (evaluates step 0 of a SentinelAttackSpec).
 */
export function evaluateEnemyMeleeHit(
  attack: SentinelAttackSpec,
  enemyPos: Vec3,
  attackDirX: number,
  attackDirZ: number,
  playerPos: Vec3,
  playerRadius: number
): boolean {
  return evaluateEnemyStepHit(
    attack.steps[0],
    enemyPos,
    attackDirX,
    attackDirZ,
    playerPos,
    playerRadius
  );
}

export interface StaggerState {
  poise: number;
  staggerImmuneTimer: number;
}

/**
 * Applies poise damage and determines whether a Sentinel should stagger,
 * preventing infinite stagger-lock via poise threshold + post-stagger immunity window.
 */
export function applyEnemyPoiseDamage(
  state: StaggerState,
  variant: SentinelVariant,
  poiseDamage: number,
  isInActiveAttack: boolean
): { staggered: boolean } {
  const cfg = SENTINEL_VARIANTS[variant];
  if (isInActiveAttack || state.staggerImmuneTimer > 0) {
    return { staggered: false };
  }

  state.poise -= poiseDamage;
  if (state.poise <= 0) {
    state.poise = cfg.maxPoise;
    state.staggerImmuneTimer = cfg.staggerImmunityDuration;
    return { staggered: true };
  }
  return { staggered: false };
}

/**
 * Computes a local-space hit direction relative to the Sentinel's facing yaw
 * so directional hit reactions lean naturally away from the incoming strike!
 */
export function computeLocalHitDirection(
  enemyYaw: number,
  enemyX: number,
  enemyZ: number,
  attackerX: number,
  attackerZ: number
): { frontBack: number; leftRight: number } {
  const dx = attackerX - enemyX;
  const dz = attackerZ - enemyZ;
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;

  const fwdX = -Math.sin(enemyYaw);
  const fwdZ = -Math.cos(enemyYaw);
  const rightX = Math.cos(enemyYaw);
  const rightZ = -Math.sin(enemyYaw);

  return {
    frontBack: nx * fwdX + nz * fwdZ,
    leftRight: nx * rightX + nz * rightZ,
  };
}

// ============================================================================
// ASH STALKER — Fast Melee Flanker AI (reuses shared nav, LOS, hit & poise)
// ============================================================================

export interface StalkerDecisionContext {
  enemyPos: Vec3;
  enemyYaw: number;
  playerPos: Vec3;
  lastAttack: EnemyAttackKind | null;
  consecutiveSame: number;
  playerInRecovery: boolean;
  orbitTimer: number;
  repositionCooldown: number;
  roll: number;
}

/**
 * Ash Stalker decision-making:
 * - Exploits player attack/cast recovery windows with immediate pounce or dagger combo.
 * - Forces a decisive commit if orbitTimer exceeds maxOrbitSeconds (never permanently passive).
 * - Uses occasional non-damaging evasive reposition when too crowded and off cooldown.
 * - Strictly requires LOS and valid elevation.
 */
export function selectAshStalkerAction(ctx: StalkerDecisionContext): SentinelCombatDecision {
  const cfg = SENTINEL_VARIANTS.ash_stalker;
  const dx = ctx.playerPos.x - ctx.enemyPos.x;
  const dz = ctx.playerPos.z - ctx.enemyPos.z;
  const dist = Math.hypot(dx, dz);
  if (Math.abs(ctx.playerPos.y - ctx.enemyPos.y) > 2.2) return { type: 'none' };
  if (!hasLineOfSight(ctx.enemyPos, ctx.playerPos)) return { type: 'none' };

  const weighted: Array<{ spec: SentinelAttackSpec; weight: number }> = [];
  for (const kind of cfg.availableAttacks) {
    const spec = cfg.attacks[kind];
    if (!spec) continue;
    if (dist < spec.minRange || dist > spec.maxRange) continue;

    let weight = 1.0;
    if (ctx.lastAttack === kind) {
      weight *= ctx.consecutiveSame >= 2 ? 0.1 : 0.42;
    }

    if (kind === 'stalker_quick_slash') {
      weight *= dist <= 2.3 ? 1.55 : 0.85;
    } else if (kind === 'stalker_dagger_combo') {
      weight *= dist <= 3.15 ? 1.85 : 1.1;
      if (ctx.playerInRecovery) {
        weight *= ENEMY_COMBAT_TUNING.stalker.recoveryExploitWeightBoost;
      }
    } else if (kind === 'stalker_pounce') {
      weight *= dist >= 4.4 ? 2.4 : 1.15;
      if (ctx.playerInRecovery || ctx.orbitTimer >= ENEMY_COMBAT_TUNING.stalker.maxOrbitSeconds) {
        weight *= ENEMY_COMBAT_TUNING.stalker.recoveryExploitWeightBoost;
      }
    }

    weighted.push({ spec, weight });
  }

  if (weighted.length === 0) return { type: 'none' };

  const filtered =
    weighted.length > 1 && ctx.consecutiveSame >= 2
      ? weighted.filter((w) => w.spec.kind !== ctx.lastAttack)
      : weighted;
  const pool = filtered.length > 0 ? filtered : weighted;

  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  const clampedRoll = Math.max(0, Math.min(0.999999, ctx.roll));
  let cursor = clampedRoll * totalWeight;
  for (const item of pool) {
    cursor -= item.weight;
    if (cursor <= 0) {
      return { type: 'attack', spec: item.spec };
    }
  }
  return { type: 'attack', spec: pool[pool.length - 1].spec };
}

/**
 * Evaluates whether the Ash Stalker performs an imperfect reactive evasive dodge when
 * the player attacks or casts nearby. Strictly gated by cooldown, state (never cancels
 * recovery/stagger/attack!), and probability < 1 so players can always outplay and punish it.
 */
export function tryStalkerReactiveEvade(
  aiState: string,
  distToPlayer: number,
  repositionCooldown: number,
  playerThreateningClose: boolean,
  roll: number
): boolean {
  if (!playerThreateningClose) return false;
  if (repositionCooldown > 0) return false;
  if (distToPlayer > 4.2) return false;
  if (aiState !== 'pursue' && aiState !== 'strafe' && aiState !== 'idle') return false;
  return roll < ENEMY_COMBAT_TUNING.stalker.reactiveEvadeChance;
}

/**
 * Computes a wide curved flanking target for the Ash Stalker so it circles around the
 * player's side/blind spot instead of charging straight down the nose like a Sentinel.
 */
export function computeStalkerFlankGoal(
  enemyPos: Vec3,
  playerPos: Vec3,
  playerForwardX: number,
  playerForwardZ: number,
  allyPos: Vec3 | null,
  strafeDir: number,
  closingIn: boolean
): Vec3 {
  const orbitDist = closingIn
    ? 2.65
    : ENEMY_COMBAT_TUNING.stalker.flankOrbitDist;

  let targetAngle: number;
  if (allyPos) {
    // Take the opposite side of the player from an allied Sentinel for dynamic pincer flanking
    const ax = allyPos.x - playerPos.x;
    const az = allyPos.z - playerPos.z;
    targetAngle = Math.atan2(az, ax) + strafeDir * 2.15;
  } else {
    // Aim for the player's side-rear (~125 deg off player facing) instead of nose-on!
    const playerFaceAng = Math.atan2(playerForwardZ, playerForwardX);
    targetAngle = playerFaceAng + strafeDir * 2.18;
  }

  const gx = playerPos.x + Math.cos(targetAngle) * orbitDist;
  const gz = playerPos.z + Math.sin(targetAngle) * orbitDist;
  const floorY = groundHeightAt(gx, gz, playerPos.y + 0.25);
  if (floorY !== null && !isBlockedByCollider(gx, floorY, gz, 0.72)) {
    return { x: gx, y: floorY, z: gz };
  }

  // Fallback to mirror flank if primary side is blocked by a pillar/wall
  const mirrorAngle = targetAngle - strafeDir * 2.4;
  const mx = playerPos.x + Math.cos(mirrorAngle) * orbitDist;
  const mz = playerPos.z + Math.sin(mirrorAngle) * orbitDist;
  const mFloor = groundHeightAt(mx, mz, playerPos.y + 0.25);
  if (mFloor !== null && !isBlockedByCollider(mx, mFloor, mz, 0.72)) {
    return { x: mx, y: mFloor, z: mz };
  }

  return playerPos;
}

// ============================================================================
// VOID ACOLYTE — Ranged Spellcaster & Area-Denial AI
// ============================================================================

export interface AcolyteDecisionContext {
  enemyPos: Vec3;
  playerPos: Vec3;
  lastAttack: EnemyAttackKind | null;
  consecutiveSame: number;
  sigilCooldown: number;
  pulseCooldown: number;
  activeSigilCount: number;
  /** True when a melee ally is actively telegraphing/swinging close to the player (fairness guard!) */
  meleeAllyThreateningPlayer: boolean;
  /** How long the Acolyte has been retreating continuously (prevents endless fleeing!) */
  retreatTimer: number;
  roll: number;
}

/**
 * Void Acolyte decision-making:
 * - Never shoots through solid chapel walls or pillars (`hasLineOfSight` strictly enforced).
 * - At close range (`<= panicCloseDist`): fires emergency `void_pulse` if off cooldown;
 *   if pulse is on cooldown and retreat cap is hit, commits a quick `void_bolt` rather than endlessly fleeing.
 * - At mid/long range: alternates `void_bolt` and `abyssal_sigil` (max 1 active sigil per Acolyte,
 *   and defers `abyssal_sigil` when a melee ally is actively swinging right on top of the player
 *   so mixed encounters never create unavoidable stacked hits!).
 */
export function selectVoidAcolyteAction(ctx: AcolyteDecisionContext): SentinelCombatDecision {
  const cfg = SENTINEL_VARIANTS.void_acolyte;
  const dx = ctx.playerPos.x - ctx.enemyPos.x;
  const dz = ctx.playerPos.z - ctx.enemyPos.z;
  const dist = Math.hypot(dx, dz);

  if (Math.abs(ctx.playerPos.y - ctx.enemyPos.y) > 3.0) return { type: 'none' };
  if (!hasLineOfSight(ctx.enemyPos, ctx.playerPos)) return { type: 'none' };

  // Close-range defensive check
  if (dist <= ENEMY_COMBAT_TUNING.acolyte.panicCloseDist) {
    if (ctx.pulseCooldown <= 0 && cfg.attacks.void_pulse) {
      return { type: 'attack', spec: cfg.attacks.void_pulse };
    }
    // If cornered or reached max retreat time, cast emergency bolt instead of endlessly fleeing!
    if (
      ctx.retreatTimer >= ENEMY_COMBAT_TUNING.acolyte.maxConsecutiveRetreatSeconds &&
      cfg.attacks.void_bolt
    ) {
      return { type: 'attack', spec: cfg.attacks.void_bolt };
    }
    return { type: 'none' };
  }

  const weighted: Array<{ spec: SentinelAttackSpec; weight: number }> = [];

  const boltSpec = cfg.attacks.void_bolt;
  if (boltSpec && dist >= boltSpec.minRange && dist <= boltSpec.maxRange) {
    let w = 1.4;
    if (ctx.lastAttack === 'void_bolt' && ctx.consecutiveSame >= 2) w *= 0.35;
    weighted.push({ spec: boltSpec, weight: w });
  }

  const sigilSpec = cfg.attacks.abyssal_sigil;
  const canCastSigil =
    sigilSpec &&
    dist >= sigilSpec.minRange &&
    dist <= sigilSpec.maxRange &&
    ctx.sigilCooldown <= 0 &&
    ctx.activeSigilCount === 0 &&
    !ctx.meleeAllyThreateningPlayer;

  if (canCastSigil && sigilSpec) {
    let w = ctx.lastAttack === 'void_bolt' ? 2.2 : 1.35;
    if (ctx.lastAttack === 'abyssal_sigil') w *= 0.25;
    weighted.push({ spec: sigilSpec, weight: w });
  }

  if (weighted.length === 0) return { type: 'none' };

  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  const clampedRoll = Math.max(0, Math.min(0.999999, ctx.roll));
  let cursor = clampedRoll * totalWeight;
  for (const item of weighted) {
    cursor -= item.weight;
    if (cursor <= 0) {
      return { type: 'attack', spec: item.spec };
    }
  }
  return { type: 'attack', spec: weighted[weighted.length - 1].spec };
}

/**
 * Computes the Void Acolyte's tactical movement goal:
 * - If LOS is obstructed by a pillar/wall, sidesteps laterally to open a clean casting sightline.
 * - If player rushes inside `idealMinDist` and retreatTimer < cap, backs diagonally toward ideal range
 *   (choosing walkable open lanes instead of backing blindly into walls/abyss).
 * - If too far (`> idealMaxDist`), advances smoothly into casting range.
 * - Otherwise drifts laterally along the perimeter so it isn't a stationary turret.
 */
export function computeAcolytePositionGoal(
  enemyPos: Vec3,
  playerPos: Vec3,
  strafeDir: number,
  hasLos: boolean,
  retreatTimer: number
): { goal: Vec3; mode: 'advance' | 'retreat' | 'strafe' | 'seek_los' } {
  const dx = playerPos.x - enemyPos.x;
  const dz = playerPos.z - enemyPos.z;
  const dist = Math.hypot(dx, dz) || 1;
  const nx = dx / dist;
  const nz = dz / dist;
  const tangX = -nz * strafeDir;
  const tangZ = nx * strafeDir;

  // 1. Blocked by pillar/wall -> step laterally toward open firing lane
  if (!hasLos) {
    const candidateA = {
      x: enemyPos.x + tangX * 3.4 + nx * 1.4,
      y: enemyPos.y,
      z: enemyPos.z + tangZ * 3.4 + nz * 1.4,
    };
    const fyA = groundHeightAt(candidateA.x, candidateA.z, enemyPos.y + 0.25);
    if (fyA !== null && !isBlockedByCollider(candidateA.x, fyA, candidateA.z, 0.7)) {
      return { goal: { x: candidateA.x, y: fyA, z: candidateA.z }, mode: 'seek_los' };
    }
    return { goal: playerPos, mode: 'seek_los' };
  }

  // 2. Player approaching too close -> bounded tactical retreat (never endlessly flees!)
  if (
    dist < ENEMY_COMBAT_TUNING.acolyte.idealMinDist &&
    retreatTimer < ENEMY_COMBAT_TUNING.acolyte.maxConsecutiveRetreatSeconds
  ) {
    const awayAngles = [0, 0.55 * strafeDir, -0.55 * strafeDir, 1.1 * strafeDir, -1.1 * strafeDir];
    const baseAway = Math.atan2(-nz, -nx);
    for (const off of awayAngles) {
      const ang = baseAway + off;
      const gx = enemyPos.x + Math.cos(ang) * 4.2;
      const gz = enemyPos.z + Math.sin(ang) * 4.2;
      const fy = groundHeightAt(gx, gz, enemyPos.y + 0.25);
      if (fy !== null && !isBlockedByCollider(gx, fy, gz, 0.72)) {
        return { goal: { x: gx, y: fy, z: gz }, mode: 'retreat' };
      }
    }
    // Cornered against wall -> strafe laterally and prepare to fight!
    return {
      goal: { x: enemyPos.x + tangX * 3.0, y: enemyPos.y, z: enemyPos.z + tangZ * 3.0 },
      mode: 'strafe',
    };
  }

  // 3. Too far -> advance into casting band
  if (dist > ENEMY_COMBAT_TUNING.acolyte.idealMaxDist) {
    return { goal: playerPos, mode: 'advance' };
  }

  // 4. Ideal casting range -> controlled lateral drift
  const driftX = enemyPos.x + tangX * 3.2;
  const driftZ = enemyPos.z + tangZ * 3.2;
  const fyD = groundHeightAt(driftX, driftZ, enemyPos.y + 0.25);
  if (fyD !== null && !isBlockedByCollider(driftX, fyD, driftZ, 0.7)) {
    return { goal: { x: driftX, y: fyD, z: driftZ }, mode: 'strafe' };
  }
  return {
    goal: { x: enemyPos.x - tangX * 3.2, y: enemyPos.y, z: enemyPos.z - tangZ * 3.2 },
    mode: 'strafe',
  };
}

/**
 * Picks a valid walkable ground target for the Void Acolyte's Abyssal Sigil (modestly led
 * along player motion, guaranteed to land on walkable chapel stone with escape routes around it).
 */
export function computeAbyssalSigilTarget(
  enemyPos: Vec3,
  playerPos: Vec3,
  playerVx: number,
  playerVz: number
): Vec3 {
  const pred = computePredictedAimPoint(enemyPos, playerPos, playerVx, playerVz, 'void_acolyte');
  const floorY = groundHeightAt(pred.x, pred.z, playerPos.y + 0.25);
  if (floorY !== null && !isBlockedByCollider(pred.x, floorY, pred.z, 0.6)) {
    return { x: pred.x, y: floorY, z: pred.z };
  }
  const fallbackY = groundHeightAt(playerPos.x, playerPos.z, playerPos.y + 0.25) ?? playerPos.y;
  return { x: playerPos.x, y: fallbackY, z: playerPos.z };
}

/**
 * Evaluates whether a detonating Abyssal Sigil ground hazard hits the player.
 * Fair counterplay: walking/dashing/Blinking outside `radius` OR jumping above `verticalTolerance` avoids it!
 */
export function evaluateAbyssalSigilHit(
  sigilPos: Vec3,
  sigilRadius: number,
  playerPos: Vec3,
  playerRadius: number
): boolean {
  if (Math.abs(playerPos.y - sigilPos.y) > ENEMY_COMBAT_TUNING.acolyte.sigilVerticalTolerance) {
    return false;
  }
  const dist = Math.hypot(playerPos.x - sigilPos.x, playerPos.z - sigilPos.z);
  return dist <= sigilRadius + playerRadius * 0.35;
}

// ============================================================================
// MIXED ENCOUNTER CHALLENGES (Replayable Optional Mode — Preserves Main Waves!)
// ============================================================================

export interface MixedSpawnMember {
  variant: EnemyVariant;
  x: number;
  z: number;
  yaw: number;
  strafeDir: number;
  initialCooldown: number;
}

export interface MixedChallengeSpec {
  id: MixedChallengeId;
  code: 'A' | 'B' | 'C' | 'D';
  title: string;
  rosterLabel: string;
  subtitle: string;
  playerSpawn: Vec3;
  spawns: MixedSpawnMember[];
}

export const MIXED_CHALLENGES: Record<MixedChallengeId, MixedChallengeSpec> = {
  challenge_a: {
    id: 'challenge_a',
    code: 'A',
    title: 'Trial A · Blade & Shadow',
    rosterLabel: 'Sentinel + Ash Stalker',
    subtitle: 'Anchor the Sentinel while cutting off the Ash Stalker flanker',
    playerSpawn: { x: 0, y: 0, z: 7.4 },
    spawns: [
      { variant: 'sentinel', x: -3.8, z: -3.5, yaw: Math.PI * 0.85, strafeDir: 1, initialCooldown: 0.45 },
      { variant: 'ash_stalker', x: 5.2, z: -2.2, yaw: -Math.PI * 0.82, strafeDir: -1, initialCooldown: 0.72 },
    ],
  },
  challenge_b: {
    id: 'challenge_b',
    code: 'B',
    title: 'Trial B · Stone & Abyss',
    rosterLabel: 'Sentinel + Void Acolyte',
    subtitle: 'Use chapel pillars against Void Bolts while breaking the Sentinel',
    playerSpawn: { x: 0, y: 0, z: 7.4 },
    spawns: [
      { variant: 'sentinel', x: -2.4, z: -2.2, yaw: Math.PI * 0.9, strafeDir: 1, initialCooldown: 0.42 },
      { variant: 'void_acolyte', x: 4.8, z: -9.8, yaw: -Math.PI * 0.88, strafeDir: -1, initialCooldown: 0.95 },
    ],
  },
  challenge_c: {
    id: 'challenge_c',
    code: 'C',
    title: 'Trial C · Fang & Ritual',
    rosterLabel: 'Ash Stalker + Void Acolyte',
    subtitle: 'Evade Abyssal Sigils and punish the Stalker pounce to reach the Acolyte',
    playerSpawn: { x: 0, y: 0, z: 7.4 },
    spawns: [
      { variant: 'ash_stalker', x: -4.8, z: -2.4, yaw: Math.PI * 0.82, strafeDir: 1, initialCooldown: 0.48 },
      { variant: 'void_acolyte', x: 4.6, z: -9.6, yaw: -Math.PI * 0.88, strafeDir: -1, initialCooldown: 0.92 },
    ],
  },
  challenge_d: {
    id: 'challenge_d',
    code: 'D',
    title: 'Trial D · Chapel Gauntlet',
    rosterLabel: 'Sentinel + Stalker + Acolyte',
    subtitle: 'Three distinct roles collide across the Shattered Crossing',
    playerSpawn: { x: 0, y: 0, z: 7.4 },
    spawns: [
      { variant: 'sentinel', x: -4.6, z: -3.2, yaw: Math.PI * 0.84, strafeDir: 1, initialCooldown: 0.45 },
      { variant: 'ash_stalker', x: 5.4, z: -2.4, yaw: -Math.PI * 0.82, strafeDir: -1, initialCooldown: 0.85 },
      { variant: 'void_acolyte', x: 0.0, z: -11.4, yaw: Math.PI, strafeDir: 1, initialCooldown: 1.25 },
    ],
  },
};

export const MIXED_CHALLENGE_ORDER: readonly MixedChallengeId[] = [
  'challenge_a',
  'challenge_b',
  'challenge_c',
  'challenge_d',
];

// ============================================================================
// M7 CONTROLLED COMBAT TEST ARENA (Isolated Archetypes + Full 4-Enemy Gauntlet)
// ============================================================================

export interface TestArenaSpec {
  id: TestArenaId;
  shortLabel: string;
  title: string;
  rosterLabel: string;
  subtitle: string;
  playerSpawn: Vec3;
  spawns: MixedSpawnMember[];
}

export const TEST_ARENA_PRESETS: Record<TestArenaId, TestArenaSpec> = {
  arena_all: {
    id: 'arena_all',
    shortLabel: 'All 4',
    title: 'Combat Arena · Full Roster',
    rosterLabel: 'Stalker + Sentinel + Acolyte + Exemplar',
    subtitle: 'Validate targeting, dodging, readability, and balance across all 4 enemy roles',
    playerSpawn: { x: 0, y: 0, z: 7.6 },
    spawns: [
      { variant: 'ash_stalker', x: -5.6, z: -1.8, yaw: Math.PI * 0.8, strafeDir: 1, initialCooldown: 0.55 },
      { variant: 'sentinel', x: 5.5, z: -2.2, yaw: -Math.PI * 0.82, strafeDir: -1, initialCooldown: 0.72 },
      { variant: 'exemplar', x: 1.85, z: -6.2, yaw: Math.PI * 0.94, strafeDir: 1, initialCooldown: 1.05 },
      { variant: 'void_acolyte', x: -2.35, z: -11.4, yaw: Math.PI * 1.05, strafeDir: -1, initialCooldown: 1.35 },
    ],
  },
  arena_stalker: {
    id: 'arena_stalker',
    shortLabel: 'Stalker',
    title: 'Combat Arena · Ash Stalker',
    rosterLabel: '1× Ash Stalker',
    subtitle: 'Isolated duel — validate fast flanker tracking, pounce evade, and dagger combos',
    playerSpawn: { x: 0, y: 0, z: 6.4 },
    spawns: [
      { variant: 'ash_stalker', x: 0.0, z: -2.0, yaw: Math.PI, strafeDir: 1, initialCooldown: 0.45 },
    ],
  },
  arena_sentinel: {
    id: 'arena_sentinel',
    shortLabel: 'Sentinel',
    title: 'Combat Arena · Chapel Sentinel',
    rosterLabel: '1× Chapel Sentinel',
    subtitle: 'Isolated duel — validate poise break, 2-hit dodges, and Spectral Mark bursts',
    playerSpawn: { x: 0, y: 0, z: 6.4 },
    spawns: [
      { variant: 'sentinel', x: 0.0, z: -2.2, yaw: Math.PI, strafeDir: 1, initialCooldown: 0.45 },
    ],
  },
  arena_acolyte: {
    id: 'arena_acolyte',
    shortLabel: 'Acolyte',
    title: 'Combat Arena · Void Acolyte',
    rosterLabel: '1× Void Acolyte',
    subtitle: 'Isolated duel — validate Spectral Fan range, Shadow Blink gap-close, and sigil dodges',
    playerSpawn: { x: 0, y: 0, z: 6.8 },
    spawns: [
      { variant: 'void_acolyte', x: 0.0, z: -6.8, yaw: Math.PI, strafeDir: 1, initialCooldown: 0.65 },
    ],
  },
  arena_exemplar: {
    id: 'arena_exemplar',
    shortLabel: 'Exemplar',
    title: 'Combat Arena · Sanctum Exemplar',
    rosterLabel: '1× Sanctum Exemplar',
    subtitle: 'Isolated elite duel — validate Exemplar durability, poise resistance, and punish windows',
    playerSpawn: { x: 0, y: 0, z: 6.4 },
    spawns: [
      { variant: 'exemplar', x: 0.0, z: -2.0, yaw: Math.PI, strafeDir: 1, initialCooldown: 0.55 },
    ],
  },
};

export const TEST_ARENA_ORDER: readonly TestArenaId[] = [
  'arena_all',
  'arena_stalker',
  'arena_sentinel',
  'arena_acolyte',
  'arena_exemplar',
];

// ============================================================================
// M7.5A URBAN SUPERNATURAL PROTOTYPE (Isolated Underground Parking Garage)
// ============================================================================

export const URBAN_PROTOTYPE_PRESET = {
  id: 'urban_garage' as const,
  shortLabel: 'Urban Test',
  code: 'Urban B2',
  title: 'Urban Test · Sector B2 Garage',
  rosterLabel: '1× Ash Stalker · Underground Parking Prototype',
  subtitle: 'Level B2 Underground Parking — Urban Supernatural visual prototype',
  playerSpawn: { ...URBAN_GARAGE_SPAWN.playerSpawn },
  spawns: [
    {
      variant: 'ash_stalker' as EnemyVariant,
      x: URBAN_GARAGE_SPAWN.stalkerSpawn.x,
      z: URBAN_GARAGE_SPAWN.stalkerSpawn.z,
      yaw: URBAN_GARAGE_SPAWN.stalkerSpawn.yaw,
      strafeDir: 1,
      initialCooldown: 0.65,
    },
  ],
};

export const URBAN_SUBWAY_PRESET = {
  id: 'urban_subway' as const,
  shortLabel: 'Line 04 Subway',
  code: 'Line 04',
  title: 'Line 04 · Anomaly Subway Platform',
  rosterLabel: 'Hollow + Warden + Fractured · Line 04 Transit',
  subtitle: 'Derailed metro concourse — neutralize the containment breach squad',
  playerSpawn: { ...URBAN_SUBWAY_SPAWN.playerSpawn },
  spawns: [
    { variant: 'hollow' as EnemyVariant, x: -3.8, z: -2.0, yaw: Math.PI * 0.85, strafeDir: 1, initialCooldown: 0.45 },
    { variant: 'warden' as EnemyVariant, x: 3.4, z: -3.8, yaw: -Math.PI * 0.86, strafeDir: -1, initialCooldown: 0.72 },
    { variant: 'fractured' as EnemyVariant, x: -1.4, z: -9.2, yaw: Math.PI, strafeDir: 1, initialCooldown: 1.05 },
  ],
};

export const URBAN_ROOFTOP_PRESET = {
  id: 'urban_rooftop' as const,
  shortLabel: 'Spire 404 Boss',
  code: 'Spire 404',
  title: 'Spire 404 · Rooftop Anomaly Overlook',
  rosterLabel: 'The Fractured Prime (Boss) + 2× The Hollow',
  subtitle: 'Rain-slicked skyscraper helipad beneath the Fracture Sky Rift',
  playerSpawn: { ...URBAN_ROOFTOP_SPAWN.playerSpawn },
  spawns: [
    {
      variant: 'fractured_boss' as EnemyVariant,
      x: URBAN_ROOFTOP_SPAWN.bossSpawn.x,
      z: URBAN_ROOFTOP_SPAWN.bossSpawn.z,
      yaw: URBAN_ROOFTOP_SPAWN.bossSpawn.yaw,
      strafeDir: 1,
      initialCooldown: 0.65,
    },
    { variant: 'hollow' as EnemyVariant, x: -5.2, z: -2.4, yaw: Math.PI * 0.82, strafeDir: 1, initialCooldown: 1.05 },
    { variant: 'hollow' as EnemyVariant, x: 5.2, z: -2.4, yaw: -Math.PI * 0.82, strafeDir: -1, initialCooldown: 1.35 },
  ],
};

export const ANOMALY_RUN_PRESET = {
  id: 'anomaly_run' as const,
  shortLabel: 'Anomaly Run',
  code: 'Anomaly Zone',
  title: 'Sector B2 · Chamber 1/5',
  rosterLabel: '5-Chamber Urban Roguelite Run · Boons & Dual Doors',
  subtitle: 'Clear Sector B2 -> Line 04 Subway -> Spire 404 Rooftop Boss',
  playerSpawn: { ...URBAN_GARAGE_SPAWN.playerSpawn },
  spawns: [
    { variant: 'hollow' as EnemyVariant, x: -3.2, z: -2.4, yaw: Math.PI * 0.9, strafeDir: 1, initialCooldown: 0.45 },
    { variant: 'hollow' as EnemyVariant, x: 3.4, z: -3.2, yaw: -Math.PI * 0.88, strafeDir: -1, initialCooldown: 0.72 },
  ],
};

export function isArenaModeId(value: string | null): value is ArenaModeId {
  return (
    value !== null &&
    (value in MIXED_CHALLENGES ||
      value in TEST_ARENA_PRESETS ||
      value === 'urban_garage' ||
      value === 'urban_subway' ||
      value === 'urban_rooftop' ||
      value === 'anomaly_run' ||
      isNewUrbanChamberId(value))
  );
}

export function getArenaModeSpec(id: ArenaModeId): {
  id: ArenaModeId;
  code: string;
  title: string;
  rosterLabel: string;
  subtitle: string;
  playerSpawn: Vec3;
  spawns: MixedSpawnMember[];
} {
  if (id === 'urban_garage') {
    return URBAN_PROTOTYPE_PRESET;
  }
  if (id === 'urban_subway') {
    return URBAN_SUBWAY_PRESET;
  }
  if (id === 'urban_rooftop') {
    return URBAN_ROOFTOP_PRESET;
  }
  if (id === 'anomaly_run') {
    return ANOMALY_RUN_PRESET;
  }
  if (isNewUrbanChamberId(id)) {
    const phys = NEW_URBAN_CHAMBERS_PHYSICS[id];
    const meta = CHAMBER_CATALOG[id];
    const sp = phys.enemySpawnPoints;
    const defaultRoster: EnemyVariant[] =
      id === 'office_floor'
        ? ['architect']
        : id === 'electrical_substation'
        ? ['devourer']
        : id === 'loading_dock'
        ? ['bulwark', 'whisper', 'revenant']
        : id === 'railway_platform'
        ? ['bulwark', 'conduit', 'revenant']
        : ['revenant', 'whisper', 'conduit'];
    return {
      id,
      code: meta.sectorCode,
      title: meta.name,
      rosterLabel: defaultRoster.map((v) => SENTINEL_VARIANTS[v].displayName).join(' + '),
      subtitle: meta.subtitle,
      playerSpawn: { ...phys.playerSpawn },
      spawns: defaultRoster.map((variant, idx) => {
        const pt = sp[idx % sp.length];
        return {
          variant,
          x: pt.x,
          z: pt.z,
          yaw: Math.PI,
          strafeDir: idx % 2 === 0 ? 1 : -1,
          initialCooldown: 0.45 + idx * 0.25,
        };
      }),
    };
  }
  if (id in MIXED_CHALLENGES) {
    const ch = MIXED_CHALLENGES[id as MixedChallengeId];
    return { ...ch, code: `Trial ${ch.code}` };
  }
  const arena = TEST_ARENA_PRESETS[id as TestArenaId];
  return { ...arena, code: arena.shortLabel };
}


