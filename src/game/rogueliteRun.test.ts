import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANOMALY_RUN_TOTAL_CHAMBERS,
  applyChosenBoon,
  computeBoonModifiers,
  createInitialAnomalyRunState,
  generateChamberDoors,
  getChamberBlueprint,
  rollBoonOffers,
  tryTriggerPhaseDefiance,
} from './rogueliteRun';

test('Anomaly Run progresses across all 3 urban scenes from Sector B2 -> Line 04 Subway -> Spire 404 Boss', () => {
  const c1 = getChamberBlueprint(1);
  const c3 = getChamberBlueprint(3);
  const c5 = getChamberBlueprint(ANOMALY_RUN_TOTAL_CHAMBERS);

  assert.equal(c1.sceneId, 'urban_garage');
  assert.equal(c1.isBossChamber, false);
  assert.ok(c1.waves.length >= 2);
  assert.ok(c1.waves.flat().some((s) => s.variant === 'hollow'));
  assert.ok(c1.waves.flat().some((s) => s.variant === 'warden'));

  assert.equal(c3.sceneId, 'urban_subway');
  assert.ok(c3.waves.flat().some((s) => s.variant === 'fractured'));

  assert.equal(c5.sceneId, 'urban_rooftop');
  assert.equal(c5.isBossChamber, true);
  assert.ok(c5.waves.flat().some((s) => s.variant === 'fractured_boss'));
});

test('rollBoonOffers returns 3 distinct boons honoring door aspect bias and applyChosenBoon updates modifiers', () => {
  const run = createInitialAnomalyRunState(9001);
  const offers = rollBoonOffers(run, 'spectral', 3);
  assert.equal(offers.length, 3);
  assert.equal(new Set(offers.map((o) => o.id)).size, 3);
  assert.equal(offers[0].aspect, 'spectral');

  const baseMods = computeBoonModifiers(run.activeBoons);
  const chosen = offers[0];
  applyChosenBoon(run, chosen);
  assert.equal(run.activeBoons.length, 1);
  assert.equal(run.boonDraftCompleted, true);

  const nextMods = computeBoonModifiers(run.activeBoons);
  // At least one combat stat must measurably improve after selecting a boon
  assert.notDeepEqual(nextMods, baseMods);
});

test('generateChamberDoors creates 2 distinct exit choices and transitions cleanly to boss chamber', () => {
  const run = createInitialAnomalyRunState(404);
  const doors1 = generateChamberDoors(run);
  assert.equal(doors1.length, 2);
  assert.equal(doors1[0].id, 'left');
  assert.equal(doors1[1].id, 'right');
  assert.notEqual(doors1[0].rewardType, doors1[1].rewardType);
  assert.equal(doors1[0].targetChamber, 2);

  run.chamberNumber = 4;
  run.currentScene = 'urban_subway';
  const bossDoors = generateChamberDoors(run);
  assert.equal(bossDoors.length, 2);
  assert.equal(bossDoors[0].targetScene, 'urban_rooftop');
  assert.equal(bossDoors[1].targetScene, 'urban_rooftop');
  assert.equal(bossDoors[0].targetChamber, 5);

  run.chamberNumber = 5;
  assert.equal(generateChamberDoors(run).length, 0);
});

test('Phase Defiance rescues the player once per run with 45% Vitality and then exhausts', () => {
  const run = createInitialAnomalyRunState(77);
  const first = tryTriggerPhaseDefiance(run, 100);
  assert.equal(first.triggered, true);
  assert.equal(first.restoredHp, 45);
  assert.equal(run.phaseDefiances, 0);

  const second = tryTriggerPhaseDefiance(run, 100);
  assert.equal(second.triggered, false);
  assert.equal(second.restoredHp, 0);
});
