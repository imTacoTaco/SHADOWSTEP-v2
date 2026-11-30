import type {
  DamageLogEntry,
  DamageSourceCategory,
  DamageSourceInfo,
  DamageSourceKind,
  DeathLogSummary,
  RunStats,
} from './types';

export interface DamageHistoryState {
  nextId: number;
  entries: DamageLogEntry[];
  totalHitsTaken: number;
  damageBySource: Record<string, number>;
}

export interface RunPerformanceMetrics {
  avgDps: number;
  avgHitTaken: number;
  damageRatio: number;
  survivalSeconds: number;
}

const MAX_STORED_ENTRIES = 24;
const RECENT_HITS_SUMMARY_LIMIT = 4;

const ATTACK_KIND_LABELS: Record<DamageSourceKind, string> = {
  quick_slash: 'Quick Slash',
  two_hit_combo: 'Two-Hit Combo',
  gap_closer: 'Lunging Thrust',
  cleave: 'Sweeping Cleave',
  overhead_slam: 'Overhead Slam',
  exemplar_three_hit: 'Sanctum Three-Hit Combo',
  sanctum_judgment: 'Sanctum Judgment',
  stalker_quick_slash: 'Twin-Blade Slash',
  stalker_dagger_combo: 'Flanker Dagger Combo',
  stalker_pounce: 'Shadow Pounce',
  void_bolt: 'Void Bolt',
  abyssal_sigil: 'Ground Hazard Detonation',
  void_pulse: 'Void Pulse',
  whisper_orb: 'Whisper Anomaly Bolt',
  revenant_lunge: 'Revenant Flank Lunge',
  bulwark_cleave: 'Bulwark Shield Cleave',
  conduit_link: 'Conduit Resonance Pulse',
  architect_lance: 'Architect Rift Lance',
  architect_lattice: 'Spatial Lattice Collapse',
  devourer_charge: 'Devourer Apex Charge',
  devourer_bite: 'Devourer Rift Maw',
  abyss_fall: 'Void Fall',
  environment_hazard: 'Environmental Hazard',
};

const TACTICAL_HINTS: Record<DamageSourceKind, string> = {
  quick_slash: 'Dash sideways as the blade winds back, then punish during recovery.',
  two_hit_combo: 'Wait out the second follow-up swing before committing to a full combo.',
  gap_closer: 'Sidestep perpendicular to the lunge line rather than retreating straight back.',
  cleave: 'Dash through or clear the front arc when the weapon sweeps wide.',
  overhead_slam: 'Clear the impact shockwave ahead of the slam or jump over the ground ring.',
  exemplar_three_hit: 'Hold Dash for the third heavy finisher, then counter while the Exemplar recovers.',
  sanctum_judgment: 'Dash or Shadow Blink inside the hollow inner eye before the outer ring detonates.',
  stalker_quick_slash: 'Keep spacing against flank angles and interrupt with Spectral Fan.',
  stalker_dagger_combo: 'Avoid trading into both strikes; dash out and mark the Stalker for a Blink counter.',
  stalker_pounce: 'Break line of charge with a lateral Dash as the Stalker crouches to leap.',
  void_bolt: 'Use pillars for cover or strafe laterally—Void Bolts travel straight and do not home.',
  abyssal_sigil: 'Move outside the violet ground sigil before the expanding inner ring fills.',
  void_pulse: 'Back off briefly after pressuring a Void Acolyte to bait out its defensive pulse.',
  whisper_orb: 'Interrupt The Whisper while it channels its cast or step laterally across its firing lane.',
  revenant_lunge: 'Dash perpendicular to The Revenant lunge telegraph and punish its exposed recovery.',
  bulwark_cleave: 'Dash behind The Bulwark to bypass its front tower shield, or pierce it with Nullshot.',
  conduit_link: 'Prioritize staggering or eliminating The Conduit first to sever protective links.',
  architect_lance: 'Strafe cleanly across The Architect rift lances and punish between spatial lattice casts.',
  architect_lattice: 'Use the open geometric lanes between Spatial Lattice nodes before detonation.',
  devourer_charge: 'Dash sideways off The Devourer charge line and unload heavy hits during its skid recovery.',
  devourer_bite: 'Keep lateral angles during close brawls and evade the heavy jaw windup.',
  abyss_fall: 'Watch ledge edges during dashes and keep footing on solid walkways.',
  environment_hazard: 'Watch arena telegraphs and reposition onto clear ground before detonation.',
};

export function formatAttackKindLabel(kind: DamageSourceKind): string {
  return ATTACK_KIND_LABELS[kind] ?? 'Direct Strike';
}

export function getCauseCategoryLabel(category: DamageSourceCategory): string {
  return category === 'environment' ? 'Environment Hazard' : 'Enemy Combat';
}

export function getTacticalHintForCause(
  kind: DamageSourceKind,
  category: DamageSourceCategory
): string {
  if (kind in TACTICAL_HINTS) {
    return TACTICAL_HINTS[kind];
  }
  return category === 'environment'
    ? TACTICAL_HINTS.environment_hazard
    : 'Read enemy windups and save Dash or Shadow Blink to evade lethal strikes.';
}

export function createDamageHistoryState(): DamageHistoryState {
  return {
    nextId: 1,
    entries: [],
    totalHitsTaken: 0,
    damageBySource: {},
  };
}

export interface RecordDamageInput {
  timestampSec: number;
  rawDamage: number;
  appliedDamage: number;
  hpBefore: number;
  hpAfter: number;
  source: DamageSourceInfo;
}

export function recordDamageEvent(
  history: DamageHistoryState,
  input: RecordDamageInput
): DamageLogEntry {
  const safeDamage = Math.max(0, Math.round(input.appliedDamage));
  const safeRawDamage = Math.max(safeDamage, Math.round(input.rawDamage));
  const safeHpAfter = Math.max(0, Math.round(input.hpAfter));
  const fatal = safeHpAfter <= 0;

  const entry: DamageLogEntry = {
    id: history.nextId++,
    timestampSec: Math.max(0, input.timestampSec),
    category: input.source.category,
    sourceName: input.source.sourceName,
    abilityName: input.source.abilityName,
    attackKind: input.source.attackKind,
    damage: safeDamage,
    rawDamage: safeRawDamage,
    hpAfter: safeHpAfter,
    fatal,
    locationName: input.source.locationName,
  };

  history.entries.push(entry);
  if (history.entries.length > MAX_STORED_ENTRIES) {
    history.entries.splice(0, history.entries.length - MAX_STORED_ENTRIES);
  }
  history.totalHitsTaken += 1;
  history.damageBySource[entry.sourceName] =
    (history.damageBySource[entry.sourceName] ?? 0) + safeDamage;

  return entry;
}

export function buildDeathLogSummary(
  history: DamageHistoryState,
  fatalEntry: DamageLogEntry,
  hpBeforeFatal: number,
  totalRunDamageTaken: number
): DeathLogSummary {
  const loggedTotal = Object.values(history.damageBySource).reduce((sum, val) => sum + val, 0);
  const safeTotalTaken = Math.max(
    fatalEntry.damage,
    loggedTotal > 0 ? loggedTotal : Math.round(totalRunDamageTaken)
  );
  const totalFromKiller = Math.max(
    fatalEntry.damage,
    history.damageBySource[fatalEntry.sourceName] ?? fatalEntry.damage
  );
  const damageSharePct =
    safeTotalTaken > 0
      ? Math.min(100, Math.max(1, Math.round((totalFromKiller / safeTotalTaken) * 100)))
      : 100;
  const overkillDamage = Math.max(0, Math.round(fatalEntry.rawDamage - Math.max(0, hpBeforeFatal)));
  const recentHits = history.entries.slice(-RECENT_HITS_SUMMARY_LIMIT).map((e) => ({ ...e }));

  return {
    causeCategory: fatalEntry.category,
    sourceName: fatalEntry.sourceName,
    abilityName: fatalEntry.abilityName,
    attackKind: fatalEntry.attackKind,
    fatalDamage: fatalEntry.damage,
    rawFatalDamage: fatalEntry.rawDamage,
    overkillDamage,
    timestampSec: fatalEntry.timestampSec,
    locationName: fatalEntry.locationName,
    recentHits,
    totalHitsTaken: Math.max(1, history.totalHitsTaken),
    totalDamageFromKiller: totalFromKiller,
    damageSharePct,
    tacticalHint: getTacticalHintForCause(fatalEntry.attackKind, fatalEntry.category),
  };
}

export function computeRunPerformanceMetrics(
  stats: RunStats,
  totalHitsTaken: number
): RunPerformanceMetrics {
  const survivalSeconds = Math.max(0, stats.elapsedSeconds);
  const avgDps =
    survivalSeconds >= 1
      ? Math.round(stats.damageDealt / survivalSeconds)
      : Math.round(stats.damageDealt);
  const avgHitTaken =
    totalHitsTaken > 0 ? Math.round(stats.damageTaken / totalHitsTaken) : 0;
  const damageRatio =
    stats.damageTaken > 0
      ? Number((stats.damageDealt / stats.damageTaken).toFixed(1))
      : Math.round(stats.damageDealt);

  return {
    avgDps,
    avgHitTaken,
    damageRatio,
    survivalSeconds,
  };
}
