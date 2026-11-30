import { DARK_MYTHIC_HEX, DARK_MYTHIC_INT } from './palette';
import {
  clearAllFractureMarks,
  createInitialWeaponHeatState,
  resetWeaponHeatState,
  type FractureMarkMap,
  type WeaponHeatState,
} from './arsenalMechanics';
import type { AttackPhase, CombatForm, EnemyAIState, EnemyArchetype, Vec3, WeaponId } from './types';
import {
  DEFAULT_WEAPON_ID,
  WEAPON_CATALOG,
  evaluateRuptureCharge,
  getWeaponComboSpec,
  getWeaponDashStrikeSpec,
  getWeaponDefinition,
  isTargetInDirectionalShockwave,
  type RuptureEvaluation,
  type WeaponAttackSpec,
} from './weapons';

export interface WeaponKitMeta {
  id: WeaponId;
  name: string;
  subtitle: string;
  accentHex: string;
  accentInt: number;
  basicName: string;
  specialName: string;
  blinkName: string;
  dashName: string;
}

export const WEAPON_KITS: Record<WeaponId, WeaponKitMeta> = {
  spectral_daggers: {
    id: 'spectral_daggers',
    name: WEAPON_CATALOG.spectral_daggers.name,
    subtitle: WEAPON_CATALOG.spectral_daggers.subtitle,
    accentHex: WEAPON_CATALOG.spectral_daggers.accentHex,
    accentInt: WEAPON_CATALOG.spectral_daggers.accentInt,
    basicName: WEAPON_CATALOG.spectral_daggers.mechanics.basicName,
    specialName: WEAPON_CATALOG.spectral_daggers.mechanics.specialName,
    blinkName: WEAPON_CATALOG.spectral_daggers.mechanics.blinkName,
    dashName: WEAPON_CATALOG.spectral_daggers.mechanics.dashName,
  },
  phase_blade: {
    id: 'phase_blade',
    name: WEAPON_CATALOG.phase_blade.name,
    subtitle: WEAPON_CATALOG.phase_blade.subtitle,
    accentHex: WEAPON_CATALOG.phase_blade.accentHex,
    accentInt: WEAPON_CATALOG.phase_blade.accentInt,
    basicName: WEAPON_CATALOG.phase_blade.mechanics.basicName,
    specialName: WEAPON_CATALOG.phase_blade.mechanics.specialName,
    blinkName: WEAPON_CATALOG.phase_blade.mechanics.blinkName,
    dashName: WEAPON_CATALOG.phase_blade.mechanics.dashName,
  },
  void_bow: {
    id: 'void_bow',
    name: WEAPON_CATALOG.void_bow.name,
    subtitle: WEAPON_CATALOG.void_bow.subtitle,
    accentHex: WEAPON_CATALOG.void_bow.accentHex,
    accentInt: WEAPON_CATALOG.void_bow.accentInt,
    basicName: WEAPON_CATALOG.void_bow.mechanics.basicName,
    specialName: WEAPON_CATALOG.void_bow.mechanics.specialName,
    blinkName: WEAPON_CATALOG.void_bow.mechanics.blinkName,
    dashName: WEAPON_CATALOG.void_bow.mechanics.dashName,
  },
  resonance_staff: {
    id: 'resonance_staff',
    name: WEAPON_CATALOG.resonance_staff.name,
    subtitle: WEAPON_CATALOG.resonance_staff.subtitle,
    accentHex: WEAPON_CATALOG.resonance_staff.accentHex,
    accentInt: WEAPON_CATALOG.resonance_staff.accentInt,
    basicName: WEAPON_CATALOG.resonance_staff.mechanics.basicName,
    specialName: WEAPON_CATALOG.resonance_staff.mechanics.specialName,
    blinkName: WEAPON_CATALOG.resonance_staff.mechanics.blinkName,
    dashName: WEAPON_CATALOG.resonance_staff.mechanics.dashName,
  },
  gravebreaker: {
    id: 'gravebreaker',
    name: WEAPON_CATALOG.gravebreaker.name,
    subtitle: WEAPON_CATALOG.gravebreaker.subtitle,
    accentHex: WEAPON_CATALOG.gravebreaker.accentHex,
    accentInt: WEAPON_CATALOG.gravebreaker.accentInt,
    basicName: WEAPON_CATALOG.gravebreaker.mechanics.basicName,
    specialName: WEAPON_CATALOG.gravebreaker.mechanics.specialName,
    blinkName: WEAPON_CATALOG.gravebreaker.mechanics.blinkName,
    dashName: WEAPON_CATALOG.gravebreaker.mechanics.dashName,
  },
  void_reapers: {
    id: 'void_reapers',
    name: WEAPON_CATALOG.void_reapers.name,
    subtitle: WEAPON_CATALOG.void_reapers.subtitle,
    accentHex: WEAPON_CATALOG.void_reapers.accentHex,
    accentInt: WEAPON_CATALOG.void_reapers.accentInt,
    basicName: WEAPON_CATALOG.void_reapers.mechanics.basicName,
    specialName: WEAPON_CATALOG.void_reapers.mechanics.specialName,
    blinkName: WEAPON_CATALOG.void_reapers.mechanics.blinkName,
    dashName: WEAPON_CATALOG.void_reapers.mechanics.dashName,
  },
  rift_scythe: {
    id: 'rift_scythe',
    name: WEAPON_CATALOG.rift_scythe.name,
    subtitle: WEAPON_CATALOG.rift_scythe.subtitle,
    accentHex: WEAPON_CATALOG.rift_scythe.accentHex,
    accentInt: WEAPON_CATALOG.rift_scythe.accentInt,
    basicName: WEAPON_CATALOG.rift_scythe.mechanics.basicName,
    specialName: WEAPON_CATALOG.rift_scythe.mechanics.specialName,
    blinkName: WEAPON_CATALOG.rift_scythe.mechanics.blinkName,
    dashName: WEAPON_CATALOG.rift_scythe.mechanics.dashName,
  },
};

export interface CombatFormMeta {
  id: CombatForm;
  name: string;
  title: string;
  accentHex: string;
  accentInt: number;
  unlocked: boolean;
  primaryName: string;
  secondaryName: string;
  specialName: string;
}

/**
 * Legacy form metadata preserved intact so Battlemage assets/rig remain ready
 * for future adaptation into the Void Staff weapon. Active gameplay uses the
 * modular weapon catalog (Spectral Daggers, Gravebreaker, etc.).
 */
export const COMBAT_FORMS: Record<CombatForm, CombatFormMeta> = {
  assassin: {
    id: 'assassin',
    name: 'Spectral Daggers',
    title: 'Twin Spectral Blades',
    accentHex: DARK_MYTHIC_HEX.spectralCyan,
    accentInt: DARK_MYTHIC_INT.spectralCyan,
    unlocked: true,
    primaryName: 'Dagger Combo',
    secondaryName: 'Spectral Fan',
    specialName: 'Shadow Blink',
  },
  mage: {
    id: 'mage',
    name: 'Battlemage',
    title: 'Arcane Focus (Reserved for Void Staff)',
    accentHex: DARK_MYTHIC_HEX.voidViolet,
    accentInt: DARK_MYTHIC_INT.voidViolet,
    unlocked: true,
    primaryName: 'Arcane Bolt',
    secondaryName: 'Void Nova',
    specialName: 'Phase Veil',
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    title: 'Spectral Bow',
    accentHex: DARK_MYTHIC_HEX.rangerSage,
    accentInt: DARK_MYTHIC_INT.rangerSage,
    unlocked: false,
    primaryName: 'Luminous Shot',
    secondaryName: 'Piercing Volley',
    specialName: 'Gale Step',
  },
  warden: {
    id: 'warden',
    name: 'Warden',
    title: 'Aegis & Halberd',
    accentHex: DARK_MYTHIC_HEX.wardenBronze,
    accentInt: DARK_MYTHIC_INT.wardenBronze,
    unlocked: false,
    primaryName: 'Heavy Cleave',
    secondaryName: 'Bastion Parry',
    specialName: 'Sanctum Slam',
  },
};

/**
 * Deterministic combat event hooks emitted by basic attacks, special casts,
 * dash, Shadow Blink, Rupture, and Spectral Mark lifecycle.
 */
export type CombatHookEvent =
  | { type: 'basic_hit'; step: 1 | 2 | 3; enemyId: string; damage: number; markConsumed: boolean }
  | { type: 'special_hit'; enemyId: string; damage: number; markApplied: boolean }
  | { type: 'mark_applied'; enemyId: string }
  | { type: 'mark_consumed'; enemyId: string; source: 'finisher' | 'blink'; bonusDamage: number }
  | { type: 'dash'; dirX: number; dirZ: number }
  | { type: 'shadow_blink'; targetId: string; markConsumed: boolean }
  | { type: 'rupture_release'; chargeRatio: number; range: number; halfWidth: number };

export type MeleeAttackSpec = WeaponAttackSpec;

/**
 * Preserved Spectral Daggers 3-hit combo export backed directly by WEAPON_CATALOG.
 */
export const ASSASSIN_COMBO: readonly MeleeAttackSpec[] = WEAPON_CATALOG.spectral_daggers.comboSequence;

export const COMBAT_CONSTANTS = {
  walkSpeed: 6.4,
  sprintSpeed: 9.8,
  dashSpeed: 17.2,
  dashDuration: 0.15,
  dashCooldown: 0.58,
  dashInvulnDuration: 0.2,
  jumpVelocity: 9.8,
  coyoteTime: 0.11,
  jumpBuffer: 0.12,
  attackBuffer: 0.2,
  comboResetWindow: 0.78,
  // Special Attack: Spectral Fan (short-range 3-blade throw + Spectral Mark)
  markCooldown: 1.55,
  markDuration: 9.0,
  markProjectileSpeed: 34.0,
  specialBladeCount: 3,
  specialSpreadRad: 0.19,
  specialMaxRange: 14.5,
  markDamage: 12,
  specialPoiseDamage: 10,
  // Spectral Mark consumption bonus (triggered by Step 3 Finisher or Shadow Blink Finisher)
  markConsumeBonusDamage: 18,
  markConsumeBonusPoise: 16,
  // Shadow Blink: teleport behind Marked target and unleash 3-hit Shadow Combo
  blinkCooldown: 5.6,
  blinkMaxRange: 18.0,
  blinkArrivalDamage: 22,
  blinkArrivalPoise: 26,
  blinkInvulnDuration: 0.56,
  blinkKillCooldownRefund: 1.0,
  // Preserved Battlemage constants (for future Void Staff weapon)
  mageBoltCooldown: 0.34,
  mageBoltSpeed: 28.0,
  mageBoltDamage: 24,
  mageNovaCooldown: 4.5,
  mageNovaRadius: 5.0,
  mageNovaDamage: 38,
  mageVeilCooldown: 6.0,
  mageVeilDuration: 2.6,
  mageVeilDamageReduction: 0.6,
  playerMaxHp: 100,
};

export interface PlayerCombatState {
  form: CombatForm;
  weapon: WeaponId;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  // Dash
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  // Active weapon melee combo / dash-strike runtime state
  attackStep: 0 | 1 | 2 | 3;
  attackPhase: AttackPhase;
  attackTimer: number;
  isDashStrikeSwing: boolean;
  comboResetTimer: number;
  bufferedAttackTimer: number;
  swingHitIds: Set<string>;
  // Special cast deduplication & weapon-agnostic charge runtime state
  specialCastSeq: number;
  ruptureCastSeq: number;
  specialCooldown: number;
  specialCharging: boolean;
  specialChargeTime: number;
  specialRecoveryTimer: number;
  // Spectral Daggers abilities (preserved for Spectral Daggers)
  markCooldown: number;
  blinkCooldown: number;
  markedEnemyId: string | null;
  markRemaining: number;
  // M8.4B Void Reapers runtime state (Anomaly Heat, Twin Fire, Crossfire, Nullshot)
  weaponHeat: WeaponHeatState;
  gunFireCooldown: number;
  gunAltHand: 0 | 1;
  crossfireRemainingShots: number;
  crossfireShotTimer: number;
  nullshotCharging: boolean;
  nullshotChargeTimer: number;
  thermalOverdriveTimer: number;
  // M8.4B Rift Scythe isolated Fracture Marks (strictly separate from Spectral Marks)
  fractureMarks: FractureMarkMap;
  // Preserved Mage fields (future Void Staff)
  mageBoltCooldown: number;
  novaCooldown: number;
  veilCooldown: number;
  veilActiveTimer: number;
  // Combo tracking
  comboCount: number;
  comboDisplayTimer: number;
}

export function createInitialPlayerCombatState(
  weaponId: WeaponId = DEFAULT_WEAPON_ID
): PlayerCombatState {
  return {
    form: 'assassin',
    weapon: weaponId,
    hp: COMBAT_CONSTANTS.playerMaxHp,
    maxHp: COMBAT_CONSTANTS.playerMaxHp,
    invulnTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: -1,
    attackStep: 0,
    attackPhase: 'none',
    attackTimer: 0,
    isDashStrikeSwing: false,
    comboResetTimer: 0,
    bufferedAttackTimer: 0,
    swingHitIds: new Set<string>(),
    specialCastSeq: 0,
    ruptureCastSeq: 0,
    specialCooldown: 0,
    specialCharging: false,
    specialChargeTime: 0,
    specialRecoveryTimer: 0,
    markCooldown: 0,
    blinkCooldown: 0,
    markedEnemyId: null,
    markRemaining: 0,
    weaponHeat: createInitialWeaponHeatState(),
    gunFireCooldown: 0,
    gunAltHand: 0,
    crossfireRemainingShots: 0,
    crossfireShotTimer: 0,
    nullshotCharging: false,
    nullshotChargeTimer: 0,
    thermalOverdriveTimer: 0,
    fractureMarks: new Map(),
    mageBoltCooldown: 0,
    novaCooldown: 0,
    veilCooldown: 0,
    veilActiveTimer: 0,
    comboCount: 0,
    comboDisplayTimer: 0,
  };
}

/**
 * Resets transient combat state (swings, charge state, cooldowns, active marks, heat, Fracture Marks)
 * between chamber transitions while preserving equipped weapon, HP, and maxHp.
 */
export function resetTransientWeaponCombatState(state: PlayerCombatState): void {
  state.invulnTimer = 0;
  state.dashTimer = 0;
  state.dashCooldown = 0;
  state.attackStep = 0;
  state.attackPhase = 'none';
  state.attackTimer = 0;
  state.isDashStrikeSwing = false;
  state.comboResetTimer = 0;
  state.bufferedAttackTimer = 0;
  state.swingHitIds.clear();
  state.specialCooldown = 0;
  state.specialCharging = false;
  state.specialChargeTime = 0;
  state.specialRecoveryTimer = 0;
  state.markCooldown = 0;
  state.blinkCooldown = 0;
  state.markedEnemyId = null;
  state.markRemaining = 0;
  resetWeaponHeatState(state.weaponHeat);
  state.gunFireCooldown = 0;
  state.gunAltHand = 0;
  state.crossfireRemainingShots = 0;
  state.crossfireShotTimer = 0;
  state.nullshotCharging = false;
  state.nullshotChargeTimer = 0;
  state.thermalOverdriveTimer = 0;
  clearAllFractureMarks(state.fractureMarks);
  state.mageBoltCooldown = 0;
  state.novaCooldown = 0;
  state.veilCooldown = 0;
  state.veilActiveTimer = 0;
}

export function getActiveMeleeSpec(state: PlayerCombatState): MeleeAttackSpec | null {
  if (state.attackStep === 0 || state.attackPhase === 'none') return null;
  if (state.isDashStrikeSwing) {
    return getWeaponDashStrikeSpec(state.weapon);
  }
  return getWeaponComboSpec(state.weapon, state.attackStep);
}

/**
 * Checks whether the current attack can chain immediately into the next basic combo step.
 */
function canChainNowFromRecovery(state: PlayerCombatState): boolean {
  if (state.attackPhase !== 'recovery' || state.attackStep === 0) return false;
  const spec = getActiveMeleeSpec(state);
  return spec !== null && spec.chainCancelAt !== null && state.attackTimer >= spec.chainCancelAt;
}

/**
 * Weapon-agnostic primary attack trigger supporting normal 3-hit combos and
 * weapon-specific Dash-Strikes.
 */
export function requestPrimaryAttack(
  state: PlayerCombatState,
  isDashStrike = false
): MeleeAttackSpec | null {
  if (state.form !== 'assassin') return null;
  if (state.specialCharging || state.specialRecoveryTimer > 0) {
    state.bufferedAttackTimer = COMBAT_CONSTANTS.attackBuffer;
    return null;
  }

  const canStartNow = state.attackPhase === 'none' || canChainNowFromRecovery(state);

  if (canStartNow) {
    if (isDashStrike && state.attackPhase === 'none') {
      return beginDashStrike(state);
    }
    return beginNextComboStep(state);
  }

  // Buffer input so slightly early clicks chain smoothly once cancel window / recovery completes
  state.bufferedAttackTimer = COMBAT_CONSTANTS.attackBuffer;
  return null;
}

/**
 * Backwards-compatible alias for primary melee attacks.
 */
export function requestAssassinAttack(state: PlayerCombatState): MeleeAttackSpec | null {
  return requestPrimaryAttack(state, false);
}

/**
 * Cancels an active attack windup/recovery or active special charge cleanly when
 * the player initiates Dash. Never clears hit deduplication mid-active swing.
 */
export function cancelAttackForDash(state: PlayerCombatState): void {
  if (state.specialCharging) {
    state.specialCharging = false;
    state.specialChargeTime = 0;
  }
  if (state.specialRecoveryTimer > 0) {
    state.specialRecoveryTimer = 0;
  }
  if (state.attackPhase === 'windup' || state.attackPhase === 'recovery') {
    state.attackPhase = 'none';
    state.attackTimer = 0;
    state.isDashStrikeSwing = false;
    state.bufferedAttackTimer = 0;
    state.swingHitIds.clear();
  }
}

function beginDashStrike(state: PlayerCombatState): MeleeAttackSpec {
  const weaponDef = getWeaponDefinition(state.weapon);
  const spec = weaponDef.dashStrike;
  state.attackStep = 1;
  state.isDashStrikeSwing = true;
  state.attackPhase = 'windup';
  state.attackTimer = 0;
  state.comboResetTimer = weaponDef.mechanics.comboResetWindow;
  state.bufferedAttackTimer = 0;
  state.swingHitIds.clear();
  return spec;
}

function beginNextComboStep(state: PlayerCombatState): MeleeAttackSpec {
  const weaponDef = getWeaponDefinition(state.weapon);
  let nextStep: 1 | 2 | 3 = 1;
  if (state.attackStep === 1 && (state.attackPhase !== 'none' || state.comboResetTimer > 0)) {
    nextStep = 2;
  } else if (state.attackStep === 2 && (state.attackPhase !== 'none' || state.comboResetTimer > 0)) {
    nextStep = 3;
  } else {
    nextStep = 1;
  }

  const spec = getWeaponComboSpec(state.weapon, nextStep);
  state.attackStep = nextStep;
  state.isDashStrikeSwing = false;
  state.attackPhase = 'windup';
  state.attackTimer = 0;
  state.comboResetTimer = weaponDef.mechanics.comboResetWindow;
  state.bufferedAttackTimer = 0;
  state.swingHitIds.clear();
  return spec;
}

/**
 * Begins charging a hold-and-release special ability (e.g. Gravebreaker's Rupture).
 * Returns true if charging started cleanly.
 */
export function beginSpecialCharge(state: PlayerCombatState): boolean {
  if (state.form !== 'assassin') return false;
  const weaponDef = getWeaponDefinition(state.weapon);
  if (weaponDef.special.kind !== 'charge_shockwave') return false;
  if (state.specialCooldown > 0 || state.specialCharging || state.specialRecoveryTimer > 0) {
    return false;
  }
  if (state.dashTimer > 0) return false;

  // Allow canceling late melee recovery into Rupture charge, but don't interrupt active swing frames
  if (state.attackPhase === 'windup' || state.attackPhase === 'active') {
    return false;
  }
  if (state.attackPhase === 'recovery') {
    state.attackPhase = 'none';
    state.attackTimer = 0;
    state.isDashStrikeSwing = false;
    state.bufferedAttackTimer = 0;
    state.swingHitIds.clear();
  }

  state.specialCharging = true;
  state.specialChargeTime = 0;
  return true;
}

/**
 * Advances an active hold-and-release special charge by dt.
 * Returns normalized charge ratio [0..1] and whether max hold auto-release threshold was reached.
 */
export function stepSpecialCharge(
  state: PlayerCombatState,
  dt: number
): { charging: boolean; chargeRatio: number; autoReleased: boolean } {
  const weaponDef = getWeaponDefinition(state.weapon);
  if (!state.specialCharging || weaponDef.special.kind !== 'charge_shockwave') {
    return { charging: false, chargeRatio: 0, autoReleased: false };
  }
  const safeDt = Math.max(0, dt);
  state.specialChargeTime += safeDt;
  const evalRes = evaluateRuptureCharge(weaponDef.special, state.specialChargeTime);
  const autoReleased = state.specialChargeTime >= weaponDef.special.autoReleaseSec;
  return {
    charging: true,
    chargeRatio: evalRes.chargeRatio,
    autoReleased,
  };
}

/**
 * Releases an active Rupture charge, entering cooldown and post-release recovery.
 */
export function releaseSpecialCharge(state: PlayerCombatState): RuptureEvaluation | null {
  const weaponDef = getWeaponDefinition(state.weapon);
  if (!state.specialCharging || weaponDef.special.kind !== 'charge_shockwave') {
    return null;
  }
  const evalRes = evaluateRuptureCharge(weaponDef.special, state.specialChargeTime);
  state.specialCharging = false;
  state.specialChargeTime = 0;
  state.specialCooldown = weaponDef.special.cooldown;
  state.specialRecoveryTimer = weaponDef.special.recoverySec;
  state.ruptureCastSeq += 1;
  state.attackStep = 0;
  state.attackPhase = 'none';
  state.isDashStrikeSwing = false;
  state.comboResetTimer = 0;
  return evalRes;
}

/**
 * Cancels an active special charge without spending cooldown (e.g. dash cancel or pause).
 */
export function cancelSpecialCharge(state: PlayerCombatState): boolean {
  if (!state.specialCharging) return false;
  state.specialCharging = false;
  state.specialChargeTime = 0;
  return true;
}

/**
 * Advances combat timers and phase transitions by dt.
 * Returns any newly started buffered attack spec, plus whether active phase just started.
 */
export function stepPlayerCombat(
  state: PlayerCombatState,
  dt: number
): { startedCombo: MeleeAttackSpec | null; enteredActive: MeleeAttackSpec | null; markExpired: boolean } {
  let startedCombo: MeleeAttackSpec | null = null;
  let enteredActive: MeleeAttackSpec | null = null;
  let markExpired = false;

  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - dt);
  if (state.dashCooldown > 0) state.dashCooldown = Math.max(0, state.dashCooldown - dt);
  if (state.specialCooldown > 0) state.specialCooldown = Math.max(0, state.specialCooldown - dt);
  if (state.specialRecoveryTimer > 0) {
    state.specialRecoveryTimer = Math.max(0, state.specialRecoveryTimer - dt);
  }
  if (state.markCooldown > 0) state.markCooldown = Math.max(0, state.markCooldown - dt);
  if (state.blinkCooldown > 0) state.blinkCooldown = Math.max(0, state.blinkCooldown - dt);
  if (state.mageBoltCooldown > 0) state.mageBoltCooldown = Math.max(0, state.mageBoltCooldown - dt);
  if (state.novaCooldown > 0) state.novaCooldown = Math.max(0, state.novaCooldown - dt);
  if (state.veilCooldown > 0) state.veilCooldown = Math.max(0, state.veilCooldown - dt);
  if (state.veilActiveTimer > 0) state.veilActiveTimer = Math.max(0, state.veilActiveTimer - dt);
  if (state.bufferedAttackTimer > 0) state.bufferedAttackTimer = Math.max(0, state.bufferedAttackTimer - dt);

  if (state.comboDisplayTimer > 0) {
    state.comboDisplayTimer = Math.max(0, state.comboDisplayTimer - dt);
    if (state.comboDisplayTimer === 0) state.comboCount = 0;
  }

  if (state.markedEnemyId !== null) {
    state.markRemaining -= dt;
    if (state.markRemaining <= 0) {
      state.markedEnemyId = null;
      state.markRemaining = 0;
      markExpired = true;
    }
  }

  if (state.attackPhase !== 'none' && state.attackStep !== 0) {
    const spec = getActiveMeleeSpec(state);
    if (!spec) {
      state.attackPhase = 'none';
      state.attackStep = 0;
      state.isDashStrikeSwing = false;
      return { startedCombo, enteredActive, markExpired };
    }
    state.attackTimer += dt;

    if (state.attackPhase === 'windup' && state.attackTimer >= spec.windup) {
      state.attackPhase = 'active';
      state.attackTimer -= spec.windup;
      enteredActive = spec;
    } else if (state.attackPhase === 'active' && state.attackTimer >= spec.active) {
      state.attackPhase = 'recovery';
      state.attackTimer -= spec.active;
    } else if (state.attackPhase === 'recovery') {
      if (state.bufferedAttackTimer > 0 && canChainNowFromRecovery(state)) {
        startedCombo = beginNextComboStep(state);
      } else if (state.attackTimer >= spec.recovery) {
        const finishedStep = state.attackStep;
        state.attackPhase = 'none';
        state.attackTimer = 0;
        state.isDashStrikeSwing = false;
        if (finishedStep === 3) {
          state.attackStep = 0;
          state.comboResetTimer = 0;
        }
        // If player buffered a fresh attack near the end of Step 3 recovery, start cleanly into Step 1
        if (state.bufferedAttackTimer > 0 && !state.specialCharging && state.specialRecoveryTimer <= 0) {
          startedCombo = beginNextComboStep(state);
        }
      }
    }
  } else {
    if (state.comboResetTimer > 0) {
      state.comboResetTimer = Math.max(0, state.comboResetTimer - dt);
      if (state.comboResetTimer === 0) {
        state.attackStep = 0;
      }
    }
    if (
      state.bufferedAttackTimer > 0 &&
      !state.specialCharging &&
      state.specialRecoveryTimer <= 0 &&
      state.dashTimer <= 0
    ) {
      startedCombo = beginNextComboStep(state);
    }
  }

  return { startedCombo, enteredActive, markExpired };
}

/**
 * Checks whether an enemy is within the active melee swing arc/corridor & range
 * and has not yet been hit by this swing.
 */
export function tryRegisterMeleeHit(
  state: PlayerCombatState,
  enemyId: string,
  playerX: number,
  playerY: number,
  playerZ: number,
  forwardX: number,
  forwardZ: number,
  enemyX: number,
  enemyY: number,
  enemyZ: number,
  enemyRadius: number
): MeleeAttackSpec | null {
  if (state.attackPhase !== 'active') return null;
  if (state.swingHitIds.has(enemyId)) return null;
  const spec = getActiveMeleeSpec(state);
  if (!spec) return null;

  if (Math.abs(enemyY - playerY) > 2.4) return null;

  let hit = false;
  if ((spec.hitboxShape === 'overhead_corridor' || spec.hitboxShape === 'chain_lash') && spec.corridorHalfWidth) {
    hit = isTargetInDirectionalShockwave(
      playerX,
      playerY,
      playerZ,
      forwardX,
      forwardZ,
      enemyX,
      enemyY,
      enemyZ,
      enemyRadius,
      spec.range,
      spec.corridorHalfWidth,
      2.4
    );
  } else {
    const dx = enemyX - playerX;
    const dz = enemyZ - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist <= spec.range + enemyRadius) {
      if (dist <= 0.001) {
        hit = true;
      } else {
        const dot = (dx / dist) * forwardX + (dz / dist) * forwardZ;
        if (dot >= spec.arcCos || dist <= enemyRadius + 0.65) {
          hit = true;
        }
      }
    }
  }

  if (!hit) return null;

  state.swingHitIds.add(enemyId);
  state.comboCount += 1;
  state.comboDisplayTimer = 3.2;
  return spec;
}

/**
 * Deduplicates multi-blade Special Attack (Spectral Fan) hits per cast so
 * close-range throws NEVER shotgun-multiply damage onto a single enemy.
 */
export function registerSpecialCastHit(castHitIds: Set<string>, enemyId: string): boolean {
  if (castHitIds.has(enemyId)) return false;
  castHitIds.add(enemyId);
  return true;
}

export function applySpectralMark(state: PlayerCombatState, enemyId: string): void {
  if (!getWeaponDefinition(state.weapon).mechanics.usesSpectralMark) return;
  state.markedEnemyId = enemyId;
  state.markRemaining = COMBAT_CONSTANTS.markDuration;
}

/**
 * Consumes an active Spectral Mark on `enemyId` (triggered by Combo Step 3 Finisher
 * or Shadow Blink Arrival), returning bonus detonation damage & poise while clearing the mark.
 */
export function consumeSpectralMark(
  state: PlayerCombatState,
  enemyId: string
): { consumed: boolean; bonusDamage: number; bonusPoise: number } {
  if (state.markedEnemyId !== enemyId || state.markRemaining <= 0) {
    return { consumed: false, bonusDamage: 0, bonusPoise: 0 };
  }
  state.markedEnemyId = null;
  state.markRemaining = 0;
  return {
    consumed: true,
    bonusDamage: COMBAT_CONSTANTS.markConsumeBonusDamage,
    bonusPoise: COMBAT_CONSTANTS.markConsumeBonusPoise,
  };
}

export function canTriggerShadowBlink(
  state: PlayerCombatState,
  targetAlive: boolean,
  distanceToTarget: number
): boolean {
  if (state.form !== 'assassin') return false;
  if (!getWeaponDefinition(state.weapon).mechanics.usesShadowBlink) return false;
  if (state.blinkCooldown > 0) return false;
  if (!state.markedEnemyId || !targetAlive) return false;
  return distanceToTarget <= COMBAT_CONSTANTS.blinkMaxRange;
}

export function consumeShadowBlink(state: PlayerCombatState): void {
  state.blinkCooldown = COMBAT_CONSTANTS.blinkCooldown;
  state.invulnTimer = Math.max(state.invulnTimer, COMBAT_CONSTANTS.blinkInvulnDuration);
  // Cancel any stale swing windup/recovery cleanly
  state.attackPhase = 'none';
  state.attackTimer = 0;
  state.isDashStrikeSwing = false;
  state.bufferedAttackTimer = 0;
  state.swingHitIds.clear();
  state.comboCount += 1;
  state.comboDisplayTimer = 3.2;
}

/**
 * Handles enemy death rewards: killing a marked enemy (or killing via Mark consumption)
 * refreshes Shadow Blink cooldown immediately.
 */
export function onEnemyEliminated(
  state: PlayerCombatState,
  enemyId: string,
  markConsumedOnKillingBlow = false
): { blinkRefreshed: boolean } {
  if (state.markedEnemyId === enemyId || markConsumedOnKillingBlow) {
    if (state.markedEnemyId === enemyId) {
      state.markedEnemyId = null;
      state.markRemaining = 0;
    }
    const prevCd = state.blinkCooldown;
    state.blinkCooldown = Math.max(
      0,
      state.blinkCooldown * (1 - COMBAT_CONSTANTS.blinkKillCooldownRefund)
    );
    return { blinkRefreshed: prevCd > 0.05 || true };
  }
  return { blinkRefreshed: false };
}

export interface SoftTargetCandidate {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  marked?: boolean;
}

/**
 * Predictable third-person soft-targeting resolver (zero mandatory hard lock-on).
 */
export function resolveSoftTarget<T extends SoftTargetCandidate>(
  playerPos: Vec3,
  camForwardX: number,
  camForwardZ: number,
  moveIntentX: number,
  moveIntentZ: number,
  candidates: readonly T[],
  maxDist: number,
  minDot: number
): T | null {
  const moveLen = Math.hypot(moveIntentX, moveIntentZ);
  let refX = camForwardX;
  let refZ = camForwardZ;
  if (moveLen > 0.01) {
    const mx = moveIntentX / moveLen;
    const mz = moveIntentZ / moveLen;
    const bx = mx * 0.72 + camForwardX * 0.28;
    const bz = mz * 0.72 + camForwardZ * 0.28;
    const bl = Math.hypot(bx, bz);
    if (bl > 0.01) {
      refX = bx / bl;
      refZ = bz / bl;
    } else {
      refX = mx;
      refZ = mz;
    }
  }

  let best: T | null = null;
  let bestScore = Infinity;

  for (const c of candidates) {
    if (Math.abs(c.y - playerPos.y) > 2.4) continue;
    const dx = c.x - playerPos.x;
    const dz = c.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxDist + c.radius || dist < 0.001) continue;

    const dot = (dx / dist) * refX + (dz / dist) * refZ;
    const effectiveMinDot = dist < 2.2 ? Math.min(minDot, -0.25) : minDot;
    if (dot < effectiveMinDot) continue;

    const markBias = c.marked ? 0.88 : 1.0;
    const score = dist * (1.38 - dot * 0.55) * markBias;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return best;
}

export function trySwitchForm(state: PlayerCombatState, targetForm: CombatForm): boolean {
  if (!COMBAT_FORMS[targetForm].unlocked) return false;
  if (state.form === targetForm) return false;
  state.form = targetForm;
  state.attackPhase = 'none';
  state.attackStep = 0;
  state.attackTimer = 0;
  state.isDashStrikeSwing = false;
  state.specialCharging = false;
  state.specialChargeTime = 0;
  state.specialRecoveryTimer = 0;
  state.bufferedAttackTimer = 0;
  return true;
}

export function applyPlayerDamage(state: PlayerCombatState, rawDamage: number): number {
  if (state.invulnTimer > 0 || state.dashTimer > 0 || state.hp <= 0) return 0;
  const multiplier = state.veilActiveTimer > 0 ? 1 - COMBAT_CONSTANTS.mageVeilDamageReduction : 1;
  const finalDmg = Math.max(1, Math.round(rawDamage * multiplier));
  state.hp = Math.max(0, state.hp - finalDmg);
  state.invulnTimer = 0.55;
  state.comboCount = 0;
  return finalDmg;
}

/**
 * Crowd attack token pool ensuring at most `maxConcurrent` enemies attack simultaneously.
 */
export class AttackTokenPool {
  private holders = new Set<string>();
  public readonly maxConcurrent: number;

  constructor(maxConcurrent = 2) {
    this.maxConcurrent = maxConcurrent;
  }

  acquire(enemyId: string): boolean {
    if (this.holders.has(enemyId)) return true;
    if (this.holders.size >= this.maxConcurrent) return false;
    this.holders.add(enemyId);
    return true;
  }

  release(enemyId: string): void {
    this.holders.delete(enemyId);
  }

  clear(): void {
    this.holders.clear();
  }

  has(enemyId: string): boolean {
    return this.holders.has(enemyId);
  }

  activeCount(): number {
    return this.holders.size;
  }
}

export interface EnemyArchetypeConfig {
  archetype: EnemyArchetype;
  displayName: string;
  maxHp: number;
  radius: number;
  moveSpeed: number;
  preferredRange: number;
  attackRange: number;
  telegraphDuration: number;
  attackDuration: number;
  recoveryDuration: number;
  attackCooldown: number;
  damage: number;
}

export const ENEMY_CONFIGS: Record<EnemyArchetype, EnemyArchetypeConfig> = {
  warden: {
    archetype: 'warden',
    displayName: 'Chapel Warden',
    maxHp: 115,
    radius: 0.72,
    moveSpeed: 3.35,
    preferredRange: 2.3,
    attackRange: 3.1,
    telegraphDuration: 0.65,
    attackDuration: 0.24,
    recoveryDuration: 0.75,
    attackCooldown: 1.9,
    damage: 20,
  },
  lancer: {
    archetype: 'lancer',
    displayName: 'Oathbound Lancer',
    maxHp: 90,
    radius: 0.62,
    moveSpeed: 4.5,
    preferredRange: 6.2,
    attackRange: 9.2,
    telegraphDuration: 0.62,
    attackDuration: 0.42,
    recoveryDuration: 0.85,
    attackCooldown: 2.4,
    damage: 18,
  },
  cantor: {
    archetype: 'cantor',
    displayName: 'Abyssal Cantor',
    maxHp: 75,
    radius: 0.56,
    moveSpeed: 3.6,
    preferredRange: 10.5,
    attackRange: 16.5,
    telegraphDuration: 0.72,
    attackDuration: 0.22,
    recoveryDuration: 0.65,
    attackCooldown: 2.6,
    damage: 15,
  },
};

export function decideEnemyBehavior(
  archetype: EnemyArchetype,
  currentState: EnemyAIState,
  distToPlayer: number,
  attackCooldown: number,
  canAcquireToken: boolean
): 'pursue' | 'strafe' | 'retreat' | 'telegraph' {
  if (currentState === 'stagger' || currentState === 'dead') return 'strafe';
  const cfg = ENEMY_CONFIGS[archetype];

  if (archetype === 'warden') {
    if (distToPlayer <= cfg.attackRange && attackCooldown <= 0 && canAcquireToken) {
      return 'telegraph';
    }
    return distToPlayer > cfg.preferredRange * 0.9 ? 'pursue' : 'strafe';
  }

  if (archetype === 'lancer') {
    if (distToPlayer >= 3.5 && distToPlayer <= cfg.attackRange && attackCooldown <= 0 && canAcquireToken) {
      return 'telegraph';
    }
    if (distToPlayer < 2.8) return 'retreat';
    if (distToPlayer > cfg.preferredRange + 2.0) return 'pursue';
    return 'strafe';
  }

  if (distToPlayer <= cfg.attackRange && distToPlayer >= 3.8 && attackCooldown <= 0 && canAcquireToken) {
    return 'telegraph';
  }
  if (distToPlayer < 5.5) return 'retreat';
  if (distToPlayer > cfg.preferredRange + 3.0) return 'pursue';
  return 'strafe';
}
