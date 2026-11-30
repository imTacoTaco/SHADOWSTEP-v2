import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLocomotionPlaybackRate,
  crossedNormalizedPhase,
  detectFootContact,
  selectLocomotionTier,
} from './animationTiming';

test('selectLocomotionTier maps idle, walk, run (base 6.2 m/s), and sprint cleanly with hysteresis', () => {
  assert.equal(selectLocomotionTier(0.1, 'Idle', false), 'Idle');
  assert.equal(selectLocomotionTier(1.8, 'Idle', false), 'Walk');
  assert.equal(selectLocomotionTier(6.2, 'Walk', false), 'Run');
  assert.equal(selectLocomotionTier(10.0, 'Run', true), 'Sprint');
  // Hysteresis prevents rapid chatter near boundaries
  assert.equal(selectLocomotionTier(2.8, 'Run', false), 'Run');
  assert.equal(selectLocomotionTier(7.1, 'Sprint', true), 'Sprint');
  assert.equal(selectLocomotionTier(0.45, 'Idle', false), 'Idle');
});

test('computeLocomotionPlaybackRate stays within natural stride bounds', () => {
  const runRate = computeLocomotionPlaybackRate('Run', 6.2);
  assert.ok(runRate >= 1.0 && runRate <= 1.25, `expected natural Run rate near 1.15, got ${runRate}`);
  const sprintRate = computeLocomotionPlaybackRate('Sprint', 10.0);
  assert.ok(sprintRate >= 1.05 && sprintRate <= 1.3, `expected natural Sprint rate near 1.16, got ${sprintRate}`);
  assert.equal(computeLocomotionPlaybackRate('Idle', 0), 1.0);
});

test('crossedNormalizedPhase detects forward and wrap-around crossings accurately', () => {
  assert.equal(crossedNormalizedPhase(0.14, 0.21, 0.18), true);
  assert.equal(crossedNormalizedPhase(0.21, 0.28, 0.18), false);
  // Wrap around 0.96 -> 0.06 crosses 0.04
  assert.equal(crossedNormalizedPhase(0.96, 0.06, 0.04), true);
  // Wrap around 0.96 -> 0.02 does NOT cross 0.04
  assert.equal(crossedNormalizedPhase(0.96, 0.02, 0.04), false);
});

test('detectFootContact triggers alternating left and right footsteps on exact clip contact frames', () => {
  assert.deepEqual(detectFootContact('Walk', 0.15, 0.22), { triggered: true, foot: 'left' });
  assert.deepEqual(detectFootContact('Walk', 0.64, 0.72), { triggered: true, foot: 'right' });
  assert.deepEqual(detectFootContact('Run', 0.98, 0.06), { triggered: true, foot: 'left' });
  assert.deepEqual(detectFootContact('Run', 0.52, 0.61), { triggered: true, foot: 'right' });
  assert.deepEqual(detectFootContact('Sprint', 0.5, 0.58), { triggered: true, foot: 'right' });
  assert.deepEqual(detectFootContact('Idle', 0.1, 0.9), { triggered: false, foot: null });
});
