import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HADES_SKILLS_CONFIG,
  addCallGaugeFromCombat,
  canActivateHadesCall,
  createInitialHadesSkillsState,
  getBoilingBloodMultiplier,
  getFilledCallSegments,
  lodgeCastCrystalInEnemy,
  releaseLodgedCrystalsOnEnemyDeath,
  resetHadesCastForChamber,
  stepHadesSkills,
  tryActivateHadesCall,
  tryConsumeCastCrystal,
} from './hadesSkills';

test('Hades Cast lifecycle: fire 3 crystals -> lodge -> Boiling Blood bonus -> drop on kill -> magnet pickup', () => {
  const s = createInitialHadesSkillsState();
  assert.equal(s.availableCrystals, 3);
  assert.equal(getBoilingBloodMultiplier(s, 'e1'), 1.0);

  // Fire 1st crystal
  const c1 = tryConsumeCastCrystal(s);
  assert.equal(c1.fired, true);
  assert.equal(s.availableCrystals, 2);

  // Immediate spam blocked by short castCooldown
  assert.equal(tryConsumeCastCrystal(s).fired, false);

  // Lodge inside enemy e1 -> triggers Boiling Blood +35%
  lodgeCastCrystalInEnemy(s, 'e1');
  assert.equal(getBoilingBloodMultiplier(s, 'e1'), 1 + HADES_SKILLS_CONFIG.boilingBloodBaseBonus);

  // Cooldown ticks down, fire & lodge 2nd crystal -> +45%
  stepHadesSkills(s, 0.3, { x: 0, y: 0, z: 0 }, () => ({ x: 8, y: 0, z: 0 }));
  assert.equal(tryConsumeCastCrystal(s).fired, true);
  lodgeCastCrystalInEnemy(s, 'e1');
  assert.ok(
    Math.abs(getBoilingBloodMultiplier(s, 'e1') - 1.45) < 0.001,
    '2 lodged crystals should grant +45% Boiling Blood damage'
  );

  // Enemy dies -> both lodged crystals drop onto the floor!
  const released = releaseLodgedCrystalsOnEnemyDeath(s, 'e1', 5, 0, 0);
  assert.equal(released, 2);
  assert.equal(s.droppedCrystals.length, 2);
  assert.equal(getBoilingBloodMultiplier(s, 'e1'), 1.0);

  // During 0.22s landing grace, crystals stay visible before magnetizing; once past grace they snap into player!
  const graceStep = stepHadesSkills(s, 0.1, { x: 2.5, y: 0, z: 0 }, () => null);
  assert.equal(graceStep.pickedUpCrystals, 0);
  const pickupStep = stepHadesSkills(s, 0.2, { x: 3.5, y: 0, z: 0 }, () => null);
  assert.equal(pickupStep.pickedUpCrystals, 2);
  assert.equal(s.availableCrystals, 3);
  assert.equal(s.droppedCrystals.length, 0);
});

test('Hades Cast crystals drop automatically on lodge expiry and refill on chamber reset', () => {
  const s = createInitialHadesSkillsState();
  tryConsumeCastCrystal(s);
  lodgeCastCrystalInEnemy(s, 'e2');

  const step = stepHadesSkills(
    s,
    HADES_SKILLS_CONFIG.castLodgeDurationSec + 0.1,
    { x: 0, y: 0, z: 0 },
    () => ({ x: 10, y: 0, z: 0 })
  );
  assert.equal(step.expiredLodges, 1);
  assert.equal(s.droppedCrystals.length, 1);

  resetHadesCastForChamber(s);
  assert.equal(s.availableCrystals, 3);
  assert.equal(s.droppedCrystals.length, 0);
});

test('Hades Call charges across 4 segments and differentiates Partial Call vs Greater Call', () => {
  const s = createInitialHadesSkillsState();
  assert.equal(canActivateHadesCall(s), false);
  assert.equal(getFilledCallSegments(s), 0);

  // Charge 1 segment (25%)
  for (let i = 0; i < 5; i++) {
    addCallGaugeFromCombat(s, { isHeavyHit: false });
  }
  assert.equal(getFilledCallSegments(s), 1);
  assert.equal(canActivateHadesCall(s), true);

  // Partial Call activation
  const partial = tryActivateHadesCall(s);
  assert.equal(partial.activated, true);
  assert.equal(partial.isGreater, false);
  assert.equal(partial.segmentsSpent, 1);
  assert.equal(s.callActive, true);
  assert.equal(s.callGauge, 0);

  // Storm bolts trigger while active, and Call ends cleanly
  const boltStep = stepHadesSkills(s, 0.1, { x: 0, y: 0, z: 0 }, () => null);
  assert.equal(boltStep.shouldFireCallBolt, true);
  const endStep = stepHadesSkills(s, partial.durationSec + 0.5, { x: 0, y: 0, z: 0 }, () => null);
  assert.equal(endStep.callEnded, true);
  assert.equal(s.callActive, false);

  // Charge to 100% (4 segments) for Greater Call!
  for (let i = 0; i < 12; i++) {
    addCallGaugeFromCombat(s, { isHeavyHit: true, isKill: true });
  }
  assert.equal(s.callGauge, 100);
  assert.equal(getFilledCallSegments(s), 4);

  const greater = tryActivateHadesCall(s);
  assert.equal(greater.activated, true);
  assert.equal(greater.isGreater, true);
  assert.equal(greater.segmentsSpent, 4);
  assert.ok(greater.burstDamage > partial.burstDamage * 1.8);
  assert.ok(greater.durationSec > partial.durationSec);
});
