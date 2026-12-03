export type CombatForm = 'assassin' | 'mage' | 'ranger' | 'warden';

/** Roguelite weapon selection (7 playable weapons including the 4 reference progression weapons). */
export type WeaponId =
  | 'spectral_daggers'
  | 'phase_blade'
  | 'void_bow'
  | 'resonance_staff'
  | 'gravebreaker'
  | 'void_reapers'
  | 'rift_scythe';

/** Data-driven Weapon Aspects (7 Base Aspects + 7 Alternate Aspects). */
export type WeaponAspectId =
  | 'aspect_daggers_phantom'
  | 'aspect_daggers_eclipse'
  | 'aspect_phase_iaido'
  | 'aspect_phase_phantom'
  | 'aspect_bow_hunter'
  | 'aspect_bow_tempest'
  | 'aspect_staff_harmonic'
  | 'aspect_staff_supernova'
  | 'aspect_gravebreaker_obsidian'
  | 'aspect_gravebreaker_cataclysm'
  | 'aspect_reapers_twin'
  | 'aspect_reapers_overclock'
  | 'aspect_scythe_tether'
  | 'aspect_scythe_singularity';

/** Anomaly Artifacts (Keepsake-style next-run loadout modifiers). */
export type ArtifactId =
  | 'artifact_fracture_prism'
  | 'artifact_bastion_seal'
  | 'artifact_gilded_shard'
  | 'artifact_momentum_coil'
  | 'artifact_entropy_vial'
  | 'artifact_resonance_core';

export type GamePhase =
  | 'title'
  | 'playing'
  | 'boon_select'
  | 'catalyst_select'
  | 'chamber_event'
  | 'paused'
  | 'victory'
  | 'defeat';

export type EnemyArchetype = 'warden' | 'lancer' | 'cantor';

export type EnemyRole =
  | 'pressure'
  | 'ranged'
  | 'area_denial'
  | 'defense'
  | 'support'
  | 'elite'
  | 'boss';

export type EnemyVariant =
  | 'sentinel'
  | 'exemplar'
  | 'ash_stalker'
  | 'void_acolyte'
  | 'hollow'
  | 'warden'
  | 'fractured'
  | 'fractured_boss'
  | 'whisper'
  | 'revenant'
  | 'bulwark'
  | 'conduit'
  | 'architect'
  | 'devourer';

/** Backward-compatible alias for all rigged enemy variants */
export type SentinelVariant = EnemyVariant;

export type MixedChallengeId = 'challenge_a' | 'challenge_b' | 'challenge_c' | 'challenge_d';

export type TestArenaId =
  | 'arena_all'
  | 'arena_stalker'
  | 'arena_sentinel'
  | 'arena_acolyte'
  | 'arena_exemplar';

export type UrbanSceneId =
  | 'urban_garage'
  | 'urban_subway'
  | 'urban_rooftop'
  | 'service_tunnel'
  | 'shopping_concourse'
  | 'loading_dock'
  | 'office_floor'
  | 'electrical_substation'
  | 'railway_platform';

export type PrototypeArenaId =
  | 'urban_garage'
  | 'urban_subway'
  | 'urban_rooftop'
  | 'anomaly_run'
  | 'service_tunnel'
  | 'shopping_concourse'
  | 'loading_dock'
  | 'office_floor'
  | 'electrical_substation'
  | 'railway_platform';

export type ArenaModeId = MixedChallengeId | TestArenaId | PrototypeArenaId;

export type ActiveWorldId = 'anchor_hub' | 'chapel' | UrbanSceneId;

export type EncounterMode = 'main' | 'anchor_hub' | 'tutorial_lobby' | ArenaModeId;

export type BoonAspect = 'spectral' | 'overdrive' | 'void';

/** M9.3: Six thematic Boon families */
export type BoonFamily =
  | 'fracture'
  | 'momentum'
  | 'entropy'
  | 'bastion'
  | 'void'
  | 'resonance';

/** Four-tier Boon rarity: Common (grey), Rare (blue), Epic (purple), Legendary (gold). ('exceptional' preserved as legacy alias for 'epic') */
export type BoonRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'exceptional';

export type CanonicalBoonRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type BoonId =
  // Original 12 Boons (preserved IDs)
  | 'phase_edge'
  | 'shatter_fan'
  | 'chain_blink'
  | 'rift_dash'
  | 'execution_protocol'
  | 'bloodlust_momentum'
  | 'breaker_strike'
  | 'dash_ambush'
  | 'aegis_pulse'
  | 'phantom_reflex'
  | 'static_detonation'
  | 'resonant_mark'
  // Fracture family additions
  | 'splinter_crit'
  | 'hemorrhage_edge'
  | 'expose_faultline'
  | 'finisher_cascade'
  // Momentum family additions
  | 'slipstream_cadence'
  | 'adrenaline_surge'
  | 'kinetic_rebound'
  | 'relentless_tempo'
  // Entropy family additions
  | 'corrosive_rift'
  | 'decay_cloud'
  | 'volatile_residue'
  | 'entropy_leech'
  // Bastion family additions
  | 'obsidian_ward'
  | 'second_wind'
  | 'fortified_stance'
  | 'reactive_barrier'
  // Void family additions
  | 'gravity_snare'
  | 'spatial_compression'
  | 'horizon_echo'
  | 'singularity_pulse'
  // Resonance weapon-specific transformations (all 4 weapons)
  | 'dagger_phantom_echo'
  | 'gravebreaker_seismic_charge'
  | 'gravebreaker_aftershock'
  | 'reapers_cryo_vent'
  | 'reapers_overclock_rail'
  | 'reapers_ricochet_pulse'
  | 'scythe_reaper_tether'
  | 'scythe_abyssal_harvest'
  // Synergy Boons (require 2 prerequisite Boons)
  | 'syn_shatterstorm'
  | 'syn_phantom_overdrive'
  | 'syn_entropy_singularity'
  | 'syn_iron_juggernaut'
  | 'syn_thermal_annihilation'
  | 'syn_reapers_horizon'
  // Legendary Boons (6 — one pinnacle mechanical reward per family with prerequisites)
  | 'leg_fracture_executioner'
  | 'leg_momentum_phantom_time'
  | 'leg_entropy_collapse'
  | 'leg_bastion_unbreakable'
  | 'leg_void_event_collapse'
  | 'leg_resonance_ascendant';

export type BoonBuildRelationKind =
  | 'synergy_active'
  | 'unlocks_synergy'
  | 'synergy_progress'
  | 'legendary_pinnacle'
  | 'weapon_evolution'
  | 'strengthens_build'
  | 'status_combo'
  | 'level_upgrade';

export interface BoonBuildRelationTag {
  kind: BoonBuildRelationKind;
  label: string;
  detail: string;
  accentHex: string;
  relatedSynergyId?: BoonId;
}

export interface BoonOffer {
  id: BoonId;
  name: string;
  aspect: BoonAspect;
  family: BoonFamily;
  rarity: BoonRarity;
  slotLabel: string;
  summary: string;
  detail: string;
  accentHex: string;
  weaponCompatibilityLabel?: string;
  isSynergy?: boolean;
  isLegendary?: boolean;
  synergyPrerequisites?: BoonId[];
  legendaryRequirementText?: string;
  currentStack?: number;
  maxStacks?: number;
  maxLevel?: number;
  levelable?: boolean;
  /** Exact current -> next numerical summary when leveling an owned Boon */
  nextLevelSummary?: string;
  /** Build-aware contextual highlights explaining how this offer fits the active build */
  buildRelations?: BoonBuildRelationTag[];
}

export interface ActiveBoon {
  id: BoonId;
  name: string;
  aspect: BoonAspect;
  family: BoonFamily;
  rarity: BoonRarity;
  level: number;
  maxLevel?: number;
  levelable?: boolean;
  accentHex: string;
  shortStat: string;
  isSynergy?: boolean;
  isLegendary?: boolean;
}

export interface CatalystOffer {
  boonId: BoonId;
  name: string;
  family: BoonFamily;
  rarity: BoonRarity;
  slotLabel: string;
  accentHex: string;
  currentLevel: number;
  nextLevel: number;
  maxLevel: number;
  currentSummary: string;
  nextSummary: string;
  deltaHighlight: string;
  detail: string;
}

export interface SynergyProgressInfo {
  synergyId: BoonId;
  name: string;
  family: BoonFamily;
  accentHex: string;
  prerequisites: [BoonId, BoonId];
  prerequisiteNames: [string, string];
  ownedCount: 0 | 1 | 2;
  ownedPrerequisiteIds: BoonId[];
  isActive: boolean;
  isEligible: boolean;
  summary: string;
  weaponCompatibilityLabel: string;
}

export interface ActiveTemporaryBuff {
  id: string;
  label: string;
  shortValue: string;
  accentHex: string;
  remainingSec: number;
  durationSec: number;
  stacks?: number;
  isReadyState?: boolean;
}

export interface ResolvedBuildStats {
  maxHp: number;
  weaponDamageBonusPct: number;
  specialDamageBonusPct: number;
  dashStrikeBonusPct: number;
  critChancePct: number;
  critMultiplier: number;
  poiseBreakBonusPct: number;
  damageMitigationPct: number;
  moveSpeedBonusPct: number;
  dashCharges: number;
  dashCooldownSec: number;
  specialCooldownReductionPct: number;
  entropyDps: number;
  healOnKill: number;
  healOnChamberClear: number;
  residueBonusPct: number;
}

export interface SynergyNotificationToast {
  seq: number;
  kind: 'eligible' | 'activated' | 'catalyst';
  title: string;
  subtitle: string;
  accentHex: string;
  opacity: number;
}

export type ChamberRewardType =
  | 'boon_spectral'
  | 'boon_overdrive'
  | 'boon_void'
  | 'anomaly_catalyst'
  | 'vitality'
  | 'boss'
  | 'sanctuary'
  | 'fracture_trial'
  | 'anomaly_cache'
  | 'corrupted_shrine'
  | 'elite_hunt';

export type SpecialChamberCategory =
  | 'combat'
  | 'elite_hunt'
  | 'sanctuary'
  | 'fracture_trial'
  | 'anomaly_cache'
  | 'corrupted_shrine'
  | 'boss';

export type RiskLevel = 'low' | 'standard' | 'high' | 'extreme';

export interface ChamberDoorOption {
  id: 'left' | 'right';
  targetScene: UrbanSceneId;
  targetChamber: number;
  sceneName: string;
  rewardType: ChamberRewardType;
  rewardLabel: string;
  rewardSubtext: string;
  accentHex: string;
  chamberCategory: SpecialChamberCategory;
  riskLevel: RiskLevel;
  riskLabel: string;
  riskModifiers: string[];
  x: number;
  y: number;
  z: number;
}

export interface ScreenDoorIndicator {
  id: 'left' | 'right';
  sceneName: string;
  rewardLabel: string;
  rewardSubtext: string;
  accentHex: string;
  chamberCategory: SpecialChamberCategory;
  riskLevel: RiskLevel;
  riskLabel: string;
  riskModifiers: string[];
  screenX: number;
  screenY: number;
  visible: boolean;
  inInteractRange: boolean;
}

export interface BossHudInfo {
  id: string;
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  poisePct: number;
  phase: 1 | 2 | 3;
  staggered: boolean;
}

export type HubStationId =
  | 'anchor_terminal'
  | 'armory_rack'
  | 'departure_gate'
  | 'records_terminal';

export interface HubInteractionPrompt {
  stationId: HubStationId;
  title: string;
  actionLabel: string;
  subtitle: string;
  keyHint: string;
  accentHex: string;
}

export type CorruptionModifierId =
  | 'glass_edge'
  | 'blood_harvest'
  | 'bound_step'
  | 'volatile_fissures';

export interface ActiveCorruptionModifier {
  id: CorruptionModifierId;
  name: string;
  benefitText: string;
  penaltyText: string;
  accentHex: string;
}

export interface NarrativeFragment {
  id: string;
  title: string;
  sectorTag: string;
  text: string;
}

export interface ChamberEventOption {
  id: string;
  label: string;
  benefit: string;
  costOrRisk: string;
  accentHex: string;
}

export interface ActiveChamberEventView {
  chamberNumber: number;
  category: Exclude<SpecialChamberCategory, 'combat' | 'boss' | 'elite_hunt'>;
  title: string;
  subtitle: string;
  description: string;
  resolved: boolean;
  resolvedSummary?: string;
  options: ChamberEventOption[];
  fragment: NarrativeFragment | null;
}

export type RegionId = 'entrance' | 'cloister' | 'sanctum' | 'abyssal_gate';

export type CheckpointId = 'cp_entrance' | 'cp_cloister' | 'cp_sanctum_gate';

export type SealId = 'seal_west' | 'seal_east' | 'seal_north';

export type DiscoveryId = 'disc_ossuary' | 'disc_reliquary' | 'disc_scriptorium';

export type AdventureEncounterId =
  | 'enc_entrance'
  | 'enc_cloister'
  | 'enc_sanctum'
  | 'enc_exemplar';

export type EnemyAttackKind =
  | 'quick_slash'
  | 'two_hit_combo'
  | 'gap_closer'
  | 'cleave'
  | 'overhead_slam'
  | 'exemplar_three_hit'
  | 'sanctum_judgment'
  | 'stalker_quick_slash'
  | 'stalker_dagger_combo'
  | 'stalker_pounce'
  | 'void_bolt'
  | 'abyssal_sigil'
  | 'void_pulse'
  | 'whisper_orb'
  | 'revenant_lunge'
  | 'bulwark_cleave'
  | 'conduit_link'
  | 'architect_lance'
  | 'architect_lattice'
  | 'devourer_charge'
  | 'devourer_bite';

export type AttackPhase = 'none' | 'windup' | 'active' | 'recovery';

export type EnemyAIState =
  | 'dormant'
  | 'patrol'
  | 'alert'
  | 'awakening'
  | 'idle'
  | 'pursue'
  | 'strafe'
  | 'reposition'
  | 'telegraph'
  | 'attack'
  | 'recover'
  | 'stagger'
  | 'dead';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface WalkableZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Base height at minZ (or uniform height when rampAxis is undefined) */
  y: number;
  /** Optional ramp slope along Z or X */
  rampAxis?: 'z' | 'x';
  yStart?: number;
  yEnd?: number;
}

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  blocksCamera?: boolean;
}

export interface ColliderCylinder {
  id: string;
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  blocksCamera?: boolean;
}

export interface ScreenEnemyIndicator {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  hp: number;
  maxHp: number;
  screenX: number;
  screenY: number;
  visible: boolean;
  marked: boolean;
  markRemaining: number;
  fractureMarks: number;
  fractureMarkRemaining: number;
  lodgedCrystals?: number;
  conduitLinked: boolean;
  shieldedFront: boolean;
  inBlinkRange: boolean;
  telegraphing: boolean;
  softTargeted: boolean;
}

export interface ScreenDamagePopup {
  id: number;
  amount: number;
  screenX: number;
  screenY: number;
  opacity: number;
  scale: number;
  tiltDeg: number;
  kind: 'normal' | 'fan' | 'finisher' | 'mark' | 'stagger';
  label?: string;
  isLethal?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  form: CombatForm;
  weaponId: WeaponId;
  weaponName: string;
  weaponSubtitle: string;
  weaponBasicName: string;
  weaponSpecialName: string;
  weaponSupportsMark: boolean;
  weaponSupportsBlink: boolean;
  // Data-driven Weapon Aspect & Anomaly Artifact run-start loadout
  aspectId: WeaponAspectId;
  aspectName: string;
  artifactId: ArtifactId | null;
  artifactName: string;
  chamberShieldActive: boolean;
  // M8.4B modular weapon resources
  weaponHeat: number;
  weaponMaxHeat: number;
  weaponOverheated: boolean;
  weaponOverheatRemaining: number;
  weaponOverheatDuration: number;
  weaponNullshotCharging: boolean;
  weaponNullshotChargeRatio: number;
  eventHorizonActive: boolean;
  eventHorizonRemaining: number;
  fractureMarkedEnemyCount: number;
  maxFractureStacksActive: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashCharges: number;
  dashMaxCharges: number;
  specialCooldown: number;
  specialMaxCooldown: number;
  specialCharging: boolean;
  specialChargeRatio: number;
  markCooldown: number;
  markMaxCooldown: number;
  blinkCooldown: number;
  blinkMaxCooldown: number;
  weaponSkillCooldown: number;
  weaponSkillMaxCooldown: number;
  novaCooldown: number;
  novaMaxCooldown: number;
  veilCooldown: number;
  veilMaxCooldown: number;
  veilActiveRemaining: number;
  // Hades-style Cast (3 Rift Crystals / Boiling Blood) & Call (4-Segment God Gauge)
  castAmmo: number;
  castMaxAmmo: number;
  castCooldown: number;
  castMaxCooldown: number;
  castDroppedCount: number;
  callGauge: number;
  callSegmentsReady: number;
  callActive: boolean;
  callIsGreater: boolean;
  callRemaining: number;
  callDuration: number;
  comboStep: number;
  comboCount: number;
  hasMarkedTarget: boolean;
  markedTargetInRange: boolean;
  markedTargetName: string;
  markedRemaining: number;
  softLockActive: boolean;
  encounterMode: EncounterMode;
  activeWorld: ActiveWorldId;
  challengeLabel: string;
  regionId: RegionId;
  regionName: string;
  objectiveText: string;
  sealsActivated: number;
  sealsTotal: number;
  discoveriesFound: number;
  discoveriesTotal: number;
  hasCheckpoint: boolean;
  checkpointName: string;
  interactPrompt: string;
  loreTitle: string;
  loreText: string;
  loreOpacity: number;
  encounterState: 'explore' | 'wave1' | 'wave2' | 'wave3' | 'sanctuary_open' | 'cleared';
  enemiesRemaining: number;
  enemiesTotal: number;
  waveIndex: number;
  waveTotal: number;
  pointerLocked: boolean;
  lowHpIntensity: number;
  hitMarkerTimer: number;
  bannerText: string;
  bannerSubtext: string;
  bannerOpacity: number;
  enemyIndicators: ScreenEnemyIndicator[];
  damagePopups: ScreenDamagePopup[];
  doorIndicators: ScreenDoorIndicator[];
  playerPos: Vec3;
  stats: RunStats;
  deathLog: DeathLogSummary | null;
  // M8.5A/B Physical Safehouse Hub state
  inAnchorHub: boolean;
  inTutorialLobby: boolean;
  tutorialState: import('./tutorialLobby').TutorialLobbySnapshot | null;
  hubInteractPrompt: HubInteractionPrompt | null;
  hubTransitioning: boolean;
  hubTransitionProgress: number;
  // M9.1 / M9.3 / M9.4 Anomaly Run state
  isAnomalyRun: boolean;
  runSeed: number;
  chamberNumber: number;
  chamberTotal: number;
  chamberCategory: SpecialChamberCategory;
  chamberSubWave: number;
  chamberSubWaveTotal: number;
  chamberCleared: boolean;
  shards: number;
  phaseDefiances: number;
  maxPhaseDefiances: number;
  activeBoons: ActiveBoon[];
  boonOffers: BoonOffer[];
  catalystOffers: CatalystOffer[];
  activeBuffs: ActiveTemporaryBuff[];
  resolvedBuildStats: ResolvedBuildStats;
  synergyProgress: SynergyProgressInfo[];
  synergyToast: SynergyNotificationToast | null;
  activeCorruptions: ActiveCorruptionModifier[];
  activeChamberEvent: ActiveChamberEventView | null;
  bossHud: BossHudInfo | null;
  playerProfile: PlayerProfile;
  /** M8.2: Current official run earned Residue (separate from permanent balance until settlement) */
  runResidueEarned: number;
  /** M8.2: Transient non-intrusive HUD reward pulse when meaningful Residue is earned */
  lastResidueGain: import('./residueEconomy').ResidueGainFeedback | null;
  /** M8.2: Settled post-run summary for completed or failed official Anomaly Runs */
  runResults: import('./residueEconomy').OfficialRunResults | null;
  /** Non-blocking in-run tactical story radio transmission (VERA / Subject Zero-4) */
  storyComm: StoryCommView | null;
}

export interface StoryCommView {
  id: string;
  speaker: string;
  callsign: string;
  accentHex: string;
  text: string;
  opacity: number;
}

export interface PlayerProfile {
  profileId: string;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  anomalyResidue: number;
  lifetimeAnomalyResidue: number;
  unlockedWeapons: WeaponId[];
  selectedWeapon: WeaponId;
  unlockedAspects: WeaponAspectId[];
  selectedAspectsByWeapon: Record<WeaponId, WeaponAspectId>;
  unlockedArtifacts: ArtifactId[];
  selectedArtifact: ArtifactId | null;
  permanentUpgrades: Record<string, number>;
  runsStarted: number;
  runsCompleted: number;
  runsFailed: number;
  runsAbandoned: number;
  totalEnemiesDefeated: number;
  totalBossesDefeated: number;
  totalChambersCleared: number;
  highestChamberReached: number;
  discoveredEnemyTypes: EnemyVariant[];
  discoveredBoons: BoonId[];
  discoveredSynergies: BoonId[];
  /** Persistent unlocked lore entry IDs (sector dispatches, field logs, chapel relics) */
  discoveredLoreIds: string[];
  /** Persistent read lore entry IDs for unread badges in the Lore Archive */
  readLoreIds: string[];
  /** Persistent watched story cutscene episode IDs */
  watchedCutsceneIds: string[];
  totalRunPlaytimeSec: number;
  bestCompletionTimeSec: number | null;
  /** M8.2: Durable settled official run IDs preventing cross-session duplicate payouts */
  settledRunIds: string[];
  /** M8.2: Persisted in-flight reward ledger for unexpected browser reload recovery */
  pendingRunLedger: import('./residueEconomy').RunRewardLedger | null;
}

export type DamageSourceCategory = 'enemy' | 'environment';

export type DamageSourceKind = EnemyAttackKind | 'abyss_fall' | 'environment_hazard';

export interface DamageSourceInfo {
  category: DamageSourceCategory;
  sourceName: string;
  abilityName: string;
  attackKind: DamageSourceKind;
  variant?: EnemyVariant;
  locationName: string;
}

export interface DamageLogEntry {
  id: number;
  timestampSec: number;
  category: DamageSourceCategory;
  sourceName: string;
  abilityName: string;
  attackKind: DamageSourceKind;
  damage: number;
  rawDamage: number;
  hpAfter: number;
  fatal: boolean;
  locationName: string;
}

export interface DeathLogSummary {
  causeCategory: DamageSourceCategory;
  sourceName: string;
  abilityName: string;
  attackKind: DamageSourceKind;
  fatalDamage: number;
  rawFatalDamage: number;
  overkillDamage: number;
  timestampSec: number;
  locationName: string;
  recentHits: DamageLogEntry[];
  totalHitsTaken: number;
  totalDamageFromKiller: number;
  damageSharePct: number;
  tacticalHint: string;
}

export interface RunStats {
  elapsedSeconds: number;
  kills: number;
  markedKills: number;
  shadowBlinks: number;
  damageDealt: number;
  damageTaken: number;
  maxCombo: number;
  waveReached: number;
  sealsActivated: number;
  discoveriesFound: number;
}
