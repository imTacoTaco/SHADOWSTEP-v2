import assert from 'node:assert/strict';
import test from 'node:test';
import {
  QUICK_TIPS,
  getNextQuickTipIndex,
  getQuickTipsForContext,
} from './quickTips';
import type { WeaponId } from './types';

test('getQuickTipsForContext prioritizes equipped weapon tip first in combat and excludes other weapons', () => {
  const weapons: WeaponId[] = [
    'spectral_daggers',
    'gravebreaker',
    'void_reapers',
    'rift_scythe',
  ];

  for (const weaponId of weapons) {
    const tips = getQuickTipsForContext('combat', weaponId);
    assert.ok(tips.length >= 4, `Expected at least 4 combat tips for ${weaponId}`);
    assert.equal(
      tips[0].weaponId,
      weaponId,
      `First combat tip should match equipped weapon ${weaponId}`
    );
    for (const tip of tips) {
      if (tip.weaponId) {
        assert.equal(
          tip.weaponId,
          weaponId,
          `Should not leak tip for ${tip.weaponId} while ${weaponId} is equipped`
        );
      }
    }
  }
});

test('getQuickTipsForContext returns hub-only and loading tips appropriately', () => {
  const hubTips = getQuickTipsForContext('hub', 'spectral_daggers');
  assert.ok(hubTips.length >= 3);
  assert.ok(hubTips.every((t) => t.contexts.includes('hub')));

  const loadingTips = getQuickTipsForContext('loading', 'gravebreaker');
  assert.ok(loadingTips.length >= 5);
  assert.equal(loadingTips[0].weaponId, 'gravebreaker');
});

test('all Quick Tips remain concise and minimalist (under 80 characters)', () => {
  for (const tip of QUICK_TIPS) {
    assert.ok(
      tip.text.length > 0 && tip.text.length <= 80,
      `Tip "${tip.id}" is too long (${tip.text.length} chars): ${tip.text}`
    );
  }
});

test('getNextQuickTipIndex wraps forward, backward, and handles empty lists safely', () => {
  assert.equal(getNextQuickTipIndex(0, 5, 1), 1);
  assert.equal(getNextQuickTipIndex(4, 5, 1), 0);
  assert.equal(getNextQuickTipIndex(0, 5, -1), 4);
  assert.equal(getNextQuickTipIndex(2, 0, 1), 0);
});
