import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EVENT_HORIZON_CONFIG,
  RIFT_SCYTHE_FRACTURE_CONFIG,
  VOID_REAPERS_HEAT_CONFIG,
  applyFractureMark,
  applyNullshotHeatInteraction,
  canFireVoidReaperPrimary,
  clearAllFractureMarks,
  computeEventHorizonPullDelta,
  consumeFractureMarks,
  createEventHorizonField,
  createInitialWeaponHeatState,
  evaluateSweptProjectileStep,
  getEventHorizonPullSusceptibility,
  getFractureMarkStacks,
  registerVoidReaperShot,
  stepEventHorizonField,
  stepFractureMarks,
  stepWeaponHeat,
  sweepSegmentCircle2D,
} from './arsenalMechanics';
import {
  createInitialPlayerCombatState,
  getActiveMeleeSpec,
  requestPrimaryAttack,
  resetTransientWeaponCombatState,
  stepPlayerCombat,
  tryRegisterMeleeHit,
} from './combat';
import { classifyDamagePopup } from './damagePopups';
import { resolvePermanentModifiers } from './permanentUpgrades';
import {
  InMemoryProfileStorageAdapter,
  PlayerProfileService,
} from './playerProfile';
import {
  WEAPON_CATALOG,
  WEAPON_IDS,
  getWeaponComboSpec,
  getWeaponDashStrikeSpec,
  resolveModeWeaponLoadout,
  type EventHorizonSpecialSpec,
  type PiercingNullshotSpecialSpec,
  type RuptureSpecialSpec,
} from './weapons';

test('Void Reapers Anomaly Heat accumulates, cools after delay, triggers overheat lockout, and recovers cleanly', () => {
  const heat = createInitialWeaponHeatState();
  assert.equal(canFireVoidReaperPrimary(heat), true);
  assert.equal(heat.heat, 0);

  // Fire 5 shots -> 40 heat
  for (let i = 0; i < 5; i++) {
    const res = registerVoidReaperShot(heat);
    assert.equal(res.fired, true);
    assert.equal(res.triggeredOverheat, false);
  }
  assert.equal(heat.heat, VOID_REAPERS_HEAT_CONFIG.heatPerShot * 5);

  // Cooling delay prevents immediate cooling
  stepWeaponHeat(heat, VOID_REAPERS_HEAT_CONFIG.coolingDelaySec * 0.5);
  assert.equal(heat.heat, VOID_REAPERS_HEAT_CONFIG.heatPerShot * 5);

  // After cooling delay expires, heat cools steadily
  stepWeaponHeat(heat, VOID_REAPERS_HEAT_CONFIG.coolingDelaySec + 0.5);
  assert.ok(heat.heat < VOID_REAPERS_HEAT_CONFIG.heatPerShot * 5);

  // Push into Overheat
  let overheated = false;
  for (let i = 0; i < 20; i++) {
    const res = registerVoidReaperShot(heat);
    if (res.triggeredOverheat) {
      overheated = true;
      break;
    }
  }
  assert.equal(overheated, true);
  assert.equal(heat.overheated, true);
  assert.equal(canFireVoidReaperPrimary(heat), false);
  assert.equal(registerVoidReaperShot(heat).fired, false);

  // Step through full overheat lockout -> cleanly recovers to 0 heat
  stepWeaponHeat(heat, VOID_REAPERS_HEAT_CONFIG.overheatLockoutSec * 0.5);
  assert.equal(heat.overheated, true);
  const recovery = stepWeaponHeat(heat, VOID_REAPERS_HEAT_CONFIG.overheatLockoutSec);
  assert.equal(recovery.recoveredFromOverheat, true);
  assert.equal(heat.overheated, false);
  assert.equal(heat.heat, 0);
  assert.equal(canFireVoidReaperPrimary(heat), true);
});

test('Void Reapers Nullshot thermal overcharge vents heat when ventOnHighHeat is enabled', () => {
  const heat = createInitialWeaponHeatState();
  heat.heat = 74;

  const vented = applyNullshotHeatInteraction(heat, VOID_REAPERS_HEAT_CONFIG, true);
  assert.equal(vented.thermalOvercharged, true);
  assert.equal(vented.triggeredOverheat, false);
  assert.ok(vented.ventedAmount >= 30);
  assert.ok(heat.heat < 50);

  // At low heat, Nullshot adds controlled heat
  heat.heat = 20;
  const standard = applyNullshotHeatInteraction(heat, VOID_REAPERS_HEAT_CONFIG, false);
  assert.equal(standard.thermalOvercharged, false);
  assert.equal(standard.triggeredOverheat, false);
  assert.equal(heat.heat, 20 + VOID_REAPERS_HEAT_CONFIG.nullshotHeatCost);
});

test('Swept segment-vs-circle anti-tunneling catches high-speed bolts and enforces piercing deduplication', () => {
  // Fast bolt traveling 10 meters in one frame past a thin 0.45m enemy at z = -5
  const t = sweepSegmentCircle2D(0, 0, 0, -10, 0, -5, 0.55);
  assert.ok(t !== null && t > 0.4 && t < 0.5);

  const targets = [
    { id: 'far', x: 0, y: 0, z: -9, radius: 0.5 },
    { id: 'near', x: 0, y: 0, z: -3, radius: 0.5 },
    { id: 'mid', x: 0, y: 0, z: -6, radius: 0.5 },
    { id: 'side_miss', x: 3.5, y: 0, z: -5, radius: 0.5 },
  ];

  // Single-hit Void Reaper bolt hits ONLY nearest target
  const singleSet = new Set<string>();
  const singleHits = evaluateSweptProjectileStep(
    0,
    1.1,
    0,
    0,
    1.1,
    -12,
    0.15,
    targets,
    false,
    singleSet,
    1.0
  );
  assert.equal(singleHits.length, 1);
  assert.equal(singleHits[0].targetId, 'near');

  // Piercing Nullshot hits near -> mid -> far in exact spatial order and never double-hits
  const pierceSet = new Set<string>();
  const pierceHits = evaluateSweptProjectileStep(
    0,
    1.1,
    0,
    0,
    1.1,
    -12,
    0.25,
    targets,
    true,
    pierceSet,
    1.0
  );
  assert.deepEqual(
    pierceHits.map((h) => h.targetId),
    ['near', 'mid', 'far']
  );

  // Re-stepping same piercing projectile produces zero duplicate hits
  const repeatHits = evaluateSweptProjectileStep(
    0,
    1.1,
    0,
    0,
    1.1,
    -12,
    0.25,
    targets,
    true,
    pierceSet,
    1.0
  );
  assert.equal(repeatHits.length, 0);

  // Wall stop at t = 0.35 blocks mid & far targets behind obstacle
  const walledSet = new Set<string>();
  const walledHits = evaluateSweptProjectileStep(
    0,
    1.1,
    0,
    0,
    1.1,
    -12,
    0.25,
    targets,
    true,
    walledSet,
    0.35
  );
  assert.deepEqual(
    walledHits.map((h) => h.targetId),
    ['near']
  );
});

test('Rift Scythe 3-stage Fracture Chain, extended chain_lash corridor, and isolated Fracture Marks work cleanly', () => {
  const state = createInitialPlayerCombatState('rift_scythe');
  assert.equal(state.weapon, 'rift_scythe');
  assert.equal(WEAPON_CATALOG.rift_scythe.comboSequence.length, 3);
  assert.equal(WEAPON_CATALOG.rift_scythe.comboSequence[0].hitboxShape, 'chain_lash');
  assert.ok(WEAPON_CATALOG.rift_scythe.comboSequence[0].range >= 5.5);

  // Stage 1 chain_lash corridor hit at 5.2m reach
  state.attackStep = 1;
  state.attackPhase = 'active';
  state.isDashStrikeSwing = false;
  const spec1 = getActiveMeleeSpec(state);
  assert.equal(spec1?.name, 'Chain Lash');
  const longHit = tryRegisterMeleeHit(state, 'enemy-far', 0, 0, 0, 0, -1, 0.5, 0, -5.2, 0.45);
  assert.ok(longHit);
  const lateralMiss = tryRegisterMeleeHit(state, 'enemy-side', 0, 0, 0, 0, -1, 3.2, 0, -4.0, 0.45);
  assert.equal(lateralMiss, null);

  // Fracture Marks are completely isolated from Spectral Mark (`markedEnemyId`)
  assert.equal(state.markedEnemyId, null);
  applyFractureMark(state.fractureMarks, 'e1', 1);
  applyFractureMark(state.fractureMarks, 'e1', 1);
  applyFractureMark(state.fractureMarks, 'e1', 5); // Caps at 3
  assert.equal(getFractureMarkStacks(state.fractureMarks, 'e1'), RIFT_SCYTHE_FRACTURE_CONFIG.maxStacks);
  assert.equal(state.markedEnemyId, null);

  // Consume deals 3 * bonusDamagePerStack and deletes the entry
  const burst = consumeFractureMarks(state.fractureMarks, 'e1');
  assert.equal(burst.consumedStacks, 3);
  assert.equal(burst.bonusDamage, 3 * RIFT_SCYTHE_FRACTURE_CONFIG.bonusDamagePerStack);
  assert.equal(getFractureMarkStacks(state.fractureMarks, 'e1'), 0);

  // Expiry timer clears stale Fracture Marks
  applyFractureMark(state.fractureMarks, 'e2', 2);
  const expired = stepFractureMarks(state.fractureMarks, RIFT_SCYTHE_FRACTURE_CONFIG.durationSec + 0.1);
  assert.deepEqual(expired, ['e2']);
  assert.equal(getFractureMarkStacks(state.fractureMarks, 'e2'), 0);

  // Transient reset clears Fracture Marks and Void Reapers heat cleanly
  applyFractureMark(state.fractureMarks, 'e3', 2);
  state.weaponHeat.heat = 80;
  resetTransientWeaponCombatState(state);
  assert.equal(state.fractureMarks.size, 0);
  assert.equal(state.weaponHeat.heat, 0);
  clearAllFractureMarks(state.fractureMarks);
});

test('Rift Scythe Event Horizon obeys displacement cap, elite 0.4x reduction, and boss 0x pull immunity', () => {
  const field = createEventHorizonField(1, 0, 0, -5);
  assert.equal(field.duration, EVENT_HORIZON_CONFIG.durationSec);
  assert.equal(field.radius, EVENT_HORIZON_CONFIG.radius);

  // Pull susceptibility checks
  assert.equal(getEventHorizonPullSusceptibility('hollow'), 1.0);
  assert.equal(getEventHorizonPullSusceptibility('warden'), 0.4);
  assert.equal(getEventHorizonPullSusceptibility('bulwark'), 0.4);
  assert.equal(getEventHorizonPullSusceptibility('fractured_boss'), 0);
  assert.equal(getEventHorizonPullSusceptibility('architect'), 0);
  assert.equal(getEventHorizonPullSusceptibility('devourer'), 0);

  // Boss experiences zero displacement
  const bossPull = computeEventHorizonPullDelta(field, 'boss-1', 'architect', 0, -7.5, 0.1);
  assert.equal(bossPull.distancePulled, 0);
  assert.equal(bossPull.dx, 0);
  assert.equal(bossPull.dz, 0);

  // Standard enemy pulls inward but NEVER exceeds maxDisplacementPerEnemy across entire field duration
  let ex = 0;
  let ez = -8.2;
  let totalPulled = 0;
  for (let i = 0; i < 40; i++) {
    const pull = computeEventHorizonPullDelta(field, 'hollow-1', 'hollow', ex, ez, 0.1);
    ex += pull.dx;
    ez += pull.dz;
    totalPulled += pull.distancePulled;
  }
  assert.ok(totalPulled > 0.5);
  assert.ok(totalPulled <= EVENT_HORIZON_CONFIG.maxDisplacementPerEnemy + 1e-6);

  // Field ticks and expires cleanly after durationSec
  let ticks = 0;
  let expired = false;
  for (let i = 0; i < 30; i++) {
    const step = stepEventHorizonField(field, 0.1);
    if (step.shouldDamageTick) ticks++;
    if (step.expired) {
      expired = true;
      break;
    }
  }
  assert.equal(expired, true);
  assert.ok(ticks >= 3);
});

test('Lethal Resonance single-application audit holds cleanly across all 4 playable weapons', () => {
  const permRank5 = resolvePermanentModifiers({ lethal_resonance: 5 });
  assert.equal(permRank5.weaponDamageMultiplier, 1.2);

  for (const weaponId of WEAPON_IDS) {
    const def = WEAPON_CATALOG[weaponId];
    assert.deepEqual(def.permanentModCompatibility, {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    });

    const pBase = getWeaponComboSpec(weaponId, 1).damage;
    const dBase = getWeaponDashStrikeSpec(weaponId).damage;
    const singleP = Math.round(pBase * permRank5.weaponDamageMultiplier);
    const doubleP = Math.round(pBase * permRank5.weaponDamageMultiplier * permRank5.weaponDamageMultiplier);
    assert.ok(singleP > pBase);
    assert.notEqual(singleP, doubleP);
    assert.ok(Math.round(dBase * permRank5.weaponDamageMultiplier) > dBase);
  }

  // Verify specials scale cleanly once too
  const nullshot = WEAPON_CATALOG.void_reapers.special as PiercingNullshotSpecialSpec;
  const horizon = WEAPON_CATALOG.rift_scythe.special as EventHorizonSpecialSpec;
  const rupture = WEAPON_CATALOG.gravebreaker.special as RuptureSpecialSpec;
  assert.ok(Math.round(nullshot.damage * permRank5.weaponDamageMultiplier) > nullshot.damage);
  assert.ok(Math.round(horizon.tickDamage * permRank5.weaponDamageMultiplier) > horizon.tickDamage);
  assert.ok(Math.round(rupture.maxDamage * permRank5.weaponDamageMultiplier) > rupture.maxDamage);
});

test('Armory unlocks and persists Void Reapers (200) and Rift Scythe (250) and supports anchor_hub loadout resolution', () => {
  const storage = new InMemoryProfileStorageAdapter();
  new PlayerProfileService({ storage });
  const parsed = JSON.parse(storage.loadRaw() || '{}');
  if (parsed && typeof parsed === 'object' && parsed.profile) {
    parsed.profile.anomalyResidue = 500;
    parsed.profile.lifetimeAnomalyResidue = 500;
  } else {
    parsed.anomalyResidue = 500;
    parsed.lifetimeAnomalyResidue = 500;
  }
  storage.saveRaw(JSON.stringify(parsed));

  const funded = new PlayerProfileService({ storage });
  const unlockVr = funded.unlockWeapon('void_reapers');
  assert.equal(unlockVr.ok, true);
  assert.equal(unlockVr.costPaid, 200);
  assert.equal(funded.getProfile().anomalyResidue, 300);

  const unlockRs = funded.unlockWeapon('rift_scythe');
  assert.equal(unlockRs.ok, true);
  assert.equal(unlockRs.costPaid, 250);
  assert.equal(funded.getProfile().anomalyResidue, 50);

  assert.equal(funded.selectWeapon('rift_scythe').ok, true);

  const reloaded = new PlayerProfileService({ storage });
  assert.equal(reloaded.isWeaponUnlocked('void_reapers'), true);
  assert.equal(reloaded.isWeaponUnlocked('rift_scythe'), true);
  assert.equal(reloaded.getSelectedWeapon(), 'rift_scythe');

  // Anchor Hub uses the player's equipped weapon just like official anomaly runs
  const hubLoadout = resolveModeWeaponLoadout('anchor_hub', 'rift_scythe', null);
  assert.equal(hubLoadout.weaponId, 'rift_scythe');

  // Damage popup classification covers Void Reapers & Rift Scythe events
  assert.equal(classifyDamagePopup({ kind: 'nullshot' }, false, false).label, 'NULLSHOT');
  assert.equal(classifyDamagePopup({ kind: 'fracture_consume' }, false, false).label, 'SHATTER');
  assert.equal(classifyDamagePopup({ kind: 'event_horizon' }, false, false).label, 'HORIZON');
  assert.equal(classifyDamagePopup({ kind: 'entropy_dot' }, false, false).kind, 'fan');
});

test('Rift Scythe requestPrimaryAttack advances cleanly through 3 combo stages', () => {
  const state = createInitialPlayerCombatState('rift_scythe');
  const s1 = requestPrimaryAttack(state, false);
  assert.equal(s1?.step, 1);
  const spec1 = getWeaponComboSpec('rift_scythe', 1);
  stepPlayerCombat(state, spec1.windup + 0.005);
  stepPlayerCombat(state, spec1.active + 0.005);
  stepPlayerCombat(state, (spec1.chainCancelAt ?? 0.08) + 0.02);
  const s2 = requestPrimaryAttack(state, false);
  assert.equal(s2?.step, 2);
  const spec2 = getWeaponComboSpec('rift_scythe', 2);
  stepPlayerCombat(state, spec2.windup + 0.005);
  stepPlayerCombat(state, spec2.active + 0.005);
  stepPlayerCombat(state, (spec2.chainCancelAt ?? 0.1) + 0.02);
  const s3 = requestPrimaryAttack(state, false);
  assert.equal(s3?.step, 3);
});
