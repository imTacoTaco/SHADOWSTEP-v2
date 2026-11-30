import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeathLogSummary,
  computeRunPerformanceMetrics,
  createDamageHistoryState,
  formatAttackKindLabel,
  getCauseCategoryLabel,
  getTacticalHintForCause,
  recordDamageEvent,
} from './deathLog';
import type { DamageSourceKind, RunStats } from './types';

test('recordDamageEvent and buildDeathLogSummary accurately capture enemy combat defeat with overkill and share', () => {
  const history = createDamageHistoryState();

  recordDamageEvent(history, {
    timestampSec: 4.2,
    rawDamage: 18,
    appliedDamage: 18,
    hpBefore: 100,
    hpAfter: 82,
    source: {
      category: 'enemy',
      sourceName: 'Sanctum Sentinel',
      abilityName: formatAttackKindLabel('quick_slash'),
      attackKind: 'quick_slash',
      variant: 'sentinel',
      locationName: 'The Shattered Crossing',
    },
  });

  recordDamageEvent(history, {
    timestampSec: 8.5,
    rawDamage: 24,
    appliedDamage: 24,
    hpBefore: 82,
    hpAfter: 58,
    source: {
      category: 'enemy',
      sourceName: 'Ash Stalker',
      abilityName: formatAttackKindLabel('stalker_quick_slash'),
      attackKind: 'stalker_quick_slash',
      variant: 'ash_stalker',
      locationName: 'The Shattered Crossing',
    },
  });

  recordDamageEvent(history, {
    timestampSec: 11.1,
    rawDamage: 24,
    appliedDamage: 24,
    hpBefore: 58,
    hpAfter: 34,
    source: {
      category: 'enemy',
      sourceName: 'Ash Stalker',
      abilityName: formatAttackKindLabel('stalker_dagger_combo'),
      attackKind: 'stalker_dagger_combo',
      variant: 'ash_stalker',
      locationName: 'The Shattered Crossing',
    },
  });

  recordDamageEvent(history, {
    timestampSec: 15.0,
    rawDamage: 20,
    appliedDamage: 20,
    hpBefore: 34,
    hpAfter: 14,
    source: {
      category: 'environment',
      sourceName: 'Abyssal Sigil (Void Acolyte)',
      abilityName: formatAttackKindLabel('abyssal_sigil'),
      attackKind: 'abyssal_sigil',
      locationName: 'The Shattered Crossing',
    },
  });

  const fatalEntry = recordDamageEvent(history, {
    timestampSec: 19.4,
    rawDamage: 26,
    appliedDamage: 14,
    hpBefore: 14,
    hpAfter: 0,
    source: {
      category: 'enemy',
      sourceName: 'Ash Stalker',
      abilityName: formatAttackKindLabel('stalker_pounce'),
      attackKind: 'stalker_pounce',
      variant: 'ash_stalker',
      locationName: 'The Shattered Crossing',
    },
  });

  const summary = buildDeathLogSummary(history, fatalEntry, 14, 100);

  assert.equal(summary.causeCategory, 'enemy');
  assert.equal(getCauseCategoryLabel(summary.causeCategory), 'Enemy Combat');
  assert.equal(summary.sourceName, 'Ash Stalker');
  assert.equal(summary.abilityName, 'Shadow Pounce');
  assert.equal(summary.fatalDamage, 14);
  assert.equal(summary.rawFatalDamage, 26);
  assert.equal(summary.overkillDamage, 12);
  assert.equal(summary.totalHitsTaken, 5);
  assert.equal(summary.totalDamageFromKiller, 62);
  assert.equal(summary.damageSharePct, 62);
  assert.equal(summary.recentHits.length, 4);
  assert.equal(summary.recentHits[0].abilityName, 'Twin-Blade Slash');
  assert.equal(summary.recentHits[3].fatal, true);
  assert.equal(summary.recentHits[3].abilityName, 'Shadow Pounce');
  assert.ok(summary.tacticalHint.length > 10);
});

test('buildDeathLogSummary classifies environmental hazard defeats cleanly', () => {
  const history = createDamageHistoryState();
  const fatalEntry = recordDamageEvent(history, {
    timestampSec: 27.6,
    rawDamage: 30,
    appliedDamage: 22,
    hpBefore: 22,
    hpAfter: 0,
    source: {
      category: 'environment',
      sourceName: 'Abyssal Sigil (Void Acolyte)',
      abilityName: formatAttackKindLabel('abyssal_sigil'),
      attackKind: 'abyssal_sigil',
      locationName: 'Sector B2 Garage',
    },
  });

  const summary = buildDeathLogSummary(history, fatalEntry, 22, 100);
  assert.equal(summary.causeCategory, 'environment');
  assert.equal(getCauseCategoryLabel(summary.causeCategory), 'Environment Hazard');
  assert.equal(summary.sourceName, 'Abyssal Sigil (Void Acolyte)');
  assert.equal(summary.abilityName, 'Ground Hazard Detonation');
  assert.equal(summary.overkillDamage, 8);
  assert.equal(summary.locationName, 'Sector B2 Garage');
  assert.match(summary.tacticalHint, /sigil/i);
});

test('all DamageSourceKind values resolve to non-empty readable labels and tactical hints', () => {
  const kinds: DamageSourceKind[] = [
    'quick_slash',
    'two_hit_combo',
    'gap_closer',
    'cleave',
    'overhead_slam',
    'exemplar_three_hit',
    'sanctum_judgment',
    'stalker_quick_slash',
    'stalker_dagger_combo',
    'stalker_pounce',
    'void_bolt',
    'abyssal_sigil',
    'void_pulse',
    'abyss_fall',
    'environment_hazard',
  ];

  for (const kind of kinds) {
    const label = formatAttackKindLabel(kind);
    const hint = getTacticalHintForCause(
      kind,
      kind === 'abyssal_sigil' || kind === 'abyss_fall' || kind === 'environment_hazard'
        ? 'environment'
        : 'enemy'
    );
    assert.ok(label.length >= 4, `Expected label for ${kind}`);
    assert.ok(hint.length >= 16, `Expected hint for ${kind}`);
  }
});

test('computeRunPerformanceMetrics calculates DPS, average hit taken, and exchange ratio safely', () => {
  const stats: RunStats = {
    elapsedSeconds: 40,
    kills: 3,
    markedKills: 2,
    shadowBlinks: 4,
    damageDealt: 560,
    damageTaken: 100,
    maxCombo: 9,
    waveReached: 2,
    sealsActivated: 1,
    discoveriesFound: 1,
  };

  const metrics = computeRunPerformanceMetrics(stats, 5);
  assert.equal(metrics.avgDps, 14);
  assert.equal(metrics.avgHitTaken, 20);
  assert.equal(metrics.damageRatio, 5.6);
  assert.equal(metrics.survivalSeconds, 40);

  const zeroMetrics = computeRunPerformanceMetrics(
    { ...stats, elapsedSeconds: 0.2, damageDealt: 25, damageTaken: 0 },
    0
  );
  assert.equal(zeroMetrics.avgDps, 25);
  assert.equal(zeroMetrics.avgHitTaken, 0);
  assert.equal(zeroMetrics.damageRatio, 25);
});
