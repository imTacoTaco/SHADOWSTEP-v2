import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLowHpFxParams } from './lowHpFx';

test('computeLowHpFxParams returns inactive zeroed state for zero, negative, and NaN intensities', () => {
  for (const input of [0, -0.4, Number.NaN, -Infinity]) {
    const fx = computeLowHpFxParams(input);
    assert.equal(fx.active, false);
    assert.equal(fx.intensity, 0);
    assert.equal(fx.criticalTier, 'none');
    assert.equal(fx.vignetteBaseOpacity, 0);
    assert.equal(fx.aberrationShiftPx, 0);
    assert.equal(fx.aberrationOpacity, 0);
  }
});

test('computeLowHpFxParams intensifies vignette, chromatic aberration, and pulse rate monotonically', () => {
  const warning = computeLowHpFxParams(0.2);
  const critical = computeLowHpFxParams(0.55);
  const mortal = computeLowHpFxParams(0.95);

  assert.equal(warning.active, true);
  assert.equal(warning.criticalTier, 'warning');
  assert.equal(critical.criticalTier, 'critical');
  assert.equal(mortal.criticalTier, 'mortal');

  assert.ok(warning.vignetteBaseOpacity < critical.vignetteBaseOpacity);
  assert.ok(critical.vignetteBaseOpacity < mortal.vignetteBaseOpacity);

  assert.ok(warning.vignettePulseOpacity < critical.vignettePulseOpacity);
  assert.ok(critical.vignettePulseOpacity < mortal.vignettePulseOpacity);

  assert.ok(warning.aberrationShiftPx < critical.aberrationShiftPx);
  assert.ok(critical.aberrationShiftPx < mortal.aberrationShiftPx);

  assert.ok(warning.aberrationOpacity < critical.aberrationOpacity);
  assert.ok(critical.aberrationOpacity < mortal.aberrationOpacity);

  // Heartbeat period shortens (pulses faster) as HP gets lower
  assert.ok(warning.pulseDurationSec > critical.pulseDurationSec);
  assert.ok(critical.pulseDurationSec > mortal.pulseDurationSec);

  // Center combat space stays readable even at max intensity
  assert.ok(mortal.vignetteInnerClearPct >= 44);
});

test('computeLowHpFxParams clamps values above 1 safely', () => {
  const atOne = computeLowHpFxParams(1);
  const overOne = computeLowHpFxParams(2.5);
  assert.deepEqual(overOne, atOne);
  assert.equal(overOne.intensity, 1);
  assert.equal(overOne.criticalTier, 'mortal');
});
