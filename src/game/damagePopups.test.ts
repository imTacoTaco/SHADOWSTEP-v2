import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyDamagePopup,
  createDamagePopupEntity,
  evaluateDamagePopupVisual,
  stepDamagePopup,
} from './damagePopups';

test('classifyDamagePopup maps combo steps, fan, blink, mark detonation, and lethal hits accurately', () => {
  assert.deepEqual(classifyDamagePopup({ kind: 'dagger', step: 1 }, false, false), {
    kind: 'normal',
    label: undefined,
  });
  assert.deepEqual(classifyDamagePopup({ kind: 'dagger', step: 3 }, false, false), {
    kind: 'finisher',
    label: 'FINISHER',
  });
  assert.deepEqual(classifyDamagePopup({ kind: 'special_fan' }, false, false), {
    kind: 'fan',
    label: undefined,
  });
  assert.deepEqual(classifyDamagePopup({ kind: 'blink' }, false, true), {
    kind: 'finisher',
    label: 'BLINK · KILL',
  });
  assert.deepEqual(classifyDamagePopup({ kind: 'dagger', step: 3 }, true, false), {
    kind: 'mark',
    label: 'DETONATE',
  });
  assert.deepEqual(classifyDamagePopup({ kind: 'blink' }, true, true), {
    kind: 'mark',
    label: 'DETONATE · KILL',
  });
});

test('createDamagePopupEntity fans out consecutive hits on the same position cleanly', () => {
  const p1 = createDamagePopupEntity({
    id: 1,
    x: 0,
    y: 2,
    z: 0,
    amount: 16,
    kind: 'normal',
    dirX: 0,
    dirZ: -1,
  });
  const p2 = createDamagePopupEntity({
    id: 2,
    x: 0,
    y: 2,
    z: 0,
    amount: 20,
    kind: 'normal',
    dirX: 0,
    dirZ: -1,
  });
  const p3 = createDamagePopupEntity({
    id: 3,
    x: 0,
    y: 2,
    z: 0,
    amount: 34,
    kind: 'finisher',
    label: 'FINISHER',
    dirX: 0,
    dirZ: -1,
  });

  // Opposite lateral offsets prevent rapid 3-hit combos from stacking identically
  assert.notEqual(Math.sign(p1.x), Math.sign(p2.x));
  assert.ok(p3.vy > p1.vy, 'Finisher launches higher than normal hit');
  assert.ok(p3.maxAge > p1.maxAge, 'Finisher stays readable longer than normal hit');
});

test('stepDamagePopup decelerates upward velocity smoothly and expires at maxAge', () => {
  const pop = createDamagePopupEntity({
    id: 4,
    x: 1,
    y: 2,
    z: -3,
    amount: 45,
    kind: 'mark',
    label: 'DETONATE',
  });

  const startY = pop.y;
  const startVy = pop.vy;
  const alive1 = stepDamagePopup(pop, 0.12);
  assert.equal(alive1, true);
  assert.ok(pop.y > startY);
  assert.ok(pop.vy < startVy, 'Vertical speed should decelerate via drag');

  // Step past maxAge
  const aliveEnd = stepDamagePopup(pop, pop.maxAge + 0.1);
  assert.equal(aliveEnd, false);
});

test('evaluateDamagePopupVisual produces impact punch scale, opaque reading plateau, and clean fadeout', () => {
  const pop = createDamagePopupEntity({
    id: 5,
    x: 0,
    y: 2,
    z: 0,
    amount: 52,
    kind: 'mark',
    label: 'DETONATE',
  });

  // At impact peak (~7% of lifetime)
  pop.age = pop.maxAge * 0.07;
  const peak = evaluateDamagePopupVisual(pop);
  assert.ok(peak.scale > 1.45, `Expected strong impact punch scale, got ${peak.scale}`);
  assert.equal(peak.opacity, 1);

  // Mid-life reading plateau (~45% of lifetime)
  pop.age = pop.maxAge * 0.45;
  const mid = evaluateDamagePopupVisual(pop);
  assert.equal(mid.scale, 1);
  assert.equal(mid.opacity, 1);

  // Near expiry (~90% of lifetime)
  pop.age = pop.maxAge * 0.9;
  const fading = evaluateDamagePopupVisual(pop);
  assert.ok(fading.opacity > 0 && fading.opacity < 0.45);
  assert.ok(fading.scale < 1);
});

test('simultaneous mark detonation and stagger popups maintain clean vertical separation in flight', () => {
  const detonate = createDamagePopupEntity({
    id: 10,
    x: 0,
    y: 2.05,
    z: 0,
    amount: 40,
    kind: 'mark',
    label: 'DETONATE',
    dirX: 0,
    dirZ: -1,
  });
  const stagger = createDamagePopupEntity({
    id: 11,
    x: 0,
    y: 2.85,
    z: 0,
    amount: 0,
    kind: 'stagger',
    label: 'STAGGER',
    dirX: 0,
    dirZ: -1,
  });

  // Verify stagger stays clearly above detonate across initial flight frames
  for (let i = 0; i < 6; i++) {
    assert.ok(
      stagger.y - detonate.y >= 0.85,
      `Expected >= 0.85m vertical separation at step ${i}, got ${(stagger.y - detonate.y).toFixed(2)}m`
    );
    stepDamagePopup(detonate, 0.08);
    stepDamagePopup(stagger, 0.08);
  }
});
