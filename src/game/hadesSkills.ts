/**
 * Pure, deterministic Hades-authentic Cast (Rift Crystals / Bloodstones) & Call (God Gauge / Anomaly Overdrive)
 * state machine shared across ALL 4 weapons.
 */

export interface HadesSkillsConfig {
  readonly maxCrystals: number;
  readonly castCooldownSec: number;
  readonly castProjectileSpeed: number;
  readonly castMaxRange: number;
  readonly castDamage: number;
  readonly castLodgeDurationSec: number;
  readonly boilingBloodBaseBonus: number;
  readonly boilingBloodPerExtraCrystal: number;
  readonly crystalPickupRadius: number;
  readonly crystalMagnetRadius: number;
  readonly crystalMagnetSpeed: number;

  readonly callMaxGauge: number;
  readonly callSegmentSize: number;
  readonly callMinActivationGauge: number;
  readonly callGainPerHit: number;
  readonly callGainPerHeavyHit: number;
  readonly callGainPerKill: number;
  readonly callGainPerPlayerHurt: number;
  readonly callPartialDurationBaseSec: number;
  readonly callPartialDurationPerSegmentSec: number;
  readonly callGreaterDurationSec: number;
  readonly callPartialTickIntervalSec: number;
  readonly callGreaterTickIntervalSec: number;
  readonly callPartialBurstDamage: number;
  readonly callGreaterBurstDamage: number;
  readonly callPartialBurstRadius: number;
  readonly callGreaterBurstRadius: number;
  readonly callBoltDamagePartial: number;
  readonly callBoltDamageGreater: number;
  readonly callBoltRange: number;
}

export const HADES_SKILLS_CONFIG: HadesSkillsConfig = Object.freeze({
  maxCrystals: 3,
  castCooldownSec: 0.24,
  castProjectileSpeed: 29.0,
  castMaxRange: 18.0,
  castDamage: 52,
  castLodgeDurationSec: 8.5,
  boilingBloodBaseBonus: 0.35, // +35% damage taken (authentic Hades Boiling Blood!)
  boilingBloodPerExtraCrystal: 0.1, // +45% with 2, +55% with 3
  crystalPickupRadius: 1.45,
  crystalMagnetRadius: 4.4,
  crystalMagnetSpeed: 17.5,

  callMaxGauge: 100,
  callSegmentSize: 25,
  callMinActivationGauge: 25,
  callGainPerHit: 5.0,
  callGainPerHeavyHit: 9.0,
  callGainPerKill: 9.0,
  callGainPerPlayerHurt: 14.0,
  callPartialDurationBaseSec: 1.5,
  callPartialDurationPerSegmentSec: 0.65,
  callGreaterDurationSec: 4.6,
  callPartialTickIntervalSec: 0.24,
  callGreaterTickIntervalSec: 0.15,
  callPartialBurstDamage: 68,
  callGreaterBurstDamage: 155,
  callPartialBurstRadius: 5.8,
  callGreaterBurstRadius: 9.2,
  callBoltDamagePartial: 32,
  callBoltDamageGreater: 54,
  callBoltRange: 10.5,
});

export interface LodgedCrystalEntry {
  enemyId: string;
  count: number;
  remainingSec: number;
}

export interface DroppedRiftCrystal {
  id: number;
  x: number;
  y: number;
  z: number;
  age: number;
}

export interface HadesSkillsState {
  // Cast (Rift Crystals / Bloodstones)
  availableCrystals: number;
  maxCrystals: number;
  castCooldown: number;
  castSeq: number;
  lodgedByEnemy: Map<string, LodgedCrystalEntry>;
  droppedCrystals: DroppedRiftCrystal[];
  nextDroppedId: number;

  // Call (4-Segment God Gauge / Overdrive)
  callGauge: number;
  callActive: boolean;
  callIsGreater: boolean;
  callRemaining: number;
  callDuration: number;
  callTickTimer: number;
  callActivationSeq: number;
}

export function createInitialHadesSkillsState(
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): HadesSkillsState {
  return {
    availableCrystals: cfg.maxCrystals,
    maxCrystals: cfg.maxCrystals,
    castCooldown: 0,
    castSeq: 0,
    lodgedByEnemy: new Map(),
    droppedCrystals: [],
    nextDroppedId: 1,

    callGauge: 0,
    callActive: false,
    callIsGreater: false,
    callRemaining: 0,
    callDuration: 0,
    callTickTimer: 0,
    callActivationSeq: 0,
  };
}

/**
 * Resets Cast ammo to full when entering a fresh room / run (keeps Call gauge across rooms in a run or resets on new run).
 */
export function resetHadesCastForChamber(
  state: HadesSkillsState,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): void {
  state.availableCrystals = state.maxCrystals || cfg.maxCrystals;
  state.castCooldown = 0;
  state.lodgedByEnemy.clear();
  state.droppedCrystals.length = 0;
  state.callActive = false;
  state.callIsGreater = false;
  state.callRemaining = 0;
  state.callDuration = 0;
  state.callTickTimer = 0;
}

/**
 * Attempts to consume 1 Rift Crystal for a Hades Cast launch.
 */
export function tryConsumeCastCrystal(
  state: HadesSkillsState,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): { fired: boolean; castId: number; remainingCrystals: number } {
  if (state.availableCrystals <= 0 || state.castCooldown > 0) {
    return { fired: false, castId: state.castSeq, remainingCrystals: state.availableCrystals };
  }
  state.availableCrystals -= 1;
  state.castCooldown = cfg.castCooldownSec;
  state.castSeq += 1;
  return {
    fired: true,
    castId: state.castSeq,
    remainingCrystals: state.availableCrystals,
  };
}

/**
 * Lodges a Rift Crystal inside a hit enemy (activating Hades Boiling Blood vulnerability!).
 */
export function lodgeCastCrystalInEnemy(
  state: HadesSkillsState,
  enemyId: string,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): LodgedCrystalEntry {
  const existing = state.lodgedByEnemy.get(enemyId);
  if (existing) {
    existing.count += 1;
    existing.remainingSec = cfg.castLodgeDurationSec;
    return existing;
  }
  const entry: LodgedCrystalEntry = {
    enemyId,
    count: 1,
    remainingSec: cfg.castLodgeDurationSec,
  };
  state.lodgedByEnemy.set(enemyId, entry);
  return entry;
}

/**
 * Drops a crystal directly onto the arena floor (on cast miss/wall hit, lodge expiry, or enemy kill).
 */
export function dropRiftCrystalAt(
  state: HadesSkillsState,
  x: number,
  y: number,
  z: number
): DroppedRiftCrystal {
  const dropped: DroppedRiftCrystal = {
    id: state.nextDroppedId++,
    x,
    y,
    z,
    age: 0,
  };
  state.droppedCrystals.push(dropped);
  return dropped;
}

/**
 * Releases all Rift Crystals lodged in a defeated enemy onto the floor around its death position.
 */
export function releaseLodgedCrystalsOnEnemyDeath(
  state: HadesSkillsState,
  enemyId: string,
  x: number,
  y: number,
  z: number
): number {
  const entry = state.lodgedByEnemy.get(enemyId);
  if (!entry) return 0;
  state.lodgedByEnemy.delete(enemyId);
  for (let i = 0; i < entry.count; i++) {
    const angle = (i / Math.max(1, entry.count)) * Math.PI * 2 + 0.4;
    const spread = entry.count > 1 ? 0.65 : 0;
    dropRiftCrystalAt(state, x + Math.cos(angle) * spread, y, z + Math.sin(angle) * spread);
  }
  return entry.count;
}

/**
 * Authentic Hades Boiling Blood damage multiplier (+35% for 1 lodged crystal, +10% per extra crystal).
 */
export function getBoilingBloodMultiplier(
  state: HadesSkillsState,
  enemyId: string,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): number {
  const entry = state.lodgedByEnemy.get(enemyId);
  if (!entry || entry.count <= 0) return 1.0;
  return 1.0 + cfg.boilingBloodBaseBonus + (entry.count - 1) * cfg.boilingBloodPerExtraCrystal;
}

/**
 * Returns how many full Call gauge segments (0..4) are currently filled.
 */
export function getFilledCallSegments(
  state: HadesSkillsState,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): number {
  return Math.min(4, Math.floor((state.callGauge + 0.0001) / cfg.callSegmentSize));
}

export function canActivateHadesCall(
  state: HadesSkillsState,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): boolean {
  return !state.callActive && state.callGauge >= cfg.callMinActivationGauge;
}

/**
 * Charges the 4-segment Hades Call Gauge from combat aggression (never charges while Call is already active).
 */
export function addCallGaugeFromCombat(
  state: HadesSkillsState,
  opts: { isHeavyHit?: boolean; isKill?: boolean; isPlayerHurt?: boolean },
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): number {
  if (state.callActive) return state.callGauge;
  let gain = 0;
  if (opts.isPlayerHurt) {
    gain += cfg.callGainPerPlayerHurt;
  } else {
    gain += opts.isHeavyHit ? cfg.callGainPerHeavyHit : cfg.callGainPerHit;
    if (opts.isKill) gain += cfg.callGainPerKill;
  }
  state.callGauge = Math.min(cfg.callMaxGauge, state.callGauge + gain);
  return state.callGauge;
}

export interface HadesCallActivationResult {
  readonly activated: boolean;
  readonly isGreater: boolean;
  readonly segmentsSpent: number;
  readonly durationSec: number;
  readonly burstDamage: number;
  readonly burstRadius: number;
}

/**
 * Activates Hades Call:
 * - At 100% (4 segments): GREATER CALL ("Rift Cataclysm") — massive AoE sky-beam + 4.6s Supernova Overdrive!
 * - At 25%..99% (1-3 segments): PARTIAL CALL ("Storm Surge") — crisp AoE surge + 2.15s–3.45s invulnerable blade storm!
 */
export function tryActivateHadesCall(
  state: HadesSkillsState,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): HadesCallActivationResult {
  if (!canActivateHadesCall(state, cfg)) {
    return {
      activated: false,
      isGreater: false,
      segmentsSpent: 0,
      durationSec: 0,
      burstDamage: 0,
      burstRadius: 0,
    };
  }

  const segments = getFilledCallSegments(state, cfg);
  const isGreater = state.callGauge >= cfg.callMaxGauge - 0.01 || segments >= 4;
  const durationSec = isGreater
    ? cfg.callGreaterDurationSec
    : cfg.callPartialDurationBaseSec + segments * cfg.callPartialDurationPerSegmentSec;

  state.callGauge = isGreater
    ? 0
    : Math.max(0, state.callGauge - segments * cfg.callSegmentSize);
  state.callActive = true;
  state.callIsGreater = isGreater;
  state.callDuration = durationSec;
  state.callRemaining = durationSec;
  state.callTickTimer = 0.06; // First storm bolt strikes almost immediately after activation burst!
  state.callActivationSeq += 1;

  return {
    activated: true,
    isGreater,
    segmentsSpent: isGreater ? 4 : segments,
    durationSec,
    burstDamage: isGreater ? cfg.callGreaterBurstDamage : cfg.callPartialBurstDamage,
    burstRadius: isGreater ? cfg.callGreaterBurstRadius : cfg.callPartialBurstRadius,
  };
}

export interface HadesSkillsStepResult {
  readonly pickedUpCrystals: number;
  readonly expiredLodges: number;
  readonly shouldFireCallBolt: boolean;
  readonly callEnded: boolean;
}

/**
 * Steps cooldowns, lodged crystal expiry, floor crystal magnetization/pickup, and active Call ticks.
 */
export function stepHadesSkills(
  state: HadesSkillsState,
  dt: number,
  playerPos: { x: number; y: number; z: number },
  getEnemyPos: (enemyId: string) => { x: number; y: number; z: number } | null,
  cfg: HadesSkillsConfig = HADES_SKILLS_CONFIG
): HadesSkillsStepResult {
  if (state.castCooldown > 0) {
    state.castCooldown = Math.max(0, state.castCooldown - dt);
  }

  // 1. Tick lodged crystals — when lodge expires or enemy vanished, drop crystal onto arena floor
  let expiredLodges = 0;
  for (const [enemyId, entry] of Array.from(state.lodgedByEnemy.entries())) {
    entry.remainingSec -= dt;
    const pos = getEnemyPos(enemyId);
    if (entry.remainingSec <= 0 || !pos) {
      state.lodgedByEnemy.delete(enemyId);
      const dropPos = pos ?? playerPos;
      for (let i = 0; i < entry.count; i++) {
        dropRiftCrystalAt(state, dropPos.x, dropPos.y, dropPos.z);
        expiredLodges += 1;
      }
    }
  }

  // 2. Magnetize & collect dropped floor crystals when player walks/dashes nearby
  let pickedUpCrystals = 0;
  for (let i = state.droppedCrystals.length - 1; i >= 0; i--) {
    const c = state.droppedCrystals[i];
    c.age += dt;
    const dx = playerPos.x - c.x;
    const dz = playerPos.z - c.z;
    const dist = Math.hypot(dx, dz);

    // Brief 0.22s grace so a freshly missed/dropped crystal visually lands before zipping back if player is right on top
    if (c.age >= 0.22 && dist <= cfg.crystalPickupRadius) {
      state.droppedCrystals.splice(i, 1);
      state.availableCrystals = Math.min(state.maxCrystals, state.availableCrystals + 1);
      pickedUpCrystals += 1;
      continue;
    }

    if (c.age >= 0.22 && dist <= cfg.crystalMagnetRadius && dist > 0.001) {
      const pull = Math.min(dist, cfg.crystalMagnetSpeed * dt);
      c.x += (dx / dist) * pull;
      c.z += (dz / dist) * pull;
      if (dist - pull <= cfg.crystalPickupRadius) {
        state.droppedCrystals.splice(i, 1);
        state.availableCrystals = Math.min(state.maxCrystals, state.availableCrystals + 1);
        pickedUpCrystals += 1;
      }
    }
  }

  // 3. Step active Hades Call duration & periodic lightning storm ticks
  let shouldFireCallBolt = false;
  let callEnded = false;
  if (state.callActive) {
    state.callRemaining -= dt;
    state.callTickTimer -= dt;
    if (state.callTickTimer <= 0 && state.callRemaining > 0) {
      shouldFireCallBolt = true;
      state.callTickTimer = state.callIsGreater
        ? cfg.callGreaterTickIntervalSec
        : cfg.callPartialTickIntervalSec;
    }
    if (state.callRemaining <= 0) {
      state.callActive = false;
      state.callIsGreater = false;
      state.callRemaining = 0;
      state.callDuration = 0;
      state.callTickTimer = 0;
      callEnded = true;
    }
  }

  return {
    pickedUpCrystals,
    expiredLodges,
    shouldFireCallBolt,
    callEnded,
  };
}
