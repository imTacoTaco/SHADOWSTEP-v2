import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { selectInRunStoryComm, type InRunStoryComm } from './story';
import {
  computeLocomotionPlaybackRate,
  detectFootContact,
  selectLocomotionTier,
  type LocomotionTier,
} from './animationTiming';
import {
  ADVENTURE_CHECKPOINTS,
  ADVENTURE_DISCOVERIES,
  ADVENTURE_ENCOUNTERS,
  ADVENTURE_ENCOUNTER_ORDER,
  ADVENTURE_REGIONS,
  ANCIENT_SEALS,
  activateAncientSeal,
  checkEncounterTrigger,
  collectDiscovery,
  countActivatedSeals,
  countDiscoveries,
  createInitialAdventureState,
  createRegionStartState,
  getAdventureObjectiveText,
  getRegionAtZ,
  markEncounterCleared,
  prepareCheckpointRespawn,
  type AdventureState,
} from './adventure';
import { ShadowAudio, type AudioVolumeSettings } from './audio';
import {
  buildBrokenChapel,
  type ChapelEnvironment,
  type ChapelVisualState,
} from './chapelBuilder';
import { createPlayerRig, type PlayerClipName, type PlayerRig } from './characterRig';
import {
  createShadowBlinkComboState,
  shouldApplyThrowMark,
  stepShadowBlinkCombo,
  type ShadowBlinkComboStage,
  type ShadowBlinkComboState,
} from './shadowBlinkCombo';
import {
  AEGIS_NOVA_CONFIG,
  ARCANE_SANCTUM_CONFIG,
  ASTRAL_BARRAGE_CONFIG,
  BULLET_STORM_CONFIG,
  CHRONO_IAIDO_CONFIG,
  COLOSSUS_FORM_CONFIG,
  GUNKATA_OVERCLOCK_CONFIG,
  JUDGEMENT_FLASH_CONFIG,
  PHANTOM_WALTZ_CONFIG,
  REAPERS_MARK_CONFIG,
  SOUL_REAP_CONFIG,
  STARFALL_RAIN_CONFIG,
  TITAN_LEAP_CONFIG,
  computeSharedTetherDamage,
  computeSoulReapHeal,
  createArcaneSanctumState,
  createAstralBarrageState,
  createBulletStormState,
  createChronoIaidoState,
  createColossusFormState,
  createGunKataOverclockState,
  createJudgementFlashState,
  createPhantomWaltzState,
  createReapersMarkState,
  createSoulReapState,
  createStarfallRainState,
  createTitanLeapState,
  findGunKataRicochetTarget,
  getWeaponSkillKit,
  recordChronoIaidoCut,
  stepArcaneSanctum,
  stepAstralBarrage,
  stepBulletStorm,
  stepChronoIaido,
  stepColossusForm,
  stepGunKataOverclock,
  stepJudgementFlash,
  stepPhantomWaltz,
  stepReapersMark,
  stepSoulReap,
  stepStarfallRain,
  stepTitanLeap,
  type ArcaneSanctumState,
  type AstralBarrageState,
  type BulletStormState,
  type ChronoIaidoState,
  type ColossusFormState,
  type GunKataOverclockState,
  type JudgementFlashState,
  type PhantomWaltzState,
  type ReapersMarkState,
  type SoulReapState,
  type StarfallRainState,
  type TitanLeapState,
} from './weaponSkills';
import {
  ASSASSIN_COMBO,
  AttackTokenPool,
  COMBAT_CONSTANTS,
  COMBAT_FORMS,
  WEAPON_KITS,
  applyPlayerDamage,
  applySpectralMark,
  beginSpecialCharge,
  canTriggerShadowBlink,
  cancelAttackForDash,
  cancelSpecialCharge,
  consumeShadowBlink,
  consumeSpectralMark,
  createInitialPlayerCombatState,
  getActiveMeleeSpec,
  onEnemyEliminated,
  registerSpecialCastHit,
  releaseSpecialCharge,
  requestPrimaryAttack,
  resetTransientWeaponCombatState,
  resolveSoftTarget,
  stepPlayerCombat,
  stepSpecialCharge,
  tryRegisterMeleeHit,
  trySwitchForm,
  type CombatHookEvent,
  type MeleeAttackSpec,
  type PlayerCombatState,
} from './combat';
import {
  ENEMY_COMBAT_TUNING,
  SENTINEL_VARIANTS,
  applyEnemyPoiseDamage,
  computeAbyssalSigilTarget,
  computeAcolytePositionGoal,
  computeFlankGoal,
  computeLocalHitDirection,
  computeNavigationSteer,
  computePredictedAimPoint,
  computeStalkerFlankGoal,
  createAntiStuckTracker,
  evaluateAbyssalSigilHit,
  evaluateEnemyStepHit,
  getArenaModeSpec,
  getAttackSpec,
  getEnemyArchetypeForVariant,
  isArenaModeId,
  isRangedVariant,
  selectAshStalkerAction,
  selectSentinelCombatAction,
  selectVoidAcolyteAction,
  tryStalkerReactiveEvade,
  updateAntiStuck,
  type AntiStuckTracker,
  type AttackStepAnimStyle,
} from './enemyAi';
import { createSentinelRig, type SentinelRig } from './enemyRig';
import { createChapelMaterials, type ChapelMaterialLibrary } from './materials';
import { DARK_MYTHIC_INT } from './palette';
import {
  FIXED_DT,
  GRAVITY,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  SANCTUARY_GATE_POS,
  SANCTUM_BARRIER_Z,
  clampPointToWalkableArena,
  findSafeBlinkDestination,
  groundHeightAt,
  hasLineOfSight,
  isBlockedByCollider,
  raycastEnvironmentDistance,
  raycastProjectileEnvironment,
  resolveHorizontalMovement,
  setActivePhysicsWorld,
  setSanctumBarrierSolid,
} from './physics';
import { ANCHOR_HUB_BOUNDS, ANCHOR_HUB_SPAWN } from './anchorHubPhysics';
import {
  buildAnchorHubEnvironment,
  type AnchorHubEnvironment,
} from './anchorHubBuilder';
import {
  buildNewUrbanChamberEnvironment,
  type BuiltUrbanChamber,
  type NewUrbanChamberId,
} from './urbanChambersBuilder';
import { NEW_URBAN_CHAMBERS_PHYSICS } from './urbanChambersPhysics';
import { CHAMBER_CATALOG } from './chamberCatalog';
import {
  closeHubStationModal,
  createInitialHubInteractionState,
  isHubInputSuppressed,
  resetHubInteractionState,
  resolveActiveHubStation,
  stepHubInteractionState,
  triggerHubStationInteraction,
  type HubInteractionState,
} from './hubInteraction';
import {
  EVENT_HORIZON_CONFIG,
  RIFT_SCYTHE_FRACTURE_CONFIG,
  VOID_REAPERS_HEAT_CONFIG,
  applyFractureMark,
  applyNullshotHeatInteraction,
  canFireVoidReaperPrimary,
  clearAllFractureMarks,
  clearEnemyFractureMark,
  computeEventHorizonPullDelta,
  consumeFractureMarks,
  createEventHorizonField,
  createInitialWeaponHeatState,
  evaluateSweptProjectileStep,
  getFractureMarkStacks,
  registerVoidReaperShot,
  resetWeaponHeatState,
  stepEventHorizonField,
  stepFractureMarks,
  stepWeaponHeat,
  type EventHorizonFieldState,
  type FractureMarkMap,
  type WeaponHeatState,
} from './arsenalMechanics';
import {
  CORRUPTION_MODIFIERS,
  buildSpecialChamberEventView,
  computeCorruptionEffects,
  type ComputedCorruptionEffects,
} from './anomalyEvents';
import { getSectorLoreDispatch } from './lore';
import {
  CONDUIT_SPEED_BONUS,
  evaluateBossPhase,
  evaluateConduitProtection,
  evaluateDirectionalShieldMultiplier,
  generateArchitectSpatialZones,
} from './enemyEcosystem';
import {
  BOON_CATALOG,
  MAX_BOON_TRIGGER_RECURSION_DEPTH,
  canLevelBoon,
  evaluateSynergyProgress,
  resolveEffectiveBuildStats,
  rollCatalystOffers,
} from './boonCatalog';
import { resolveArtifactEffectsForChamber } from './artifacts';
import { computeAspectCombatModifiers } from './weaponAspects';
import {
  classifyDamagePopup,
  createDamagePopupEntity,
  evaluateDamagePopupVisual,
  stepDamagePopup,
  type DamagePopupEntity,
} from './damagePopups';
import {
  HADES_SKILLS_CONFIG,
  addCallGaugeFromCombat,
  createInitialHadesSkillsState,
  dropRiftCrystalAt,
  getBoilingBloodMultiplier,
  getFilledCallSegments,
  lodgeCastCrystalInEnemy,
  releaseLodgedCrystalsOnEnemyDeath,
  resetHadesCastForChamber,
  stepHadesSkills,
  tryActivateHadesCall,
  tryConsumeCastCrystal,
  type HadesSkillsState,
} from './hadesSkills';
import type { DroppedCrystalVisualItem, LodgedCrystalVisualItem } from './hadesSkillVfx';
import { resolveWeaponChoreographyId } from './weaponChoreography';
import {
  buildDeathLogSummary,
  createDamageHistoryState,
  formatAttackKindLabel,
  recordDamageEvent,
  type DamageHistoryState,
} from './deathLog';
import {
  ANOMALY_RUN_TOTAL_CHAMBERS,
  URBAN_SCENE_META,
  applyCatalystUpgrade,
  applyChosenBoon,
  aspectForRewardType,
  computeBoonModifiers,
  createInitialAnomalyRunState,
  generateChamberDoors,
  getChamberBlueprint,
  rollBoonOffers,
  tryTriggerPhaseDefiance,
  type AnomalyRunState,
  type BoonModifiers,
} from './rogueliteRun';
import type {
  ActiveChamberEventView,
  ActiveTemporaryBuff,
  ActiveWorldId,
  AdventureEncounterId,
  ArenaModeId,
  ArtifactId,
  BoonId,
  BossHudInfo,
  CombatForm,
  CorruptionModifierId,
  DamageSourceInfo,
  DeathLogSummary,
  DiscoveryId,
  EncounterMode,
  EnemyAIState,
  EnemyArchetype,
  EnemyAttackKind,
  EnemyVariant,
  GamePhase,
  HubStationId,
  HudSnapshot,
  PlayerProfile,
  RegionId,
  RunStats,
  ScreenDamagePopup,
  ScreenDoorIndicator,
  ScreenEnemyIndicator,
  SealId,
  SentinelVariant,
  SpecialChamberCategory,
  SynergyNotificationToast,
  UrbanSceneId,
  WeaponAspectId,
  WeaponId,
} from './types';
import {
  DEFAULT_WEAPON_ID,
  createRunLoadoutSnapshot,
  evaluateRuptureCharge,
  getWeaponDefinition,
  isTargetInDirectionalShockwave,
  isValidWeaponId,
  resolveModeWeaponLoadout,
  type RunLoadoutSnapshot,
} from './weapons';
import {
  TUTORIAL_DUMMY_SPAWNS,
  TUTORIAL_PLAYER_SPAWN,
  TUTORIAL_ULT_REFILL_DELAY_SEC,
  TUTORIAL_WEAPON_HOTKEYS,
  createInitialTutorialLobbyState,
  recordTutorialEvent,
  snapshotTutorialLobbyState,
  stepTutorialDummyRespawns,
  type TutorialLobbyState,
} from './tutorialLobby';
import {
  NEUTRAL_PERMANENT_MODIFIERS,
  computeEffectiveDashCooldown,
  computeEffectiveMaxHp,
  computeEffectiveWeaponBaseDamage,
  computeMitigatedIncomingDamage,
  resolvePermanentModifiers,
  type PermanentModifiers,
} from './permanentUpgrades';
import {
  PlayerProfileService,
  type ArtifactSelectResult,
  type ArtifactUnlockResult,
  type AspectSelectResult,
  type AspectUnlockResult,
  type RunSettlementReceipt,
  type UpgradePurchaseResult,
  type WeaponSelectResult,
  type WeaponUnlockResult,
} from './playerProfile';
import type {
  OfficialRunResults,
  ResidueGainFeedback,
} from './residueEconomy';
import { createChamberDoorsVisual, type ChamberDoorVisual } from './urbanChamberDoors';
import { buildUrbanGarage, type UrbanGarageEnvironment } from './urbanGarageBuilder';
import { URBAN_GARAGE_BOUNDS, URBAN_GARAGE_SPAWN } from './urbanGaragePhysics';
import { buildUrbanRooftop } from './urbanRooftopBuilder';
import { URBAN_ROOFTOP_SPAWN } from './urbanRooftopPhysics';
import { buildUrbanSubway, type UrbanSceneEnvironment } from './urbanSubwayBuilder';
import { URBAN_SUBWAY_BOUNDS, URBAN_SUBWAY_SPAWN } from './urbanSubwayPhysics';
import { setModernProtagonistUrbanMode } from './modernProtagonist';
import { URBAN_RENDER_PALETTE } from './urbanStylizedShader';
import { ShadowVfx, type EnemyTelegraphRenderItem } from './vfx';
import {
  HADES_MOVEMENT_TUNING,
  THIRD_PERSON_CAMERA_CONFIG,
  computeScreenSpaceMoveVector,
  computeThirdPersonCameraPose,
  createChamberClearSlowMoState,
  evaluateBackstab,
  evaluateNearMissDodge,
  evaluateWallSlam,
  stepChamberClearSlowMo,
  triggerChamberClearSlowMo,
  type ChamberClearSlowMoState,
  type HadesCursorAimResult,
} from './hadesGameplay';

function isFlankerVariant(v: EnemyVariant): boolean {
  return v === 'ash_stalker' || v === 'hollow' || v === 'revenant';
}

function isCasterVariant(v: EnemyVariant): boolean {
  return v === 'void_acolyte' || v === 'fractured' || v === 'whisper' || v === 'conduit';
}

function isBossVariant(v: EnemyVariant): boolean {
  return v === 'exemplar' || v === 'fractured_boss' || v === 'architect' || v === 'devourer';
}

function isUrbanWorld(w: ActiveWorldId): boolean {
  return w !== 'chapel' && w !== 'anchor_hub';
}

function isNewUrbanChamberId(w: ActiveWorldId): w is NewUrbanChamberId {
  return (
    w === 'service_tunnel' ||
    w === 'shopping_concourse' ||
    w === 'loading_dock' ||
    w === 'office_floor' ||
    w === 'electrical_substation' ||
    w === 'railway_platform'
  );
}

interface EnemyEntity {
  id: string;
  encounterId?: AdventureEncounterId;
  archetype: EnemyArchetype;
  variant: SentinelVariant;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  radius: number;
  aiState: EnemyAIState;
  stateTimer: number;
  stateDuration: number;
  attackCooldown: number;
  activeAttack: EnemyAttackKind | null;
  attackStepIndex: number;
  lastAttack: EnemyAttackKind | null;
  consecutiveSameAttack: number;
  behindPressure: number;
  repositionCooldown: number;
  repositionDirX: number;
  repositionDirZ: number;
  retreatPressure: number;
  specialCooldown: number;
  orbitTimer: number;
  retreatTimer: number;
  pulseCooldown: number;
  sigilCooldown: number;
  attackLandedThisSequence: boolean;
  poise: number;
  staggerImmuneTimer: number;
  patrolPoints: Array<{ x: number; z: number }>;
  patrolIndex: number;
  patrolWaitTimer: number;
  steerX: number;
  steerZ: number;
  antiStuck: AntiStuckTracker;
  strafeDir: number;
  hitFlash: number;
  attackDealtDamage: boolean;
  chargeDirX: number;
  chargeDirZ: number;
  lastHitKey: string;
  lastHitTime: number;
  entropyRemaining: number;
  entropyDps: number;
  entropyTickAccum: number;
  architectZoneCooldown: number;
  lastBossPhase: 1 | 2 | 3;
  knockbackTimer: number;
  wallSlamCooldown: number;
  rig: SentinelRig;
}

interface ProjectileEntity {
  owner: 'player' | 'enemy';
  kind:
    | 'spectral_dagger'
    | 'mage_bolt'
    | 'void_bolt'
    | 'void_reaper_bolt'
    | 'crossfire_bolt'
    | 'hades_cast'
    | 'staff_bolt'
    | 'staff_comet'
    | 'sanctum_bolt';
  sourceName?: string;
  x: number;
  y: number;
  z: number;
  prevX?: number;
  prevY?: number;
  prevZ?: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  damage: number;
  radius: number;
  homingTargetId: string | null;
  castHitIds?: Set<string>;
  alreadyHitIds?: Set<string>;
  piercing?: boolean;
  castId?: number;
  bladeIndex?: number;
  bladeCount?: number;
  appliesFractureMark?: boolean;
  consumesFractureMarks?: boolean;
  explosionRadius?: number;
  ricochetRemaining?: number;
  weaponStep?: 1 | 2 | 3;
  mesh: THREE.Object3D;
}

interface GroundHazardEntity {
  ownerId: string;
  ownerName: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  damage: number;
  age: number;
  delay: number;
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  runeMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  runeMat: THREE.MeshBasicMaterial;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToggleControls: () => void;
  onOpenHubStation?: (stationId: HubStationId) => void;
}

export class ShadowstepEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private envMap: THREE.Texture | null = null;
  private materials: ChapelMaterialLibrary;
  private chapel: ChapelEnvironment;
  private anchorHub: AnchorHubEnvironment | null = null;
  private urbanGarage: UrbanGarageEnvironment | null = null;
  private urbanSubway: UrbanSceneEnvironment | null = null;
  private urbanRooftop: UrbanSceneEnvironment | null = null;
  private newUrbanChambers: Partial<Record<NewUrbanChamberId, BuiltUrbanChamber>> = {};
  private chamberDoors: ChamberDoorVisual | null = null;
  private activeWorld: ActiveWorldId = 'urban_garage';
  private playerRig: PlayerRig;
  private vfx: ShadowVfx;
  private audio: ShadowAudio;

  // Dynamic lights (within budget: 1 directional key + 1 hemisphere + localized point lights)
  private chapelKeyLight: THREE.DirectionalLight;
  private chapelHemiLight: THREE.HemisphereLight;
  private chapelRimLight: THREE.DirectionalLight;
  private playerAccentLight: THREE.PointLight;
  private crossingLight: THREE.PointLight;

  // Game & encounter state
  private phase: GamePhase = 'title';
  private encounterMode: EncounterMode = 'anomaly_run';
  private adventure: AdventureState = createInitialAdventureState();
  private anomalyRun: AnomalyRunState = createInitialAnomalyRunState();
  private boonMods: BoonModifiers = computeBoonModifiers([]);
  private permanentMods: PermanentModifiers = NEUTRAL_PERMANENT_MODIFIERS;
  private dashCharges = 2;
  private dashMaxCharges = 2;
  private dashRechargeTimer = 0;
  private dashStrikeWindowTimer = 0;
  private currentSwingIsDashStrike = false;
  private hadesSkills: HadesSkillsState = createInitialHadesSkillsState();
  private vrShotStep: 1 | 2 | 3 = 1;
  private encounterState: HudSnapshot['encounterState'] = 'explore';
  private waveIndex = 0;
  private readonly waveTotal = 4;
  private challengeTotalEnemies = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private hazards: GroundHazardEntity[] = [];
  private tokenPool = new AttackTokenPool(1);
  private attackHandoffTimer = 0;

  // Player kinematic & combat state
  private combat: PlayerCombatState = createInitialPlayerCombatState();
  private px = PLAYER_SPAWN.x;
  private py = PLAYER_SPAWN.y;
  private pz = PLAYER_SPAWN.z;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private playerYaw = 0; // 0 = facing -Z (North down the nave)
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private footstepDist = 0;
  private locomotionTier: LocomotionTier = 'Idle';
  private lastLocoPhase = 0;
  private lastLocoTier: LocomotionTier = 'Idle';
  private squashX = 1;
  private squashY = 1;
  private playerHitFlash = 0;
  private ghostHp = COMBAT_CONSTANTS.playerMaxHp;
  private specialAnimTimer = 0;
  private specialAnimClip:
    | 'Attack3'
    | 'ThrowDagger'
    | 'GbRuptureRelease'
    | 'VrNullshotFire'
    | 'VrCrossfire'
    | 'RsEventHorizon'
    | 'BlinkArrive'
    | 'MageCast'
    | 'MageNova'
    | 'MageVeil'
    | 'HadesCast'
    | 'HadesCall'
    | 'HadesGreaterCall'
    | 'Land'
    | 'HitReact'
    | null = null;
  // Two-stage Shadow Blink departure -> arrival beat (0.055s vacuum fold before 3-hit arrival combo)
  private pendingBlink: {
    targetId: string;
    fromPos: THREE.Vector3;
    timer: number;
  } | null = null;
  private activeBlinkCombo: ShadowBlinkComboState | null = null;
  private blinkCamAlignTimer = 0;
  private blinkCamTargetYaw = 0;
  // Per-weapon unique E-skill runtime state & cooldown
  private weaponSkillCooldown = 0;
  private weaponSkillSeq = 0;
  private activeJudgementFlash: JudgementFlashState | null = null;
  private activeStarfallRain: StarfallRainState | null = null;
  private activeTitanLeap: TitanLeapState | null = null;
  private activeBulletStorm: BulletStormState | null = null;
  private activeSoulReap: SoulReapState | null = null;
  private soulReapTetherIds: string[] = [];
  private tutorialState: TutorialLobbyState | null = null;
  // Per-weapon unique F-Ultimate runtime states (zero shared AoE clones!)
  private activePhantomWaltz: PhantomWaltzState | null = null;
  private activeChronoIaido: ChronoIaidoState | null = null;
  private activeAstralBarrage: AstralBarrageState | null = null;
  private activeArcaneSanctum: ArcaneSanctumState | null = null;
  private activeColossusForm: ColossusFormState | null = null;
  private activeGunKataOverclock: GunKataOverclockState | null = null;
  private activeReapersMark: ReapersMarkState | null = null;
  private staffCastStep: 1 | 2 | 3 = 1;
  private staffComboResetTimer = 0;

  // 3D Third-Person Action Camera & Aiming state
  private camYaw = 0;
  private camPitch = THIRD_PERSON_CAMERA_CONFIG.defaultPitch;
  private camDistance = THIRD_PERSON_CAMERA_CONFIG.combatDistance;
  private camCrowdDist = 0;
  private camSmoothedSafeDist = THIRD_PERSON_CAMERA_CONFIG.combatDistance;
  private camCurrentPos = new THREE.Vector3(0.44, 3.1, PLAYER_SPAWN.z + 5.6);
  private camLookTarget = new THREE.Vector3(0.44, 1.4, PLAYER_SPAWN.z - 8);
  private camShakeTrauma = 0;
  private camImpulseX = 0;
  private camImpulseY = 0;
  private camImpulseZ = 0;
  private mouseSensitivity = 1.0;
  private pointerLocked = false;
  private isDraggingCamera = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private cursorAim: HadesCursorAimResult = {
    dirX: 0,
    dirZ: -1,
    yaw: Math.PI,
    aimX: 0,
    aimZ: -8,
    snappedEnemyId: null,
  };
  private dashBufferTimer = 0;
  private nearMissCooldown = 0;
  private chamberClearSlowMo: ChamberClearSlowMoState = createChamberClearSlowMoState();
  private readonly enemyTelegraphScratch: EnemyTelegraphRenderItem[] = [];

  // M7 combat feel: movement intent memory, floating damage popups, future Boon hooks & soft-target ground ring
  private lastWishX = 0;
  private lastWishZ = -1;
  private swingSeq = 0;
  private damagePopups: DamagePopupEntity[] = [];
  private popupSeq = 0;
  private combatHookListeners: Array<(evt: CombatHookEvent) => void> = [];
  private softTargetRing: THREE.Mesh;

  // Juice, timing & UI banners / lore captions
  private elapsed = 0;
  private hitstopTimer = 0;
  private hitMarkerTimer = 0;
  private defeatBeatTimer = 0;
  private bannerText = '';
  private bannerSubtext = '';
  private bannerTimer = 0;
  private bannerDuration = 3.0;
  private loreTitle = '';
  private loreText = '';
  private loreTimer = 0;
  private loreDuration = 6.5;
  private storyComm: InRunStoryComm | null = null;
  private storyCommTimer = 0;
  private storyCommDuration = 6.4;
  private readonly _fogTargetColor = new THREE.Color(0x121520);
  private stats: RunStats = this.createEmptyStats();
  private damageHistory: DamageHistoryState = createDamageHistoryState();
  private deathLog: DeathLogSummary | null = null;
  private profileService = new PlayerProfileService();
  private activeOfficialRunId: string | null = null;
  private lastResidueGain: {
    seq: number;
    amount: number;
    label: string;
    tier: ResidueGainFeedback['tier'];
    timer: number;
    duration: number;
  } | null = null;
  private residueGainSeq = 0;
  private lastOfficialRunResults: OfficialRunResults | null = null;

  // Unified input hub
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private jumpReleasedEdge = false;
  private lmbJustPressed = false;
  private lmbHeld = false;
  private rmbJustPressed = false;
  private rmbHeld = false;
  private specialRequireRelease = false;
  private readonly devWeaponOverride: WeaponId | null;
  private activeRunLoadout: RunLoadoutSnapshot = createRunLoadoutSnapshot(DEFAULT_WEAPON_ID);

  // M8.4B Arsenal runtime state (Void Reapers Heat, Rift Scythe Fracture Marks & Event Horizon)
  private weaponHeat: WeaponHeatState = createInitialWeaponHeatState();
  private fractureMarks: FractureMarkMap = new Map();
  private eventHorizon: EventHorizonFieldState | null = null;
  private eventHorizonSeq = 0;
  private reaperShotSeq = 0;
  private reaperBoltPool: THREE.Mesh[] = [];
  private boonTriggerCooldowns = new Map<string, number>();

  // M8.5A/B Physical Safehouse Hub state
  private hubState: HubInteractionState = createInitialHubInteractionState();
  private hubTransitionProgress = 0;

  // M9.2 Architect spatial zones & M9.4 Special Chambers / Temporary Corruptions
  private activeArchitectZones: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    radius: number;
    age: number;
    delay: number;
    damage: number;
    ownerName: string;
  }> = [];
  private corruptionMods: ComputedCorruptionEffects = computeCorruptionEffects([]);
  private activeChamberEvent: ActiveChamberEventView | null = null;
  private fractureTrialActive = false;
  private sanctuaryMaxHpBonus = 0;

  // Build Depth runtime combat state (Artifacts, Aspects, Legendaries, Temporary Combat Buffs)
  private chamberShieldActive = false;
  private aegisWardReady = false;
  private aegisWardCooldown = 0;
  private killSurgeTimer = 0;
  private kineticReboundReady = false;
  private dashComboCounter = 0;
  private zeroLatencyEmpoweredHits = 0;
  private zeroHeatWindowTimer = 0;
  private synergyToast: (SynergyNotificationToast & { timer: number; duration: number }) | null = null;
  private synergyToastSeq = 0;

  // Loop & lifecycle
  private rafId = 0;
  private timeoutId = 0;
  private pendingGlSync: WebGLSync | null = null;
  private destroyed = false;
  private lastTimestamp = 0;
  private simAccumulator = 0;
  private hudSyncTimer = 0;
  private resizeObserver: ResizeObserver;

  // Shared pre-allocated scratch vectors (zero GC in loop)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _upAxis = new THREE.Vector3(0, 1, 0);
  private readonly _zAxis = new THREE.Vector3(0, 0, 1);
  private readonly _projVec = new THREE.Vector3();
  private readonly _camOrigin = { x: 0, y: 0, z: 0 };
  private readonly _camDir = { x: 0, y: 0, z: 0 };
  private readonly _lodgedScratch: LodgedCrystalVisualItem[] = [];
  private readonly _droppedScratch: DroppedCrystalVisualItem[] = [];

  // Shared projectile & ground-hazard geometries & materials
  private readonly mageBoltGeo = new THREE.OctahedronGeometry(0.16, 1);
  private readonly mageBoltMat = new THREE.MeshBasicMaterial({ color: DARK_MYTHIC_INT.voidVioletBright });
  private readonly voidBoltGeo = new THREE.OctahedronGeometry(0.24, 1);
  private readonly voidBoltMat = new THREE.MeshBasicMaterial({ color: DARK_MYTHIC_INT.voidViolet });
  private readonly reaperBoltGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private readonly reaperBoltMat = new THREE.MeshBasicMaterial({ color: 0x38e8f2 });
  private readonly crossfireBoltMat = new THREE.MeshBasicMaterial({ color: 0x7ef9ff });
  private readonly sigilOuterGeo = new THREE.RingGeometry(0.91, 1.0, 32);
  private readonly sigilFillGeo = new THREE.CircleGeometry(1.0, 32);
  private readonly sigilRuneGeo = new THREE.RingGeometry(0.45, 0.56, 6);
  private readonly softTargetRingGeo = new THREE.RingGeometry(0.86, 1.0, 28);
  private readonly softTargetRingMat = new THREE.MeshBasicMaterial({
    color: DARK_MYTHIC_INT.spectralCyan,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    autoStart = false,
    initialChallenge: ArenaModeId | null = null,
    initialRegion: RegionId | null = null,
    devWeaponOverride: WeaponId | null = null
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.devWeaponOverride = devWeaponOverride && isValidWeaponId(devWeaponOverride) ? devWeaponOverride : null;
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer configured per threejs skill & games_3d.md
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    container.appendChild(this.renderer.domElement);

    // Scene & Dark Mythic Atmospheric Depth Fog (Obsidian/Iron Slate layered mist)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e1019);
    this.scene.fog = new THREE.FogExp2(0x121520, 0.0155);

    // Studio RoomEnvironment PMREM for controlled satin metal sheen without washing out matte stone
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnvironment = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnvironment, 0.04);
    this.envMap = this.envRenderTarget.texture;
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 0.32;
    roomEnvironment.dispose();
    pmrem.dispose();

    // Perspective camera (210m far plane covers the continuous 4-region chapel vista)
    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.15, 210);

    // Dark Mythic high-contrast readable lighting rig (1 shadow caster on GPU)
    const keyLight = new THREE.DirectionalLight(0xe2dbd0, 1.82);
    keyLight.position.set(22, 34, 8);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 140;
    const d = 52;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    this.chapelKeyLight = keyLight;
    this.scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x4e5d7a, DARK_MYTHIC_INT.obsidian, 0.62);
    this.chapelHemiLight = hemiLight;
    this.scene.add(hemiLight);

    // Restrained Spectral Cyan moonlight rim from the shattered north apse
    const rimLight = new THREE.DirectionalLight(DARK_MYTHIC_INT.spectralCyan, 0.72);
    rimLight.position.set(-4, 18, -72);
    this.chapelRimLight = rimLight;
    this.scene.add(rimLight);

    // Crossing central supernatural stone glow & dynamic player weapon/form aura light
    this.crossingLight = new THREE.PointLight(DARK_MYTHIC_INT.spectralCyan, 2.5, 26, 1.7);
    this.crossingLight.position.set(0, 3.2, -2.8);
    this.scene.add(this.crossingLight);

    // Keep playerAccentLight disabled so no artificial cyan glow emanates from the character's neck/collar
    this.playerAccentLight = new THREE.PointLight(DARK_MYTHIC_INT.spectralCyan, 0, 9.0, 1.8);
    this.playerAccentLight.visible = false;
    this.playerAccentLight.position.set(this.px, this.py + 1.4, this.pz);
    this.scene.add(this.playerAccentLight);

    // Build Materials, The 4-Region Broken Chapel, Protagonist Rig, VFX, and Procedural Audio
    const castShadow = !this.isSoftwareGl;
    this.materials = createChapelMaterials(this.renderer);
    this.chapel = buildBrokenChapel(this.materials, castShadow);
    this.scene.add(this.chapel.group);

    this.playerRig = createPlayerRig(this.materials.contactShadowTex, castShadow, () => {
      if (!this.destroyed) {
        this.renderer.render(this.scene, this.camera);
      }
    });
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.scene.add(this.playerRig.root);

    this.vfx = new ShadowVfx(this.scene);
    this.audio = new ShadowAudio();

    // Subtle ground indicator ring beneath soft-targeted enemy (predictable 3D targeting without hard lock-on)
    this.softTargetRing = new THREE.Mesh(this.softTargetRingGeo, this.softTargetRingMat);
    this.softTargetRing.rotation.x = -Math.PI / 2;
    this.softTargetRing.visible = false;
    this.scene.add(this.softTargetRing);

    // Initialize starting adventure state & pre-spawn patrolling Ash Stalker in inner Narthex
    setSanctumBarrierSolid(true);
    this.spawnAdventureEncounter('enc_entrance', true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events & resize observer
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Apply initial phase and immediately render first frame so Title Screen paints 3D world on t=0
    if (initialChallenge && isArenaModeId(initialChallenge)) {
      this.startMixedChallenge(initialChallenge, false);
    } else if (initialRegion && ADVENTURE_REGIONS[initialRegion]) {
      this.startRegion(initialRegion, false);
    } else if (autoStart) {
      this.startAnomalyRun(false);
    } else {
      this.setupUrbanTitleStage();
      this.setPhase('title');
      this.positionTitleCamera(0);
    }

    if (this.activeWorld === 'chapel') {
      this.chapel.update(0.016, 0, this.getChapelVisualState());
    } else if (this.activeWorld === 'urban_garage' && this.urbanGarage) {
      this.urbanGarage.update(0.016, 0);
    }
    this.playerRig.update(0.016);
    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__shadowstepEngine = this;
    }
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private setupUrbanTitleStage(): void {
    this.encounterMode = 'anomaly_run';
    this.applyActiveWorld('urban_garage');
    this.clearEnemies();
    this.clearProjectiles();
    this.clearHazards();
    this.chamberDoors?.setDoors([], false);
    this.vfx.updateRuptureTelegraph(false, 0, 0, 0, 0, 0, 1, 1);

    const selectedWeapon = this.profileService.getSelectedWeapon();
    this.combat = createInitialPlayerCombatState(selectedWeapon);
    this.activeRunLoadout = this.profileService.getRunLoadoutSnapshot();
    this.playerRig.setFormVisuals('assassin');
    this.playerRig.setWeaponVisuals(selectedWeapon);
    this.playerRig.setWeaponCharge(false, 0);

    // Hero framed clearly on the right-center foreground in Sector B2 matching the concept sheet
    this.px = 1.25;
    this.py = 0;
    this.pz = 8.4;
    this.playerYaw = 0.28;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.playClip('Idle', 0, 1.0, true, true);
    // Atmospheric background silhouette of The Hollow patrolling in the distance
    this.spawnEnemyEntity({
      id: 'title_hollow_bg',
      variant: 'hollow',
      x: 1.8,
      z: -3.2,
      yaw: Math.PI * 0.92,
      strafeDir: 1,
      cooldown: 99,
      patrolPoints: [],
      patrolling: true,
    });
  }

  private createEmptyStats(): RunStats {
    return {
      elapsedSeconds: 0,
      kills: 0,
      markedKills: 0,
      shadowBlinks: 0,
      damageDealt: 0,
      damageTaken: 0,
      maxCombo: 0,
      waveReached: 0,
      sealsActivated: 0,
      discoveriesFound: 0,
    };
  }

  public releasePointerLock(): void {
    this.clearHeldInputs();
    this.isDraggingCamera = false;
    this.pointerLocked = false;
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore if pointer lock exit is unavailable
    }
    this.renderer.domElement.style.cursor = 'auto';
    if (document.body.style.cursor === 'none') {
      document.body.style.cursor = '';
    }
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    const bodyState =
      phase === 'victory' || phase === 'defeat' ? 'gameover' : phase;
    document.body.dataset.state = bodyState;
    if (phase !== 'playing') {
      this.releasePointerLock();
    }
    // Keep full 3D ceilings, beams, lights, and walls visible in 3rd-person view
    this.syncIsometricCutawayVisibility(false);
    this.audio.setPaused(phase === 'paused');
    this.emitHudSnapshot();
  }

  private syncIsometricCutawayVisibility(cutawayActive: boolean): void {
    const applyGroup = (grp?: THREE.Object3D | null) => {
      if (!grp) return;
      grp.traverse((obj) => {
        if (obj.userData && obj.userData.isIsometricCutaway) {
          obj.visible = !cutawayActive;
        }
      });
    };
    applyGroup(this.anchorHub?.group);
    applyGroup(this.urbanGarage?.group);
    applyGroup(this.urbanSubway?.group);
    for (const key of Object.keys(this.newUrbanChambers) as NewUrbanChamberId[]) {
      applyGroup(this.newUrbanChambers[key]?.group);
    }
  }

  public enterAnchorHub(requestLock = false): void {
    if (requestLock) {
      this.audio.unlock();
    }
    if (this.activeOfficialRunId) {
      this.profileService.abandonActiveRun(this.stats.elapsedSeconds);
      this.activeOfficialRunId = null;
    }
    this.lastResidueGain = null;
    this.lastOfficialRunResults = null;
    this.activeChamberEvent = null;
    this.fractureTrialActive = false;
    this.sanctuaryMaxHpBonus = 0;
    this.corruptionMods = computeCorruptionEffects([]);
    this.clearSpecialArenaVisuals();

    this.tutorialState = null;
    this.encounterMode = 'anchor_hub';
    this.applyActiveWorld('anchor_hub');
    this.chamberDoors?.setDoors([], false);

    const selectedWeapon = this.profileService.getSelectedWeapon();
    const selectedAspect = this.profileService.getSelectedAspectForWeapon(selectedWeapon);
    const selectedArtifact = this.profileService.getSelectedArtifact();
    this.activeRunLoadout = resolveModeWeaponLoadout(
      'anchor_hub',
      selectedWeapon,
      this.devWeaponOverride,
      selectedAspect,
      selectedArtifact
    );
    this.permanentMods = resolvePermanentModifiers(
      this.profileService.getProfile().permanentUpgrades
    );
    this.chamberShieldActive = false;
    this.aegisWardReady = false;
    this.aegisWardCooldown = 0;
    this.killSurgeTimer = 0;
    this.kineticReboundReady = false;
    this.dashComboCounter = 0;
    this.zeroLatencyEmpoweredHits = 0;
    this.zeroHeatWindowTimer = 0;
    this.synergyToast = null;
    this.anomalyRun = createInitialAnomalyRunState(4041);
    this.anomalyRun.active = false;
    this.boonMods = computeBoonModifiers([]);
    this.dashMaxCharges = 2;
    this.dashCharges = 2;
    this.dashRechargeTimer = 0;
    this.dashStrikeWindowTimer = 0;

    resetHubInteractionState(this.hubState);
    this.hubTransitionProgress = 0;
    this.resetPlayerAndSceneAt(
      ANCHOR_HUB_SPAWN.playerSpawn.x,
      ANCHOR_HUB_SPAWN.playerSpawn.y,
      ANCHOR_HUB_SPAWN.playerSpawn.z,
      ANCHOR_HUB_SPAWN.playerYaw,
      true,
      this.activeRunLoadout.weaponId
    );
    this.syncAnchorHubVisuals();
    this.clearHeldInputs();
    this.setPhase('playing');
    this.showBanner(
      'SAFEHOUSE',
      'WASD Move · Space Dash · E Interact · Enter Departure Rift to start run',
      3.4
    );
    this.camYaw = ANCHOR_HUB_SPAWN.playerYaw;
    this.camPitch = THIRD_PERSON_CAMERA_CONFIG.defaultPitch;
    if (requestLock) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Ignore if pointer lock is blocked
      }
    }
  }

  /**
   * Launches the interactive 3D Tutorial Lobby inside The Anchor hall with full combat enabled,
   * 3 auto-respawning Training Dummies, instant F-Ultimate charge, live 1-7 weapon switching,
   * and a 6-step guided mechanics checklist.
   */
  public startTutorialLobby(requestLock = true): void {
    if (requestLock) {
      this.audio.unlock();
    }
    if (this.activeOfficialRunId) {
      this.profileService.abandonActiveRun(this.stats.elapsedSeconds);
      this.activeOfficialRunId = null;
    }
    this.lastResidueGain = null;
    this.lastOfficialRunResults = null;
    this.activeChamberEvent = null;
    this.fractureTrialActive = false;
    this.sanctuaryMaxHpBonus = 0;
    this.corruptionMods = computeCorruptionEffects([]);
    this.clearSpecialArenaVisuals();
    resetHubInteractionState(this.hubState);
    this.hubTransitionProgress = 0;

    this.encounterMode = 'tutorial_lobby';
    this.applyActiveWorld('anchor_hub');
    this.chamberDoors?.setDoors([], false);

    const selectedWeapon = this.devWeaponOverride ?? this.profileService.getSelectedWeapon();
    this.activeRunLoadout = createRunLoadoutSnapshot(selectedWeapon, null, null);
    this.permanentMods = NEUTRAL_PERMANENT_MODIFIERS;
    this.anomalyRun = createInitialAnomalyRunState(4041);
    this.anomalyRun.active = false;
    this.boonMods = computeBoonModifiers([]);
    this.dashMaxCharges = 2;
    this.dashCharges = 2;
    this.dashRechargeTimer = 0;
    this.dashStrikeWindowTimer = 0;
    this.synergyToast = null;

    this.resetPlayerAndSceneAt(
      TUTORIAL_PLAYER_SPAWN.x,
      TUTORIAL_PLAYER_SPAWN.y,
      TUTORIAL_PLAYER_SPAWN.z,
      TUTORIAL_PLAYER_SPAWN.yaw,
      true,
      selectedWeapon
    );

    this.tutorialState = createInitialTutorialLobbyState(selectedWeapon);
    // Start with full 4-bar Ultimate Gauge so players can immediately test every weapon's F Ultimate!
    this.hadesSkills.callGauge = 100;
    this.hadesSkills.callActive = false;
    this.hadesSkills.callRemaining = 0;

    for (const spawn of TUTORIAL_DUMMY_SPAWNS) {
      this.spawnTutorialDummy(spawn.id);
    }

    this.syncAnchorHubVisuals();
    this.clearHeldInputs();
    this.setPhase('playing');
    this.showBanner(
      'TUTORIAL LOBBY',
      'Practice LMB · RMB · E Skill · F Ultimate · Press 1–7 to try all 7 weapons',
      4.0
    );
    this.camYaw = TUTORIAL_PLAYER_SPAWN.yaw;
    this.camPitch = THIRD_PERSON_CAMERA_CONFIG.defaultPitch;
    this.emitHudSnapshot();
    if (requestLock) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Ignore if pointer lock is blocked
      }
    }
  }

  public equipTutorialWeapon(weaponId: WeaponId): void {
    if (this.encounterMode !== 'tutorial_lobby') return;
    if (!isValidWeaponId(weaponId)) return;
    this.combat.weapon = weaponId;
    this.activeRunLoadout = createRunLoadoutSnapshot(weaponId, null, null);
    this.clearAllActiveWeaponUltimates();
    this.weaponSkillCooldown = 0;
    this.combat.blinkCooldown = 0;
    this.combat.markCooldown = 0;
    this.combat.specialCooldown = 0;
    this.combat.specialCharging = false;
    this.combat.specialChargeTime = 0;
    this.combat.attackTimer = 0;
    this.combat.attackStep = 0;
    this.combat.attackPhase = 'none';
    this.combat.comboResetTimer = 0;
    this.staffCastStep = 1;
    this.staffComboResetTimer = 0;
    this.hadesSkills.callGauge = 100;
    this.hadesSkills.callActive = false;
    this.hadesSkills.callRemaining = 0;
    resetWeaponHeatState(this.weaponHeat);
    this.playerRig.setWeaponVisuals(weaponId);
    this.playerRig.setWeaponHeatVisual(0, false);
    this.playerRig.setScytheExtension(0, 0);
    this.playerRig.clearChoreography();
    this.playerAccentLight.color.setHex(getWeaponDefinition(weaponId).accentInt);
    this.playerRig.update(0.016);
    this.vfx.spawnShockwaveRing(
      this.px,
      this.py,
      this.pz,
      2.6,
      getWeaponDefinition(weaponId).accentInt,
      0.34,
      true
    );
    this.audio.playHubStationChime();
    if (this.tutorialState) {
      recordTutorialEvent(this.tutorialState, { type: 'switch_weapon', weaponId });
    }
    const wDef = getWeaponDefinition(weaponId);
    const kit = getWeaponSkillKit(weaponId);
    this.showBanner(
      wDef.name.toUpperCase(),
      `${kit.stanceLabel} · E: ${kit.eSkill.name} · F: ${kit.ultimate.name}`,
      2.4
    );
    this.emitHudSnapshot();
  }

  public refillTutorialSkills(): void {
    if (this.encounterMode !== 'tutorial_lobby') return;
    this.weaponSkillCooldown = 0;
    this.combat.blinkCooldown = 0;
    this.combat.markCooldown = 0;
    this.combat.specialCooldown = 0;
    this.dashCharges = this.dashMaxCharges;
    this.dashRechargeTimer = 0;
    this.hadesSkills.callGauge = 100;
    this.combat.hp = this.combat.maxHp;
    this.ghostHp = this.combat.maxHp;
    resetWeaponHeatState(this.weaponHeat);
    for (const spawn of TUTORIAL_DUMMY_SPAWNS) {
      const existing = this.enemies.find((e) => e.id === spawn.id && e.aiState !== 'dead');
      if (!existing) {
        this.spawnTutorialDummy(spawn.id);
      } else {
        existing.hp = existing.maxHp;
        existing.x = spawn.position.x;
        existing.z = spawn.position.z;
        existing.rig.root.position.set(existing.x, existing.y, existing.z);
      }
    }
    this.tutorialState?.dummyRespawnTimers.clear();
    this.audio.playBlinkRefresh();
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.2, 0x38e8f2, 0.34, true);
    this.emitHudSnapshot();
  }

  private spawnTutorialDummy(spawnId: string): void {
    const spec = TUTORIAL_DUMMY_SPAWNS.find((s) => s.id === spawnId);
    if (!spec) return;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].id === spawnId) {
        this.scene.remove(this.enemies[i].rig.root);
        this.enemies[i].rig.dispose();
        this.enemies.splice(i, 1);
      }
    }
    this.spawnEnemyEntity({
      id: spec.id,
      variant: 'hollow',
      x: spec.position.x,
      z: spec.position.z,
      yaw: Math.PI,
      strafeDir: 1,
      cooldown: 99,
      patrolPoints: [],
      patrolling: false,
    });
    const spawned = this.enemies[this.enemies.length - 1];
    if (spawned && spawned.id === spec.id) {
      spawned.name = spec.label;
      spawned.hp = spec.maxHp;
      spawned.maxHp = spec.maxHp;
      this.vfx.spawnShockwaveRing(spec.position.x, 0, spec.position.z, 2.2, 0x38e8f2, 0.32, true);
    }
  }

  public setHubModalOpen(stationId: HubStationId | null): void {
    if (stationId === null) {
      closeHubStationModal(this.hubState);
    } else {
      this.hubState.activeModalStation = stationId;
      this.releasePointerLock();
    }
    this.syncAnchorHubVisuals();
    this.emitHudSnapshot();
  }

  public notifyHubUpgradePurchased(): void {
    this.anchorHub?.triggerUpgradePulse();
    this.audio.playHubStationChime();
    this.syncAnchorHubVisuals();
    this.emitHudSnapshot();
  }

  private syncAnchorHubVisuals(): void {
    if (!this.anchorHub) return;
    const profile = this.profileService.getProfile();
    const prompt =
      this.encounterMode === 'anchor_hub'
        ? resolveActiveHubStation(
            { x: this.px, y: this.py, z: this.pz },
            this.playerYaw,
            this.hubState
          )
        : null;
    this.anchorHub.syncHubVisualState({
      unlockedWeapons: profile.unlockedWeapons,
      selectedWeapon: profile.selectedWeapon,
      highlightedStation: this.hubState.activeModalStation ?? prompt?.stationId ?? null,
      departureProgress: this.hubTransitionProgress,
    });
  }

  private clearSpecialArenaVisuals(): void {
    resetWeaponHeatState(this.weaponHeat);
    clearAllFractureMarks(this.fractureMarks);
    this.eventHorizon = null;
    this.activeArchitectZones = [];
    this.boonTriggerCooldowns.clear();
    this.vfx.syncEventHorizonField(false, 0, 0, 0, 1, 0, 0);
    this.vfx.syncConduitTethers([]);
    this.vfx.syncArchitectZones([], 0);
    this.playerRig.setWeaponHeatVisual(0, false);
    this.playerRig.setScytheExtension(0, 0);
  }

  public startAnomalyRun(requestLock = true): void {
    if (requestLock) {
      this.audio.unlock();
    }
    this.tutorialState = null;
    resetHubInteractionState(this.hubState);
    this.hubTransitionProgress = 0;
    this.encounterMode = 'anomaly_run';
    this.resetRunState();
    this.clearHeldInputs();
    this.setPhase('playing');
    const bp = getChamberBlueprint(this.anomalyRun.chamberNumber, this.anomalyRun.currentScene, {
      seed: this.anomalyRun.seed,
      category: this.anomalyRun.currentCategory,
      runPlan: this.anomalyRun.runPlan,
    });
    this.showBanner(bp.sectorTag, bp.subtitle, 3.4);
    this.camYaw = 0;
    this.camPitch = THIRD_PERSON_CAMERA_CONFIG.defaultPitch;
    if (requestLock) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Ignore if pointer lock is blocked
      }
    }
  }

  public startGame(requestLock = true): void {
    if (requestLock) {
      this.audio.unlock();
    }
    this.tutorialState = null;
    if (this.encounterMode !== 'main' || this.phase === 'victory' || this.phase === 'defeat') {
      this.encounterMode = 'main';
      this.resetRunState();
    }
    this.clearHeldInputs();
    this.setPhase('playing');
    const reg = ADVENTURE_REGIONS[this.adventure.currentRegion];
    this.showBanner(reg.name.toUpperCase(), reg.subtitle, 3.6);
    this.camYaw = 0;
    this.camPitch = THIRD_PERSON_CAMERA_CONFIG.defaultPitch;
    if (requestLock) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Ignore if pointer lock is blocked
      }
    }
  }

  /**
   * Launches directly into a specific Broken Chapel region (for ?region= inspection & testing).
   */
  public startRegion(region: RegionId, requestLock = false): void {
    if (requestLock) {
      this.audio.unlock();
    }
    if (this.activeOfficialRunId) {
      this.profileService.abandonActiveRun(this.stats.elapsedSeconds);
      this.activeOfficialRunId = null;
    }
    this.permanentMods = NEUTRAL_PERMANENT_MODIFIERS;
    this.encounterMode = 'main';
    this.applyActiveWorld('chapel');
    const { state, spawn } = createRegionStartState(region);
    this.adventure = state;
    this.resetPlayerAndSceneAt(spawn.x, spawn.y, spawn.z, 0, true);
    setSanctumBarrierSolid(!this.adventure.barrierUnlocked);

    if (region === 'entrance') {
      this.spawnAdventureEncounter('enc_entrance', true);
    } else if (region === 'sanctum') {
      // Pre-awaken the Hollow Sanctum defenders so the room is immediately alive on inspection
      this.adventure.triggeredEncounters.enc_sanctum = true;
      this.spawnAdventureEncounter('enc_sanctum', false);
    } else if (region === 'abyssal_gate') {
      this.adventure.triggeredEncounters.enc_exemplar = true;
      this.spawnAdventureEncounter('enc_exemplar', false);
    }

    // Apply target regional fog immediately
    const regSpec = ADVENTURE_REGIONS[region];
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(regSpec.fogHex);
      this.scene.fog.density = regSpec.fogDensity;
    }

    this.clearHeldInputs();
    this.setPhase('playing');
    this.showBanner(regSpec.name.toUpperCase(), regSpec.subtitle, 3.4);
  }

  /**
   * Respawns at the most recently reached Broken Chapel checkpoint while preserving
   * cleared encounters, activated seals, unlocked barrier, and lore discoveries.
   */
  public respawnFromCheckpoint(requestLock = true): void {
    if (this.encounterMode !== 'main') {
      this.restartRun();
      return;
    }
    if (requestLock) {
      this.audio.unlock();
    }
    const cp = prepareCheckpointRespawn(this.adventure);
    this.resetPlayerAndSceneAt(cp.spawnPos.x, cp.spawnPos.y, cp.spawnPos.z, cp.spawnYaw, false);
    setSanctumBarrierSolid(!this.adventure.barrierUnlocked);

    // Re-populate entrance patrol if not yet cleared and respawning at the portico
    if (cp.id === 'cp_entrance' && !this.adventure.clearedEncounters.enc_entrance) {
      this.spawnAdventureEncounter('enc_entrance', true);
    }

    this.clearHeldInputs();
    this.setPhase('playing');
    this.showBanner(cp.name.toUpperCase(), 'Returned to the last attunement waystone', 3.0);
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.2, DARK_MYTHIC_INT.spectralCyan, 0.45);
  }

  public startMixedChallenge(challengeId: ArenaModeId, requestLock = true): void {
    if (challengeId === 'anomaly_run') {
      this.startAnomalyRun(requestLock);
      return;
    }
    if (requestLock) {
      this.audio.unlock();
    }
    const spec = getArenaModeSpec(challengeId);
    if (!spec) return;
    this.encounterMode = challengeId;
    this.resetRunState();
    this.clearHeldInputs();
    this.setPhase('playing');
    this.showBanner(spec.title.toUpperCase(), spec.subtitle, 3.4);
    this.audio.playEnemyTelegraph('lancer', { x: 0, y: 1.5, z: -4 });
  }

  public selectBoon(boonId: BoonId): void {
    if (this.phase !== 'boon_select' || this.encounterMode !== 'anomaly_run') return;
    const offer = this.anomalyRun.boonOffers.find((o) => o.id === boonId);
    if (!offer) return;
    const res = applyChosenBoon(this.anomalyRun, offer);
    this.profileService.recordBoonSelected(this.activeOfficialRunId, offer.id);
    this.boonMods = computeBoonModifiers(this.anomalyRun.activeBoons);
    if (this.boonMods.legendaryBarrierCooldownSec > 0 && !this.aegisWardReady && this.aegisWardCooldown <= 0) {
      this.aegisWardReady = true;
    }
    this.recomputeEffectivePlayerVitals(res.instantHeal + (res.maxHpDelta > 0 ? res.maxHpDelta : 0));

    // Trigger Combo toast for newly activated or newly eligible Combos
    if (offer.isSynergy) {
      this.synergyToastSeq += 1;
      this.synergyToast = {
        seq: this.synergyToastSeq,
        kind: 'activated',
        title: `COMBO UNLOCKED · ${offer.name.toUpperCase()}`,
        subtitle: offer.summary,
        accentHex: offer.accentHex,
        opacity: 1,
        timer: 4.2,
        duration: 4.2,
      };
    } else if (res.newlyEligibleSynergies.length > 0) {
      const synId = res.newlyEligibleSynergies[0];
      const synDef = BOON_CATALOG[synId];
      if (synDef) {
        this.synergyToastSeq += 1;
        this.synergyToast = {
          seq: this.synergyToastSeq,
          kind: 'eligible',
          title: `COMBO READY · ${synDef.name.toUpperCase()}`,
          subtitle: 'Can now appear in future Power choices',
          accentHex: '#f59e0b',
          opacity: 1,
          timer: 4.4,
          duration: 4.4,
        };
      }
    }

    // Unlock dual Hades 3D Exit Rift Doors at the far end of the current urban arena!
    this.anomalyRun.doorOptions = generateChamberDoors(this.anomalyRun, this.combat.weapon);
    this.chamberDoors?.setDoors(this.anomalyRun.doorOptions, true);

    this.audio.playVictoryChime();
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 4.4, DARK_MYTHIC_INT.spectralCyan, 0.55);
    this.setPhase('playing');
    this.showBanner(
      offer.name.toUpperCase(),
      'Room Clear · Walk to an exit door and press [F]',
      3.4
    );
  }

  public selectCatalystBoon(boonId: BoonId): void {
    if (this.phase !== 'catalyst_select' || this.encounterMode !== 'anomaly_run') return;
    const { upgraded, maxHpDelta, instantHeal } = applyCatalystUpgrade(this.anomalyRun, boonId);
    if (!upgraded) return;
    this.boonMods = computeBoonModifiers(this.anomalyRun.activeBoons);
    this.recomputeEffectivePlayerVitals(instantHeal + Math.max(0, maxHpDelta));

    this.synergyToastSeq += 1;
    this.synergyToast = {
      seq: this.synergyToastSeq,
      kind: 'catalyst',
      title: `LEVELED UP · ${upgraded.name.toUpperCase()} LV.${upgraded.level}`,
      subtitle: upgraded.shortStat,
      accentHex: '#38bdf8',
      opacity: 1,
      timer: 3.6,
      duration: 3.6,
    };

    this.anomalyRun.doorOptions = generateChamberDoors(this.anomalyRun, this.combat.weapon);
    this.chamberDoors?.setDoors(this.anomalyRun.doorOptions, true);

    this.audio.playVictoryChime();
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 4.6, 0x38bdf8, 0.55);
    this.setPhase('playing');
    this.showBanner(
      `${upgraded.name.toUpperCase()} · LV.${upgraded.level}`,
      'Anomaly Catalyst Applied · Step to a glowing Rift Gate and press [F]',
      4.0
    );
  }

  private getActiveArtifactEffects() {
    return resolveArtifactEffectsForChamber(
      this.encounterMode === 'anomaly_run' ? this.activeRunLoadout.artifactId : null,
      this.anomalyRun.chamberNumber
    );
  }

  private getActiveAspectMods() {
    return computeAspectCombatModifiers(
      this.combat.weapon,
      this.encounterMode === 'anomaly_run' ? this.activeRunLoadout.aspectId : null
    );
  }

  private recomputeEffectivePlayerVitals(instantHeal = 0): void {
    const artifactEffects = this.getActiveArtifactEffects();
    const rawMaxHp = computeEffectiveMaxHp(
      COMBAT_CONSTANTS.playerMaxHp,
      this.permanentMods,
      this.boonMods.maxHpBonus + this.sanctuaryMaxHpBonus + artifactEffects.bonusMaxHp
    );
    const nextMaxHp = Math.max(40, Math.round(rawMaxHp * this.corruptionMods.maxHpMult));
    this.combat.maxHp = nextMaxHp;
    if (instantHeal > 0) {
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + instantHeal);
    } else {
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp);
    }
    this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
    this.dashMaxCharges = Math.max(
      1,
      2 + this.boonMods.extraDashCharges - this.corruptionMods.dashChargePenalty
    );
    this.dashCharges = Math.min(this.dashCharges, this.dashMaxCharges);
  }

  public resolveChamberEventOption(optionId: string): void {
    if (this.phase !== 'chamber_event' || !this.activeChamberEvent) return;
    const evt = this.activeChamberEvent;

    if (optionId === 'sanctuary_heal') {
      const healAmt = Math.round(this.combat.maxHp * 0.45);
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + healAmt);
      this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
      this.audio.playVictoryChime();
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 4.0, 0x38e8f2, 0.5);
      this.completeSpecialNonCombatChamber('SANCTUARY RESTORED', `+${healAmt} Vitality · Exit Gates Unlocked`);
      return;
    }

    if (optionId === 'sanctuary_fortify') {
      this.sanctuaryMaxHpBonus += 15;
      const healAmt = Math.round(this.combat.maxHp * 0.2) + 15;
      this.recomputeEffectivePlayerVitals(healAmt);
      this.audio.playVictoryChime();
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 4.0, 0x7cecf4, 0.5);
      this.completeSpecialNonCombatChamber('WEAVE STABILIZED', '+15 Max Vitality · Exit Gates Unlocked');
      return;
    }

    if (optionId === 'cache_residue') {
      const artifactEffects = this.getActiveArtifactEffects();
      const residueAmt = Math.round(
        20 * (1 + this.corruptionMods.residueBonusRate + artifactEffects.specialEventResidueBonusRate)
      );
      const applied = this.profileService.recordSpecialEventResidue(
        this.activeOfficialRunId,
        `cache_c${evt.chamberNumber}`,
        residueAmt,
        this.stats.elapsedSeconds
      );
      if (applied) {
        this.triggerResidueGainFeedback('event', residueAmt);
      }
      this.audio.playVictoryChime();
      this.completeSpecialNonCombatChamber('RESIDUE EXTRACTED', `+${residueAmt} Anomaly Residue Secured`);
      return;
    }

    if (optionId === 'cache_catalyst') {
      const offers = rollCatalystOffers(this.anomalyRun, this.anomalyRun.activeBoons, 3);
      if (offers.length > 0) {
        this.activeChamberEvent = null;
        this.anomalyRun.chamberCleared = true;
        this.anomalyRun.catalystOffers = offers;
        this.audio.playHubStationChime();
        this.setPhase('catalyst_select');
        return;
      }
      // Clean fallback to Rare+ Boon draft if no levelable Boons are owned
      optionId = 'cache_boon';
    }

    if (optionId === 'cache_boon') {
      this.activeChamberEvent = null;
      this.anomalyRun.chamberCleared = true;
      this.anomalyRun.boonOffers = rollBoonOffers(
        this.anomalyRun,
        undefined,
        3,
        this.combat.weapon,
        'rare',
        this.corruptionMods.rarityBoost,
        this.activeRunLoadout.artifactId
      );
      this.audio.playHubStationChime();
      this.setPhase('boon_select');
      return;
    }

    if (optionId === 'cache_medkit') {
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + 35);
      this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
      this.anomalyRun.shards += 25;
      this.audio.playVictoryChime();
      this.completeSpecialNonCombatChamber('CACHE EXTRACTED', '+35 Vitality & +25 Shards');
      return;
    }

    if (optionId.startsWith('shrine_accept:')) {
      const modId = optionId.slice('shrine_accept:'.length) as CorruptionModifierId;
      const spec = CORRUPTION_MODIFIERS[modId];
      if (spec) {
        if (!this.anomalyRun.activeCorruptions.some((c) => c.id === spec.id)) {
          this.anomalyRun.activeCorruptions.push({
            id: spec.id,
            name: spec.name,
            benefitText: spec.benefitText,
            penaltyText: spec.penaltyText,
            accentHex: spec.accentHex,
          });
        }
        this.corruptionMods = computeCorruptionEffects(this.anomalyRun.activeCorruptions);
        this.recomputeEffectivePlayerVitals(0);
        this.audio.playRuptureRelease(0.85, { x: this.px, y: this.py + 1.0, z: this.pz });
        this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 4.8, 0xf43f5e, 0.55, true);
        this.completeSpecialNonCombatChamber(
          `${spec.name.toUpperCase()} ACCEPTED`,
          `${spec.benefitText} · ${spec.penaltyText}`
        );
        return;
      }
    }

    if (optionId === 'shrine_decline' || optionId === 'trial_skip') {
      this.completeSpecialNonCombatChamber('BYPASSED SAFELY', 'Exit Rift Gates Unlocked');
      return;
    }

    if (optionId === 'trial_accept') {
      this.activeChamberEvent = null;
      this.fractureTrialActive = true;
      this.anomalyRun.chamberCleared = false;
      const bp = getChamberBlueprint(this.anomalyRun.chamberNumber, this.anomalyRun.currentScene, {
        seed: this.anomalyRun.seed,
        category: 'fracture_trial',
        runPlan: this.anomalyRun.runPlan,
      });
      this.anomalyRun.subWaveIndex = 1;
      this.anomalyRun.subWaveTotal = Math.max(1, bp.waves.length);
      this.encounterState = 'wave1';
      if (bp.waves.length > 0) {
        this.spawnAnomalyWave(bp.waves[0], this.anomalyRun.chamberNumber, 1);
      }
      this.audio.playEnemyTelegraph('lancer', { x: this.px, y: this.py + 1.5, z: this.pz - 6 });
      this.setPhase('playing');
      this.showBanner('FRACTURE TRIAL ENGAGED', 'Defeat the high-risk assault for +25 Residue & Rare Core', 3.6);
      this.emitHudSnapshot();
      return;
    }
  }

  private completeSpecialNonCombatChamber(title: string, subtitle: string): void {
    this.activeChamberEvent = null;
    this.anomalyRun.chamberCleared = true;
    this.anomalyRun.boonDraftCompleted = true;
    this.profileService.recordChamberCleared(
      this.activeOfficialRunId,
      this.anomalyRun.chamberNumber,
      this.stats.elapsedSeconds
    );
    this.anomalyRun.doorOptions = generateChamberDoors(this.anomalyRun, this.combat.weapon);
    this.chamberDoors?.setDoors(this.anomalyRun.doorOptions, true);
    this.setPhase('playing');
    this.showBanner(title, subtitle, 3.6);
    this.emitHudSnapshot();
  }

  public enterChamberDoor(doorId: 'left' | 'right'): void {
    if (this.encounterMode !== 'anomaly_run' || !this.anomalyRun.chamberCleared) return;
    const door = this.anomalyRun.doorOptions.find((d) => d.id === doorId);
    if (!door) return;

    this.audio.playShadowBlinkArrival({ x: this.px, y: this.py + 1.2, z: this.pz });
    this.anomalyRun.chamberNumber = door.targetChamber;
    this.anomalyRun.currentScene = door.targetScene;
    this.anomalyRun.currentCategory = door.chamberCategory;
    this.anomalyRun.pendingRewardType = door.rewardType;
    this.anomalyRun.chamberCleared = false;
    this.anomalyRun.boonDraftCompleted = false;
    this.anomalyRun.doorOptions = [];
    if (!this.anomalyRun.visitedScenes.includes(door.targetScene)) {
      this.anomalyRun.visitedScenes.push(door.targetScene);
    }
    this.chamberDoors?.setDoors([], false);

    // Apply Vitality Cache heal when choosing a Med-Link / Vitality gate
    if (door.rewardType === 'vitality') {
      const healAmt = door.targetChamber === ANOMALY_RUN_TOTAL_CHAMBERS ? 50 : 40;
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + healAmt);
      this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
    }

    this.loadAnomalyChamber(
      this.anomalyRun.chamberNumber,
      this.anomalyRun.currentScene,
      this.anomalyRun.currentCategory
    );
  }

  private getUrbanSpawnForScene(sceneId: UrbanSceneId): { x: number; y: number; z: number } {
    if (sceneId === 'urban_subway') return URBAN_SUBWAY_SPAWN.playerSpawn;
    if (sceneId === 'urban_rooftop') return URBAN_ROOFTOP_SPAWN.playerSpawn;
    if (sceneId === 'urban_garage') return URBAN_GARAGE_SPAWN.playerSpawn;
    return CHAMBER_CATALOG[sceneId]?.playerSpawn ?? URBAN_GARAGE_SPAWN.playerSpawn;
  }

  private loadAnomalyChamber(
    chamberNumber: number,
    sceneId: UrbanSceneId,
    category: SpecialChamberCategory = chamberNumber >= ANOMALY_RUN_TOTAL_CHAMBERS ? 'boss' : 'combat'
  ): void {
    this.applyActiveWorld(sceneId);
    const spawn = this.getUrbanSpawnForScene(sceneId);
    const bp = getChamberBlueprint(chamberNumber, sceneId, {
      seed: this.anomalyRun.seed,
      category,
      runPlan: this.anomalyRun.runPlan,
    });

    this.clearEnemies();
    this.clearProjectiles();
    this.clearHazards();
    this.clearSpecialArenaVisuals();
    this.tokenPool.clear();
    this.activeChamberEvent = null;
    this.fractureTrialActive = false;

    this.px = spawn.x;
    this.py = spawn.y;
    this.pz = spawn.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.playerYaw = 0;
    this.camYaw = 0;
    this.camPitch = THIRD_PERSON_CAMERA_CONFIG.defaultPitch;
    this.camDistance = THIRD_PERSON_CAMERA_CONFIG.combatDistance;
    this.camCrowdDist = 0;
    this.camSmoothedSafeDist = this.camDistance;
    const chamberCamPose = computeThirdPersonCameraPose({
      playerX: spawn.x,
      playerY: spawn.y,
      playerZ: spawn.z,
      yaw: this.camYaw,
      pitch: this.camPitch,
      isHub: false,
    });
    this.camCurrentPos.set(chamberCamPose.cameraX, chamberCamPose.cameraY, chamberCamPose.cameraZ);
    this.camLookTarget.set(chamberCamPose.targetX, chamberCamPose.targetY, chamberCamPose.targetZ);
    this.camera.fov = chamberCamPose.fov;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);
    this.camera.updateMatrixWorld(true);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.grounded = true;
    this.dashCharges = this.dashMaxCharges;
    this.dashRechargeTimer = 0;
    this.dashStrikeWindowTimer = 0;
    this.currentSwingIsDashStrike = false;
    this.specialAnimTimer = 0;
    this.specialAnimClip = null;
    this.pendingBlink = null;
    this.activeBlinkCombo = null;
    this.blinkCamAlignTimer = 0;
    this.weaponSkillCooldown = 0;
    this.activeJudgementFlash = null;
    this.activeStarfallRain = null;
    this.activeTitanLeap = null;
    this.activeBulletStorm = null;
    this.activeSoulReap = null;
    this.clearAllActiveWeaponUltimates();
    resetTransientWeaponCombatState(this.combat);
    resetHadesCastForChamber(this.hadesSkills);
    this.playerRig.clearChoreography();
    this.vfx.updateRuptureTelegraph(false, 0, 0, 0, 0, 0, 1, 1);
    this.playerRig.setWeaponCharge(false, 0);

    this.anomalyRun.currentCategory = category;
    this.waveIndex = chamberNumber;
    this.stats.waveReached = Math.max(this.stats.waveReached, chamberNumber);
    this.profileService.recordChamberEntered(
      this.activeOfficialRunId,
      chamberNumber,
      this.stats.elapsedSeconds
    );

    const sectorDispatch = getSectorLoreDispatch(sceneId);
    const newlyUnlockedSectorLore = this.profileService.recordLoreDiscovery(sectorDispatch.loreId);

    // Refresh per-chamber Artifact Shield (Basalt Aegis) & Legendary Aegis Ward
    const artifactEffects = this.getActiveArtifactEffects();
    this.chamberShieldActive = artifactEffects.chamberFirstHitShield;
    this.aegisWardReady = this.boonMods.legendaryBarrierCooldownSec > 0;
    this.aegisWardCooldown = 0;

    // Non-combat or pre-activation special chambers (Sanctuary, Anomaly Cache, Corrupted Shrine, Fracture Trial)
    if (
      category === 'sanctuary' ||
      category === 'anomaly_cache' ||
      category === 'corrupted_shrine' ||
      category === 'fracture_trial'
    ) {
      this.anomalyRun.subWaveIndex = 0;
      this.anomalyRun.subWaveTotal = bp.waves.length;
      this.encounterState = 'explore';
      const hasLevelableBoons = this.anomalyRun.activeBoons.some(canLevelBoon);
      this.activeChamberEvent = buildSpecialChamberEventView(
        category,
        chamberNumber,
        this.anomalyRun.seed,
        this.anomalyRun.activeCorruptions,
        hasLevelableBoons
      );
      if (this.activeChamberEvent.fragment) {
        this.profileService.recordLoreDiscovery(this.activeChamberEvent.fragment.id);
      }
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.6, DARK_MYTHIC_INT.spectralCyan, 0.45);
      this.setPhase('chamber_event');
      this.emitHudSnapshot();
      return;
    }

    this.anomalyRun.subWaveIndex = 1;
    this.anomalyRun.subWaveTotal = Math.max(1, bp.waves.length);
    this.encounterState = 'wave1';
    if (bp.waves.length > 0) {
      this.spawnAnomalyWave(bp.waves[0], chamberNumber, 1);
    }
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.6, DARK_MYTHIC_INT.spectralCyan, 0.45);
    this.showBanner(bp.sectorTag, bp.subtitle, 3.8);
    const comm = selectInRunStoryComm(
      chamberNumber,
      category,
      this.profileService.getProfile().runsStarted
    );
    if (comm) {
      this.storyComm = comm;
      this.storyCommDuration = 6.4;
      this.storyCommTimer = this.storyCommDuration;
      this.loreTimer = 0;
    } else if (newlyUnlockedSectorLore || chamberNumber === 1 || category === 'boss') {
      this.loreTitle = sectorDispatch.title;
      this.loreText = sectorDispatch.text;
      this.loreDuration = 5.6;
      this.loreTimer = this.loreDuration;
    }
    this.emitHudSnapshot();
  }

  private spawnAnomalyWave(
    spawns: ReadonlyArray<{
      variant: EnemyVariant;
      x: number;
      z: number;
      yaw: number;
      strafeDir: number;
      initialCooldown: number;
    }>,
    chamberNumber: number,
    waveNum: number
  ): void {
    this.challengeTotalEnemies = spawns.length;
    spawns.forEach((member, idx) => {
      this.spawnEnemyEntity({
        id: `c${chamberNumber}_w${waveNum}_${member.variant}_${idx}`,
        variant: member.variant,
        x: member.x,
        z: member.z,
        yaw: member.yaw,
        strafeDir: member.strafeDir,
        cooldown: member.initialCooldown,
        patrolPoints: [],
        patrolling: false,
      });
    });
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.clearHeldInputs();
    this.setPhase('playing');
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.setPhase('paused');
  }

  public returnToTitle(): void {
    if (this.activeOfficialRunId) {
      this.profileService.abandonActiveRun(this.stats.elapsedSeconds);
      this.activeOfficialRunId = null;
    }
    this.lastResidueGain = null;
    this.lastOfficialRunResults = null;
    this.setupUrbanTitleStage();
    this.setPhase('title');
    this.positionTitleCamera(0);
  }

  public getPlayerProfile(): PlayerProfile {
    return this.profileService.getProfile();
  }

  public getActivePermanentModifiers(): PermanentModifiers {
    return this.permanentMods;
  }

  public purchasePermanentUpgrade(
    upgradeId: string,
    expectedCurrentRank?: number
  ): UpgradePurchaseResult {
    const result = this.profileService.purchasePermanentUpgrade(
      upgradeId,
      expectedCurrentRank
    );
    this.emitHudSnapshot();
    return result;
  }

  public unlockWeapon(weaponId: string): WeaponUnlockResult {
    const result = this.profileService.unlockWeapon(weaponId);
    if (result.ok) {
      this.syncAnchorHubVisuals();
    }
    this.emitHudSnapshot();
    return result;
  }

  public selectWeapon(weaponId: string): WeaponSelectResult {
    const result = this.profileService.selectWeapon(weaponId);
    if (result.ok && (this.phase === 'title' || this.encounterMode === 'anchor_hub')) {
      this.combat.weapon = result.weaponId;
      this.activeRunLoadout = this.profileService.getRunLoadoutSnapshot();
      this.clearAllActiveWeaponUltimates();
      this.playerRig.setWeaponVisuals(result.weaponId);
      this.playerRig.setWeaponHeatVisual(0, false);
      this.playerRig.setScytheExtension(0, 0);
      this.playerAccentLight.color.setHex(getWeaponDefinition(result.weaponId).accentInt);
      this.playerRig.update(0.016);
      this.syncAnchorHubVisuals();
      this.renderer.render(this.scene, this.camera);
    }
    this.emitHudSnapshot();
    return result;
  }

  public unlockWeaponAspect(aspectId: string): AspectUnlockResult {
    const result = this.profileService.unlockWeaponAspect(aspectId);
    if (result.ok) {
      this.syncAnchorHubVisuals();
    }
    this.emitHudSnapshot();
    return result;
  }

  public selectWeaponAspect(weaponId: WeaponId, aspectId: string): AspectSelectResult {
    const result = this.profileService.selectWeaponAspect(weaponId, aspectId);
    if (result.ok && (this.phase === 'title' || this.encounterMode === 'anchor_hub')) {
      this.activeRunLoadout = this.profileService.getRunLoadoutSnapshot();
      this.syncAnchorHubVisuals();
    }
    this.emitHudSnapshot();
    return result;
  }

  public unlockArtifact(artifactId: string): ArtifactUnlockResult {
    const result = this.profileService.unlockArtifact(artifactId);
    if (result.ok) {
      this.syncAnchorHubVisuals();
    }
    this.emitHudSnapshot();
    return result;
  }

  public selectArtifact(artifactId: ArtifactId | null): ArtifactSelectResult {
    const result = this.profileService.selectArtifact(artifactId);
    if (result.ok && (this.phase === 'title' || this.encounterMode === 'anchor_hub')) {
      this.activeRunLoadout = this.profileService.getRunLoadoutSnapshot();
      this.syncAnchorHubVisuals();
    }
    this.emitHudSnapshot();
    return result;
  }

  public markLoreRead(loreId: string): void {
    if (this.profileService.markLoreRead(loreId)) {
      this.emitHudSnapshot();
    }
  }

  public markCutsceneWatched(episodeId: string): void {
    if (this.profileService.recordCutsceneWatched(episodeId)) {
      this.emitHudSnapshot();
    }
  }

  public resetPlayerProfile(): void {
    this.activeOfficialRunId = null;
    this.permanentMods = NEUTRAL_PERMANENT_MODIFIERS;
    this.lastResidueGain = null;
    this.lastOfficialRunResults = null;
    this.profileService.resetProfile();
    this.combat.weapon = DEFAULT_WEAPON_ID;
    this.activeRunLoadout = this.profileService.getRunLoadoutSnapshot();
    this.playerRig.setWeaponVisuals(DEFAULT_WEAPON_ID);
    this.syncAnchorHubVisuals();
    this.emitHudSnapshot();
  }

  /**
   * Internal non-visible preview helper used exclusively when explicit URL preview params
   * (`?preview_ui=boon|catalyst|build|results`) are passed during automated visual verification.
   */
  public applyPreviewUiMode(mode: 'boon' | 'catalyst' | 'build' | 'results'): void {
    this.startAnomalyRun(false);
    this.anomalyRun.chamberNumber = 3;
    const seedBoons: Array<{ id: BoonId; rarity: 'common' | 'rare' | 'epic'; level: number }> = [
      { id: 'splinter_crit', rarity: 'epic', level: 2 },
      { id: 'adrenaline_surge', rarity: 'rare', level: 1 },
      { id: 'corrosive_rift', rarity: 'rare', level: 2 },
      { id: 'obsidian_ward', rarity: 'common', level: 1 },
    ];
    this.anomalyRun.activeBoons = seedBoons.map((entry) => {
      const def = BOON_CATALOG[entry.id];
      return {
        id: def.id,
        name: def.name,
        aspect: def.aspect,
        family: def.family,
        rarity: entry.rarity,
        level: entry.level,
        maxLevel: def.maxLevel,
        levelable: def.levelable,
        isSynergy: def.isSynergy,
        isLegendary: def.isLegendary,
        shortStat: def.shortStatFor(entry.rarity, entry.level),
        accentHex: def.accentHex,
      };
    });
    this.boonMods = computeBoonModifiers(this.anomalyRun.activeBoons);
    this.recomputeEffectivePlayerVitals(0);
    this.killSurgeTimer = 3.2;
    this.chamberShieldActive = true;
    this.stats.kills = 18;
    this.stats.damageDealt = 4820;
    this.stats.maxCombo = 24;
    this.stats.elapsedSeconds = 184;

    if (mode === 'boon') {
      this.anomalyRun.boonOffers = rollBoonOffers(
        this.anomalyRun,
        'spectral',
        3,
        this.combat.weapon,
        'rare',
        0.15,
        this.activeRunLoadout.artifactId
      );
      this.setPhase('boon_select');
    } else if (mode === 'catalyst') {
      this.anomalyRun.catalystOffers = rollCatalystOffers(
        this.anomalyRun,
        this.anomalyRun.activeBoons,
        3
      );
      this.setPhase('catalyst_select');
    } else if (mode === 'results') {
      const synDef = BOON_CATALOG.syn_shatterstorm;
      this.anomalyRun.activeBoons.push({
        id: synDef.id,
        name: synDef.name,
        aspect: synDef.aspect,
        family: synDef.family,
        rarity: 'epic',
        level: 1,
        maxLevel: 1,
        levelable: false,
        isSynergy: true,
        isLegendary: false,
        shortStat: synDef.shortStatFor('epic', 1),
        accentHex: synDef.accentHex,
      });
      if (this.activeOfficialRunId) {
        this.profileService.recordChamberCleared(this.activeOfficialRunId, 1, 45);
        this.profileService.recordChamberCleared(this.activeOfficialRunId, 2, 110);
        this.profileService.recordChamberCleared(this.activeOfficialRunId, 3, 184);
        const finalized = this.profileService.finalizeRun(
          this.activeOfficialRunId,
          'completed',
          this.stats.elapsedSeconds
        );
        this.activeOfficialRunId = null;
        if (finalized) {
          const receipt = this.profileService.getLastSettlementReceipt();
          if (receipt) {
            this.lastOfficialRunResults = this.buildOfficialRunResults(receipt, 'completed');
          }
        }
      }
      this.setPhase('victory');
    } else {
      this.emitHudSnapshot();
    }
  }

  private triggerResidueGainFeedback(
    kind: 'standard' | 'elite' | 'boss' | 'chamber' | 'event',
    amount: number
  ): void {
    if (amount <= 0) return;
    this.residueGainSeq += 1;
    const label =
      kind === 'boss'
        ? `+${amount} Boss`
        : kind === 'chamber'
        ? `+${amount} Chamber`
        : kind === 'event'
        ? `+${amount} Event`
        : kind === 'elite'
        ? `+${amount} Elite`
        : `+${amount}`;
    const duration = kind === 'standard' ? 1.15 : 1.55;
    this.lastResidueGain = {
      seq: this.residueGainSeq,
      amount,
      label,
      tier: kind,
      timer: duration,
      duration,
    };
  }

  private buildOfficialRunResults(
    receipt: RunSettlementReceipt,
    outcome: 'completed' | 'failed'
  ): OfficialRunResults {
    const { ledger } = receipt;
    const totalEnemiesDefeated =
      ledger.standardEnemiesDefeated +
      ledger.eliteEnemiesDefeated +
      ledger.bossesDefeated;
    const activatedSynergies: BoonId[] = this.anomalyRun.activeBoons
      .filter((b) => b.isSynergy)
      .map((b) => b.id);
    return {
      runId: receipt.runId,
      runSeed: this.anomalyRun.seed,
      outcome,
      weaponId: this.activeRunLoadout.weaponId,
      weaponName: this.activeRunLoadout.weaponName,
      aspectId: this.activeRunLoadout.aspectId,
      aspectName: this.activeRunLoadout.aspectName,
      artifactId: this.activeRunLoadout.artifactId,
      artifactName: this.activeRunLoadout.artifactName,
      chambersReached: Math.max(this.anomalyRun.chamberNumber, ledger.highestChamberReached),
      chambersTotal: this.anomalyRun.chamberTotal,
      chambersCleared: ledger.chambersCleared,
      standardEnemiesDefeated: ledger.standardEnemiesDefeated,
      elitesDefeated: ledger.eliteEnemiesDefeated,
      bossesDefeated: ledger.bossesDefeated,
      totalEnemiesDefeated,
      durationSeconds: receipt.durationSeconds,
      damageDealt: this.stats.damageDealt,
      maxCombo: this.stats.maxCombo,
      acquiredBoons: [...this.anomalyRun.activeBoons],
      activatedSynergies,
      activeCorruptions: [...this.anomalyRun.activeCorruptions],
      ledger,
      previousPermanentResidue: receipt.previousPermanentResidue,
      updatedPermanentResidue: receipt.updatedPermanentResidue,
      personalRecords: [...receipt.personalRecords],
      deathLog: outcome === 'failed' ? this.deathLog : null,
    };
  }

  public restartRun(): void {
    this.audio.unlock();
    if (this.encounterMode === 'anchor_hub') {
      this.enterAnchorHub(false);
      return;
    }
    if (this.encounterMode === 'tutorial_lobby') {
      this.startTutorialLobby(false);
      return;
    }
    this.resetRunState();
    this.setPhase('playing');
    if (this.encounterMode === 'anomaly_run') {
      const bp = getChamberBlueprint(this.anomalyRun.chamberNumber, this.anomalyRun.currentScene, {
        seed: this.anomalyRun.seed,
        category: this.anomalyRun.currentCategory,
        runPlan: this.anomalyRun.runPlan,
      });
      this.showBanner(bp.sectorTag, bp.subtitle, 3.2);
    } else if (this.encounterMode !== 'main') {
      const spec = getArenaModeSpec(this.encounterMode);
      this.showBanner(spec.title.toUpperCase(), spec.subtitle, 3.0);
    } else {
      const reg = ADVENTURE_REGIONS.entrance;
      this.showBanner(reg.name.toUpperCase(), reg.subtitle, 3.2);
    }
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    return next;
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public setMasterVolume(val: number): void {
    this.audio.unlock();
    this.audio.setMasterVolume(val);
  }

  public setSfxVolume(val: number): void {
    this.audio.unlock();
    this.audio.setSfxVolume(val);
  }

  public setAmbienceVolume(val: number): void {
    this.audio.unlock();
    this.audio.setAmbienceVolume(val);
  }

  public getAudioVolumes(): AudioVolumeSettings {
    return this.audio.getVolumes();
  }

  public playUiSound(kind: 'click' | 'confirm' = 'click'): void {
    if (kind === 'confirm') this.audio.playUiConfirm();
    else this.audio.playUiClick();
  }

  public setSensitivity(val: number): void {
    this.mouseSensitivity = Math.max(0.3, Math.min(2.5, val));
  }

  public getSensitivity(): number {
    return this.mouseSensitivity;
  }

  /**
   * Character swapping is intentionally disabled in active M7 gameplay (single protagonist,
   * Spectral Daggers weapon). Battlemage rig, clips, and trySwitchForm remain preserved for
   * future adaptation into the Void Staff weapon.
   */
  public switchForm(_target: CombatForm): void {
    void trySwitchForm;
  }

  public registerCombatHook(listener: (evt: CombatHookEvent) => void): () => void {
    this.combatHookListeners.push(listener);
    return () => {
      const idx = this.combatHookListeners.indexOf(listener);
      if (idx >= 0) this.combatHookListeners.splice(idx, 1);
    };
  }

  private emitCombatHook(evt: CombatHookEvent): void {
    for (const listener of this.combatHookListeners) {
      listener(evt);
    }
  }

  private spawnDamagePopup(
    x: number,
    y: number,
    z: number,
    amount: number,
    kind: ScreenDamagePopup['kind'],
    label?: string,
    isLethal = false,
    dirX = 0,
    dirZ = 0
  ): void {
    this.damagePopups.push(
      createDamagePopupEntity({
        id: ++this.popupSeq,
        x,
        y,
        z,
        amount,
        kind,
        label,
        isLethal,
        dirX,
        dirZ,
      })
    );
    if (this.damagePopups.length > 22) {
      this.damagePopups.shift();
    }
  }

  private resetPlayerAndSceneAt(
    sx: number,
    sy: number,
    sz: number,
    yaw: number,
    resetStats: boolean,
    weaponId: WeaponId = DEFAULT_WEAPON_ID
  ): void {
    this.combat = createInitialPlayerCombatState(weaponId);
    this.playerRig.setFormVisuals('assassin');
    this.playerRig.setWeaponVisuals(weaponId);
    this.playerRig.setWeaponCharge(false, 0);
    this.vfx.updateRuptureTelegraph(false, 0, 0, 0, 0, 0, 1, 1);
    this.playerAccentLight.color.setHex(getWeaponDefinition(weaponId).accentInt);

    this.px = sx;
    this.py = sy;
    this.pz = sz;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.playerYaw = yaw;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.ghostHp = this.combat.maxHp;
    this.playerHitFlash = 0;
    this.specialAnimTimer = 0;
    this.specialAnimClip = null;
    this.pendingBlink = null;
    this.activeBlinkCombo = null;
    this.blinkCamAlignTimer = 0;
    this.weaponSkillCooldown = 0;
    this.activeJudgementFlash = null;
    this.activeStarfallRain = null;
    this.activeTitanLeap = null;
    this.activeBulletStorm = null;
    this.activeSoulReap = null;
    this.soulReapTetherIds = [];
    this.clearAllActiveWeaponUltimates();
    this.vrShotStep = 1;
    this.staffCastStep = 1;
    this.staffComboResetTimer = 0;
    this.playerRig.clearChoreography();
    if (resetStats) {
      this.hadesSkills = createInitialHadesSkillsState();
    } else {
      resetHadesCastForChamber(this.hadesSkills);
    }
    this.locomotionTier = 'Idle';
    this.lastLocoPhase = 0;
    this.lastLocoTier = 'Idle';
    this.defeatBeatTimer = 0;
    this.hitstopTimer = 0;
    this.loreTimer = 0;
    this.storyCommTimer = 0;
    this.storyComm = null;
    this.lastWishX = -Math.sin(yaw);
    this.lastWishZ = -Math.cos(yaw);
    this.damagePopups = [];
    this.softTargetRing.visible = false;
    this.camYaw = yaw;
    this.camPitch = THIRD_PERSON_CAMERA_CONFIG.defaultPitch;
    this.camDistance =
      this.encounterMode === 'anchor_hub'
        ? THIRD_PERSON_CAMERA_CONFIG.hubDistance
        : THIRD_PERSON_CAMERA_CONFIG.combatDistance;
    this.camCrowdDist = 0;
    this.camSmoothedSafeDist = this.camDistance;
    this.camShakeTrauma = 0;
    this.camImpulseX = 0;
    this.camImpulseY = 0;
    this.camImpulseZ = 0;
    this.dashBufferTimer = 0;
    this.nearMissCooldown = 0;
    this.chamberClearSlowMo = createChamberClearSlowMoState();
    const initPose = computeThirdPersonCameraPose({
      playerX: sx,
      playerY: sy,
      playerZ: sz,
      yaw: this.camYaw,
      pitch: this.camPitch,
      isHub: this.encounterMode === 'anchor_hub',
    });
    this.camCurrentPos.set(initPose.cameraX, initPose.cameraY, initPose.cameraZ);
    this.camLookTarget.set(initPose.targetX, initPose.targetY, initPose.targetZ);
    this.camera.fov = initPose.fov;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);
    this.camera.updateMatrixWorld(true);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, yaw, 0);
    this.playerRig.playClip('Idle', 0.05, 1, false, true);

    this.clearEnemies();
    this.clearProjectiles();
    this.clearHazards();
    this.tokenPool.clear();
    this.attackHandoffTimer = 0;
    this.damageHistory = createDamageHistoryState();
    this.deathLog = null;
    if (resetStats) {
      this.stats = this.createEmptyStats();
    }
  }

  private applyActiveWorld(world: ActiveWorldId): void {
    this.activeWorld = world;
    setActivePhysicsWorld(world);
    document.body.dataset.world = world;

    // Ensure shared 3D Hades chamber doors exist in scene
    if (!this.chamberDoors && isUrbanWorld(world)) {
      this.chamberDoors = createChamberDoorsVisual();
      this.scene.add(this.chamberDoors.group);
    }

    // Toggle all environments cleanly
    this.chapel.group.visible = world === 'chapel';
    if (this.anchorHub) this.anchorHub.group.visible = world === 'anchor_hub';
    if (this.urbanGarage) this.urbanGarage.group.visible = world === 'urban_garage';
    if (this.urbanSubway) this.urbanSubway.group.visible = world === 'urban_subway';
    if (this.urbanRooftop) this.urbanRooftop.group.visible = world === 'urban_rooftop';
    for (const key of Object.keys(this.newUrbanChambers) as NewUrbanChamberId[]) {
      const built = this.newUrbanChambers[key];
      if (built) built.group.visible = world === key;
    }

    if (world === 'anchor_hub') {
      if (!this.anchorHub) {
        this.anchorHub = buildAnchorHubEnvironment(this.scene, !this.isSoftwareGl);
        this.syncIsometricCutawayVisibility(this.phase !== 'title');
      }
      this.anchorHub.group.visible = true;
      this.chamberDoors?.setDoors([], false);
      this.crossingLight.visible = false;

      this.chapelKeyLight.color.setHex(0xd2e4f4);
      this.chapelKeyLight.intensity = 1.85;
      this.chapelKeyLight.position.set(6, 15, 10);
      this.chapelHemiLight.color.setHex(0x526b82);
      this.chapelHemiLight.groundColor.setHex(0x10141c);
      this.chapelHemiLight.intensity = 0.78;
      this.chapelRimLight.color.setHex(0x38e8f2);
      this.chapelRimLight.intensity = 1.05;
      this.chapelRimLight.position.set(0, 9, -16);

      this.renderer.toneMappingExposure = 1.1;
      this.scene.background = new THREE.Color(0x0a0e16);
      this.scene.environmentIntensity = 0.48;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x0c121d);
        this.scene.fog.density = 0.0145;
      }
      setModernProtagonistUrbanMode(true);
      return;
    }

    if (isNewUrbanChamberId(world)) {
      let built = this.newUrbanChambers[world];
      if (!built) {
        built = buildNewUrbanChamberEnvironment(this.scene, world, !this.isSoftwareGl);
        this.newUrbanChambers[world] = built;
        this.syncIsometricCutawayVisibility(this.phase !== 'title');
      }
      built.group.visible = true;
      this.crossingLight.visible = false;

      this.chapelKeyLight.color.setHex(0xdbe8f8);
      this.chapelKeyLight.intensity = 1.98;
      this.chapelKeyLight.position.set(6, 17, 10);
      this.chapelHemiLight.color.setHex(0x5b718c);
      this.chapelHemiLight.groundColor.setHex(0x121620);
      this.chapelHemiLight.intensity = 0.8;
      this.chapelRimLight.color.setHex(built.accentHex);
      this.chapelRimLight.intensity = 1.12;
      this.chapelRimLight.position.set(-4, 10, -18);

      this.renderer.toneMappingExposure = 1.08;
      this.scene.background = new THREE.Color(built.fogHex);
      this.scene.environmentIntensity = 0.44;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(built.fogHex);
        this.scene.fog.density = built.fogDensity;
      }
      setModernProtagonistUrbanMode(true);
      return;
    }

    if (world === 'urban_garage') {
      if (!this.urbanGarage) {
        this.urbanGarage = buildUrbanGarage(
          this.renderer,
          this.materials.contactShadowTex,
          !this.isSoftwareGl
        );
        this.scene.add(this.urbanGarage.group);
        this.syncIsometricCutawayVisibility(this.phase !== 'title');
      }
      this.urbanGarage.group.visible = true;
      this.crossingLight.visible = false;

      this.chapelKeyLight.color.setHex(URBAN_RENDER_PALETTE.keyLightHex);
      this.chapelKeyLight.intensity = URBAN_RENDER_PALETTE.keyLightIntensity;
      this.chapelKeyLight.position.set(5, 16, 11);
      this.chapelHemiLight.color.setHex(URBAN_RENDER_PALETTE.hemiSkyHex);
      this.chapelHemiLight.groundColor.setHex(URBAN_RENDER_PALETTE.hemiGroundHex);
      this.chapelHemiLight.intensity = URBAN_RENDER_PALETTE.hemiIntensity;
      this.chapelRimLight.color.setHex(URBAN_RENDER_PALETTE.rimLightHex);
      this.chapelRimLight.intensity = URBAN_RENDER_PALETTE.rimLightIntensity;
      this.chapelRimLight.position.set(-3, 9, -18);

      this.renderer.toneMappingExposure = URBAN_RENDER_PALETTE.exposure;
      this.scene.background = new THREE.Color(URBAN_RENDER_PALETTE.backgroundHex);
      this.scene.environmentIntensity = URBAN_RENDER_PALETTE.envIntensity;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(URBAN_RENDER_PALETTE.fogHex);
        this.scene.fog.density = URBAN_RENDER_PALETTE.fogDensity;
      }
      setModernProtagonistUrbanMode(true);
      return;
    }

    if (world === 'urban_subway') {
      if (!this.urbanSubway) {
        this.urbanSubway = buildUrbanSubway(
          this.renderer,
          this.materials.contactShadowTex,
          !this.isSoftwareGl
        );
        this.scene.add(this.urbanSubway.group);
        this.syncIsometricCutawayVisibility(this.phase !== 'title');
      }
      this.urbanSubway.group.visible = true;
      this.crossingLight.visible = false;

      // Line 04 Subway: Crisp fluorescent slate key + high-contrast cyan/crimson bounce
      this.chapelKeyLight.color.setHex(0xdce8f8);
      this.chapelKeyLight.intensity = 1.95;
      this.chapelKeyLight.position.set(4, 15, 9);
      this.chapelHemiLight.color.setHex(0x6b7f9c);
      this.chapelHemiLight.groundColor.setHex(0x141822);
      this.chapelHemiLight.intensity = 0.78;
      this.chapelRimLight.color.setHex(0x38e8f2);
      this.chapelRimLight.intensity = 1.05;
      this.chapelRimLight.position.set(8, 7, -14);

      this.renderer.toneMappingExposure = 1.08;
      this.scene.background = new THREE.Color(0x0c111b);
      this.scene.environmentIntensity = 0.44;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x101826);
        this.scene.fog.density = 0.0165;
      }
      setModernProtagonistUrbanMode(true);
      return;
    }

    if (world === 'urban_rooftop') {
      if (!this.urbanRooftop) {
        this.urbanRooftop = buildUrbanRooftop(
          this.renderer,
          this.materials.contactShadowTex,
          !this.isSoftwareGl
        );
        this.scene.add(this.urbanRooftop.group);
      }
      this.urbanRooftop.group.visible = true;
      this.crossingLight.visible = false;

      // Spire 404 Rooftop Boss Arena: Crisp silver moonlight + blazing Cyan Sky Rift rim over night skyline
      this.chapelKeyLight.color.setHex(0xd4e2ff);
      this.chapelKeyLight.intensity = 2.1;
      this.chapelKeyLight.position.set(8, 22, 14);
      this.chapelHemiLight.color.setHex(0x526b94);
      this.chapelHemiLight.groundColor.setHex(0x101624);
      this.chapelHemiLight.intensity = 0.82;
      this.chapelRimLight.color.setHex(0x4ef0ff);
      this.chapelRimLight.intensity = 1.35;
      this.chapelRimLight.position.set(0, 14, -22);

      this.renderer.toneMappingExposure = 1.12;
      this.scene.background = new THREE.Color(0x070c18);
      this.scene.environmentIntensity = 0.5;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x0a1324);
        this.scene.fog.density = 0.0082;
      }
      setModernProtagonistUrbanMode(true);
      return;
    }

    // Restore Broken Chapel environment & Dark Mythic lighting (100% untouched)
    this.chapel.group.visible = true;
    this.chamberDoors?.setDoors([], false);
    this.crossingLight.visible = true;
    this.chapelKeyLight.color.setHex(0xe2dbd0);
    this.chapelKeyLight.intensity = 1.82;
    this.chapelKeyLight.position.set(22, 34, 8);
    this.chapelHemiLight.color.setHex(0x4e5d7a);
    this.chapelHemiLight.groundColor.setHex(DARK_MYTHIC_INT.obsidian);
    this.chapelHemiLight.intensity = 0.62;
    this.chapelRimLight.color.setHex(DARK_MYTHIC_INT.spectralCyan);
    this.chapelRimLight.intensity = 0.72;
    this.chapelRimLight.position.set(-4, 18, -72);
    this.renderer.toneMappingExposure = 1.06;
    this.scene.background = new THREE.Color(0x0e1019);
    this.scene.environmentIntensity = 0.32;
    setModernProtagonistUrbanMode(false);
  }

  private resetRunState(): void {
    // If an active official Anomaly Run is still open (e.g. mid-run restart or mode switch),
    // finalize it cleanly as abandoned before resetting temporary run stats.
    if (this.activeOfficialRunId) {
      this.profileService.abandonActiveRun(this.stats.elapsedSeconds);
      this.activeOfficialRunId = null;
    }
    this.lastResidueGain = null;
    this.lastOfficialRunResults = null;
    this.activeChamberEvent = null;
    this.fractureTrialActive = false;
    this.sanctuaryMaxHpBonus = 0;
    this.chamberShieldActive = false;
    this.aegisWardReady = false;
    this.aegisWardCooldown = 0;
    this.killSurgeTimer = 0;
    this.kineticReboundReady = false;
    this.dashComboCounter = 0;
    this.zeroLatencyEmpoweredHits = 0;
    this.zeroHeatWindowTimer = 0;
    this.synergyToast = null;
    this.corruptionMods = computeCorruptionEffects([]);
    this.clearSpecialArenaVisuals();

    // Reset seeded Hades roguelite run & boon modifiers (strictly temporary run state)
    const runSeed = Math.floor((Date.now() ^ (Math.random() * 0xffff)) >>> 0) % 999999 + 1;
    this.anomalyRun = createInitialAnomalyRunState(runSeed);
    this.anomalyRun.active = this.encounterMode === 'anomaly_run';

    const targetWorld: ActiveWorldId =
      this.encounterMode === 'anomaly_run'
        ? this.anomalyRun.currentScene
        : this.encounterMode === 'anchor_hub'
        ? 'anchor_hub'
        : this.encounterMode === 'urban_garage'
        ? 'urban_garage'
        : this.encounterMode === 'urban_subway'
        ? 'urban_subway'
        : this.encounterMode === 'urban_rooftop'
        ? 'urban_rooftop'
        : isNewUrbanChamberId(this.encounterMode as ActiveWorldId)
        ? (this.encounterMode as ActiveWorldId)
        : 'chapel';
    this.applyActiveWorld(targetWorld);
    this.chamberDoors?.setDoors([], false);

    this.boonMods = computeBoonModifiers([]);
    this.dashMaxCharges = 2;
    this.dashCharges = 2;
    this.dashRechargeTimer = 0;
    this.dashStrikeWindowTimer = 0;
    this.currentSwingIsDashStrike = false;

    const arenaSpec =
      this.encounterMode !== 'main' &&
      this.encounterMode !== 'anchor_hub' &&
      this.encounterMode !== 'tutorial_lobby'
        ? getArenaModeSpec(this.encounterMode)
        : null;
    const spawn =
      this.encounterMode === 'anomaly_run'
        ? this.getUrbanSpawnForScene(this.anomalyRun.currentScene)
        : arenaSpec
        ? arenaSpec.playerSpawn
        : PLAYER_SPAWN;

    // Resolve immutable run-start weapon loadout (Weapon + Aspect + Artifact):
    // - Official Anomaly Run uses the persistent player profile's equipped loadout snapshot
    // - Direct arenas & Classic Broken Chapel use default base loadout unless explicit dev override is passed
    const selectedWeapon = this.profileService.getSelectedWeapon();
    const resolvedLoadout = resolveModeWeaponLoadout(
      this.encounterMode,
      selectedWeapon,
      this.devWeaponOverride,
      this.profileService.getSelectedAspectForWeapon(selectedWeapon),
      this.profileService.getSelectedArtifact()
    );
    this.activeRunLoadout = resolvedLoadout;

    this.adventure = createInitialAdventureState();
    this.resetPlayerAndSceneAt(spawn.x, spawn.y, spawn.z, 0, true, resolvedLoadout.weaponId);

    if (this.encounterMode === 'anomaly_run') {
      // Capture immutable run-start permanent modifier snapshot once for this official run
      this.permanentMods = resolvePermanentModifiers(
        this.profileService.getProfile().permanentUpgrades
      );
      const startArtifactEffects = resolveArtifactEffectsForChamber(
        this.activeRunLoadout.artifactId,
        1
      );
      const startingMaxHp = computeEffectiveMaxHp(
        COMBAT_CONSTANTS.playerMaxHp,
        this.permanentMods,
        startArtifactEffects.bonusMaxHp
      );
      this.combat.maxHp = startingMaxHp;
      this.combat.hp = startingMaxHp;
      this.ghostHp = startingMaxHp;

      this.activeOfficialRunId = this.profileService.beginRun(
        'anomaly_run',
        0,
        undefined,
        this.permanentMods
      );
      setSanctumBarrierSolid(false);
      this.loadAnomalyChamber(1, this.anomalyRun.currentScene, this.anomalyRun.currentCategory);
    } else if (arenaSpec) {
      // Direct arenas, Combat Test Arenas, and Mixed Trials strictly exclude permanent upgrades
      this.permanentMods = NEUTRAL_PERMANENT_MODIFIERS;
      setSanctumBarrierSolid(false);
      this.encounterState = 'wave1';
      this.waveIndex = 1;
      this.challengeTotalEnemies = arenaSpec.spawns.length;
      this.stats.waveReached = 1;
      this.spawnMixedChallengeEnemies(arenaSpec.id);
    } else {
      // Classic Broken Chapel strictly excludes permanent upgrades
      this.permanentMods = NEUTRAL_PERMANENT_MODIFIERS;
      setSanctumBarrierSolid(true);
      this.encounterState = 'explore';
      this.waveIndex = 0;
      this.challengeTotalEnemies = 1;
      this.spawnAdventureEncounter('enc_entrance', true);
    }
    this.clearHeldInputs();
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      e.rig.dispose();
    }
    this.enemies = [];
  }

  private acquireReaperBoltMesh(isCrossfire: boolean): THREE.Mesh {
    const existing = this.reaperBoltPool.pop();
    const mat = isCrossfire ? this.crossfireBoltMat : this.reaperBoltMat;
    if (existing) {
      existing.material = mat;
      existing.visible = true;
      this.scene.add(existing);
      return existing;
    }
    const mesh = new THREE.Mesh(this.reaperBoltGeo, mat);
    this.scene.add(mesh);
    return mesh;
  }

  private releaseProjectileVisual(p: ProjectileEntity): void {
    if (p.kind === 'spectral_dagger') {
      this.vfx.releaseSpectralFanBlade(p.mesh);
    } else if (p.kind === 'hades_cast') {
      this.vfx.releaseCastProjectile(p.mesh);
    } else if (p.kind === 'void_reaper_bolt' || p.kind === 'crossfire_bolt') {
      this.scene.remove(p.mesh);
      p.mesh.visible = false;
      if (this.reaperBoltPool.length < 48 && p.mesh instanceof THREE.Mesh) {
        this.reaperBoltPool.push(p.mesh);
      }
    } else {
      this.scene.remove(p.mesh);
    }
  }

  private clearProjectiles(): void {
    for (const p of this.projectiles) {
      this.releaseProjectileVisual(p);
    }
    this.projectiles = [];
  }

  private clearHazards(): void {
    for (const h of this.hazards) {
      this.scene.remove(h.group);
      h.ringMat.dispose();
      h.fillMat.dispose();
      h.runeMat.dispose();
    }
    this.hazards = [];
  }

  private showBanner(title: string, subtext: string, duration = 2.8): void {
    this.bannerText = title;
    this.bannerSubtext = subtext;
    this.bannerTimer = duration;
    this.bannerDuration = duration;
  }

  private spawnAdventureEncounter(encId: AdventureEncounterId, forcePatrol = false): void {
    const spec = ADVENTURE_ENCOUNTERS[encId];
    spec.spawns.forEach((member, idx) => {
      this.spawnEnemyEntity({
        id: `${encId}_${member.variant}_${idx}`,
        encounterId: encId,
        variant: member.variant,
        x: member.x,
        z: member.z,
        yaw: member.yaw,
        strafeDir: member.strafeDir,
        cooldown: member.initialCooldown,
        patrolPoints: member.patrolPoints,
        patrolling: forcePatrol || member.patrolling,
      });
    });
  }

  private spawnMixedChallengeEnemies(challengeId: ArenaModeId): void {
    const spec = getArenaModeSpec(challengeId);
    spec.spawns.forEach((member, idx) => {
      this.spawnEnemyEntity({
        id: `${challengeId}_${member.variant}_${idx}`,
        variant: member.variant,
        x: member.x,
        z: member.z,
        yaw: member.yaw,
        strafeDir: member.strafeDir,
        cooldown: member.initialCooldown,
        patrolPoints: [],
        patrolling: false,
      });
    });
  }

  private spawnEnemyEntity(s: {
    id: string;
    encounterId?: AdventureEncounterId;
    variant: EnemyVariant;
    x: number;
    z: number;
    yaw: number;
    strafeDir: number;
    cooldown: number;
    patrolPoints: Array<{ x: number; z: number }>;
    patrolling: boolean;
  }): void {
    const castShadow = !this.isSoftwareGl;
    const cfg = SENTINEL_VARIANTS[s.variant];
    // Query with high currentY (4.0) so enemies in Region 3 (y=1.2) and Region 4 (y=2.4) spawn flush on their floor!
    const y = groundHeightAt(s.x, s.z, 4.0) ?? 0;
    const rig = createSentinelRig(s.variant, this.materials.contactShadowTex, castShadow, () => {
      if (!this.destroyed) {
        this.renderer.render(this.scene, this.camera);
      }
    });
    rig.root.position.set(s.x, y, s.z);
    rig.root.rotation.y = s.yaw;
    this.scene.add(rig.root);

    const initialState: EnemyAIState = s.patrolling ? 'patrol' : 'alert';
    const entity: EnemyEntity = {
      id: s.id,
      encounterId: s.encounterId,
      archetype: getEnemyArchetypeForVariant(s.variant),
      variant: s.variant,
      name: cfg.displayName,
      x: s.x,
      y,
      z: s.z,
      vx: 0,
      vz: 0,
      yaw: s.yaw,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      radius: cfg.radius,
      aiState: initialState,
      stateTimer: 0,
      stateDuration: s.patrolling ? 999 : ENEMY_COMBAT_TUNING.alertDuration[s.variant],
      attackCooldown: s.cooldown,
      activeAttack: null,
      attackStepIndex: 0,
      lastAttack: null,
      consecutiveSameAttack: 0,
      behindPressure: 0,
      repositionCooldown: 0,
      repositionDirX: 0,
      repositionDirZ: 0,
      retreatPressure: 0,
      specialCooldown: isBossVariant(s.variant) ? 2.8 : 0,
      orbitTimer: 0,
      retreatTimer: 0,
      pulseCooldown: 0,
      sigilCooldown: isCasterVariant(s.variant) ? 2.2 : 0,
      attackLandedThisSequence: false,
      poise: cfg.maxPoise,
      staggerImmuneTimer: 0,
      patrolPoints: s.patrolPoints,
      patrolIndex: 1,
      patrolWaitTimer: 0,
      steerX: 0,
      steerZ: 0,
      antiStuck: createAntiStuckTracker(s.x, s.z),
      strafeDir: s.strafeDir,
      hitFlash: 0,
      attackDealtDamage: false,
      chargeDirX: -Math.sin(s.yaw),
      chargeDirZ: -Math.cos(s.yaw),
      lastHitKey: '',
      lastHitTime: -1,
      entropyRemaining: 0,
      entropyDps: 0,
      entropyTickAccum: 0,
      architectZoneCooldown: s.variant === 'architect' ? 3.5 : 0,
      lastBossPhase: 1,
      knockbackTimer: 0,
      wallSlamCooldown: 0,
      rig,
    };
    this.enemies.push(entity);

    if (!s.patrolling) {
      const ringColor =
        s.variant === 'fractured_boss' || s.variant === 'fractured' || s.variant === 'hollow'
          ? DARK_MYTHIC_INT.spectralCyan
          : s.variant === 'warden' || s.variant === 'exemplar' || s.variant === 'devourer'
          ? DARK_MYTHIC_INT.dangerCoral
          : s.variant === 'void_acolyte' || s.variant === 'conduit' || s.variant === 'architect'
          ? DARK_MYTHIC_INT.voidViolet
          : s.variant === 'bulwark' || s.variant === 'whisper'
          ? 0x38e8f2
          : DARK_MYTHIC_INT.emberGold;
      this.vfx.spawnBurst(s.x, y + 1.3, s.z, isBossVariant(s.variant) ? 20 : 14, ringColor, 5.4, 1.0, -6);
      this.vfx.spawnShockwaveRing(
        s.x,
        y,
        s.z,
        isBossVariant(s.variant) ? 4.2 : 2.8,
        ringColor,
        0.45,
        isCasterVariant(s.variant)
      );
    }
  }

  private clearHeldInputs(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.jumpReleasedEdge = false;
    this.lmbJustPressed = false;
    this.lmbHeld = false;
    this.rmbJustPressed = false;
    this.rmbHeld = false;
    this.specialRequireRelease = false;
    this.isDraggingCamera = false;
    if (cancelSpecialCharge(this.combat)) {
      this.vfx.updateRuptureTelegraph(false, 0, 0, 0, 0, 0, 1, 1);
      this.playerRig.setWeaponCharge(false, 0);
    }
  }

  // === DOM & INPUT EVENT LISTENERS ===
  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    this.audio.unlock();

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      this.enterAnchorHub(false);
      return;
    }

    if (
      this.phase === 'boon_select' ||
      this.phase === 'catalyst_select' ||
      this.phase === 'chamber_event'
    ) {
      return;
    }

    // In Anchor Hub, suppress key actions while a hub station modal is open (Escape closes modal via React)
    if (this.encounterMode === 'anchor_hub' && isHubInputSuppressed(this.hubState)) {
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pauseGame();
        return;
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
        return;
      }
    }

    if (code === 'KeyM') {
      this.toggleMute();
      this.emitHudSnapshot();
      return;
    }

    if (code === 'KeyH' || e.key === '?') {
      this.callbacks.onToggleControls();
      return;
    }

    if (
      code === 'KeyR' &&
      (this.phase === 'playing' || this.phase === 'paused') &&
      this.encounterMode !== 'anchor_hub'
    ) {
      this.restartRun();
      return;
    }

    if (this.phase !== 'playing') return;

    // Tutorial Lobby live hotkeys: 1-7 switch across all 7 weapons, G refills cooldowns & Ultimate gauge!
    if (this.encounterMode === 'tutorial_lobby') {
      const hotkeyWeapon = TUTORIAL_WEAPON_HOTKEYS[code];
      if (hotkeyWeapon) {
        e.preventDefault();
        this.equipTutorialWeapon(hotkeyWeapon);
        return;
      }
      if (code === 'KeyG') {
        e.preventDefault();
        this.refillTutorialSkills();
        return;
      }
    }

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'Space' && this.keys.has(code)) {
      this.jumpReleasedEdge = true;
    }
    this.keys.delete(code);
  };

  private updateCursorWorldTarget(): void {
    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    const softTarget =
      this.encounterMode === 'anchor_hub'
        ? null
        : this.findNearestEnemyInFront(14.5, 0.45);

    if (softTarget) {
      const dx = softTarget.x - this.px;
      const dz = softTarget.z - this.pz;
      const dist = Math.hypot(dx, dz);
      const dirX = dist > 0.01 ? dx / dist : camFwdX;
      const dirZ = dist > 0.01 ? dz / dist : camFwdZ;
      this.cursorAim = {
        dirX,
        dirZ,
        yaw: Math.atan2(-dirX, -dirZ),
        aimX: softTarget.x,
        aimZ: softTarget.z,
        snappedEnemyId: softTarget.id,
      };
    } else {
      this.cursorAim = {
        dirX: camFwdX,
        dirZ: camFwdZ,
        yaw: this.camYaw,
        aimX: this.px + camFwdX * 8.5,
        aimZ: this.pz + camFwdZ * 8.5,
        snappedEnemyId: null,
      };
    }
  }

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (this.encounterMode === 'anchor_hub' && isHubInputSuppressed(this.hubState)) return;
    if (document.querySelector('[role="dialog"]')) return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();

    if (!this.pointerLocked) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Ignore if pointer lock is unavailable
      }
      this.isDraggingCamera = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }

    if (e.button === 0) {
      this.lmbJustPressed = true;
      this.lmbHeld = true;
    } else if (e.button === 2) {
      this.rmbJustPressed = true;
      this.rmbHeld = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.lmbHeld = false;
      this.isDraggingCamera = false;
    } else if (e.button === 2) {
      this.rmbHeld = false;
      this.specialRequireRelease = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (this.encounterMode === 'anchor_hub' && isHubInputSuppressed(this.hubState)) return;

    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.isDraggingCamera && (e.buttons & 1 || e.buttons & 4)) {
      dx = e.clientX - this.lastDragX;
      dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    } else {
      return;
    }

    this.camYaw -= dx * 0.0024 * this.mouseSensitivity;
    this.camPitch = Math.max(
      THIRD_PERSON_CAMERA_CONFIG.minPitch,
      Math.min(
        THIRD_PERSON_CAMERA_CONFIG.maxPitch,
        this.camPitch + dy * 0.002 * this.mouseSensitivity
      )
    );
  };

  private onContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) {
      e.preventDefault();
    }
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (
      locked &&
      (this.phase !== 'playing' ||
        (this.encounterMode === 'anchor_hub' && isHubInputSuppressed(this.hubState)) ||
        Boolean(document.querySelector('[role="dialog"]')))
    ) {
      this.releasePointerLock();
      this.emitHudSnapshot();
      return;
    }
    this.pointerLocked = locked;
    this.emitHudSnapshot();
  };

  private onWindowBlur = () => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onPageHide = () => {
    if (this.activeOfficialRunId) {
      this.profileService.abandonActiveRun(this.stats.elapsedSeconds);
      this.activeOfficialRunId = null;
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('pagehide', this.onPageHide);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  }

  // === FIXED-TIMESTEP SIMULATION ===
  private stepAnchorHubSimulation(dt: number): void {
    // Advance hub interaction timers & Departure Rift Gate transition
    const hubStep = stepHubInteractionState(this.hubState, dt);
    this.hubTransitionProgress = hubStep.transitionProgress;
    if (hubStep.departureCompleted) {
      this.startAnomalyRun(false);
      return;
    }

    if (isHubInputSuppressed(this.hubState)) {
      this.vx *= Math.exp(-18 * dt);
      this.vz *= Math.exp(-18 * dt);
      this.syncAnchorHubVisuals();
      this.justPressed.clear();
      this.jumpReleasedEdge = false;
      this.lmbJustPressed = false;
      this.rmbJustPressed = false;
      return;
    }

    // 3D third-person camera-relative movement
    this.updateCursorWorldTarget();

    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const moveVec = computeScreenSpaceMoveVector(moveRight, moveForward, this.camYaw);
    const inputLen = moveVec.length;
    const wishX = moveVec.x;
    const wishZ = moveVec.z;
    this.lastWishX = wishX;
    this.lastWishZ = wishZ;

    // Station proximity interaction (E or F) — zero attacks, zero damage, zero run-stat mutations
    const activePrompt = resolveActiveHubStation(
      { x: this.px, y: this.py, z: this.pz },
      this.playerYaw,
      this.hubState
    );
    if (activePrompt && (this.justPressed.has('KeyE') || this.justPressed.has('KeyF'))) {
      const res = triggerHubStationInteraction(this.hubState, activePrompt.stationId);
      if (res.ok) {
        if (res.kind === 'departure') {
          this.audio.playDepartureRiftSurge();
          this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 5.2, 0xf43f5e, 0.72, true);
          this.showBanner('ENTERING RUN', 'Breaching sector...', 1.1);
        } else {
          this.audio.playHubStationChime();
          this.releasePointerLock();
          this.callbacks.onOpenHubStation?.(activePrompt.stationId);
        }
        this.emitHudSnapshot();
      }
    }

    // Hades Dash inside Safehouse (Space / Shift / C) for snappy hub traversal
    if (this.combat.dashTimer > 0) {
      this.combat.dashTimer = Math.max(0, this.combat.dashTimer - dt);
    }
    if (this.combat.dashCooldown > 0) {
      this.combat.dashCooldown = Math.max(0, this.combat.dashCooldown - dt);
    }
    const hubDashPressed =
      this.justPressed.has('Space') ||
      this.justPressed.has('ShiftLeft') ||
      this.justPressed.has('KeyC');
    if (hubDashPressed && this.combat.dashTimer <= 0 && this.combat.dashCooldown <= 0) {
      this.combat.dashTimer = HADES_MOVEMENT_TUNING.dashDuration;
      this.combat.dashCooldown = 0.36;
      if (inputLen > 0.01) {
        this.combat.dashDirX = wishX;
        this.combat.dashDirZ = wishZ;
      } else {
        this.combat.dashDirX = this.cursorAim.dirX;
        this.combat.dashDirZ = this.cursorAim.dirZ;
      }
      this.playerYaw = Math.atan2(-this.combat.dashDirX, -this.combat.dashDirZ);
      this.audio.playDash(false);
      this.vfx.spawnDashBurst(this.px, this.py, this.pz, this.combat.dashDirX, this.combat.dashDirZ);
    }

    if (this.combat.dashTimer > 0) {
      this.vx = this.combat.dashDirX * HADES_MOVEMENT_TUNING.dashSpeed;
      this.vz = this.combat.dashDirZ * HADES_MOVEMENT_TUNING.dashSpeed;
      this.vfx.emitActiveDashTrail(dt, this.px, this.py, this.pz, this.combat.dashDirX, this.combat.dashDirZ);
    } else {
      const targetSpeed = HADES_MOVEMENT_TUNING.hubRunSpeed;
      const blend = 1 - Math.exp(-48 * dt);
      this.vx += (wishX * targetSpeed - this.vx) * blend;
      this.vz += (wishZ * targetSpeed - this.vz) * blend;
      if (inputLen > 0.01) {
        const targetYaw = Math.atan2(-wishX, -wishZ);
        this.playerYaw += shortestAngleDiff(this.playerYaw, targetYaw) * (1 - Math.exp(-18 * dt));
      }
    }

    const moved = resolveHorizontalMovement(
      this.px,
      this.py,
      this.pz,
      this.vx * dt,
      this.vz * dt,
      PLAYER_RADIUS,
      true
    );
    this.px = moved.x;
    this.pz = moved.z;

    this.vy += GRAVITY * dt;
    const nextY = this.py + this.vy * dt;
    const floorY = groundHeightAt(this.px, this.pz, this.py + 0.15);
    if (floorY !== null && nextY <= floorY && this.vy <= 0) {
      this.py = floorY;
      this.vy = 0;
      this.grounded = true;
    } else if (this.grounded && floorY !== null && Math.abs(floorY - this.py) <= 0.45) {
      this.py = floorY;
      this.vy = 0;
    } else {
      this.py = nextY;
      this.grounded = false;
      if (this.py < -6) {
        this.px = ANCHOR_HUB_SPAWN.playerSpawn.x;
        this.py = ANCHOR_HUB_SPAWN.playerSpawn.y;
        this.pz = ANCHOR_HUB_SPAWN.playerSpawn.z;
        this.vy = 0;
        this.grounded = true;
      }
    }

    this.syncAnchorHubVisuals();
    this.justPressed.clear();
    this.jumpReleasedEdge = false;
    this.lmbJustPressed = false;
    this.rmbJustPressed = false;
  }

  private stepSimulation(dt: number): void {
    if (this.phase !== 'playing') return;

    if (this.encounterMode === 'anchor_hub') {
      this.stepAnchorHubSimulation(dt);
      return;
    }

    this.stats.elapsedSeconds += dt;
    if (this.nearMissCooldown > 0) {
      this.nearMissCooldown = Math.max(0, this.nearMissCooldown - dt);
    }

    // Handle defeat dramatic beat before showing Defeat modal
    if (this.defeatBeatTimer > 0) {
      this.defeatBeatTimer -= dt;
      if (this.defeatBeatTimer <= 0) {
        this.setPhase('defeat');
      }
      return;
    }

    // 3D third-person camera-relative movement + magnetic aim assist
    this.updateCursorWorldTarget();

    // Screen-space WASD movement aligned to isometric camera
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const moveVec = computeScreenSpaceMoveVector(moveRight, moveForward, this.camYaw);
    const inputLen = moveVec.length;
    const wishX = moveVec.x;
    const wishZ = moveVec.z;
    this.lastWishX = wishX;
    this.lastWishZ = wishZ;

    // Character swapping (Q / 1 / 2) is intentionally disabled in M7 (single protagonist, Spectral Daggers).

    // Step two-stage Shadow Blink departure -> arrival transition
    if (this.pendingBlink) {
      this.pendingBlink.timer -= dt;
      if (this.pendingBlink.timer <= 0) {
        const blink = this.pendingBlink;
        this.pendingBlink = null;
        this.completeShadowBlinkArrival(blink.targetId, blink.fromPos);
      }
    }

    // Step 3-hit Shadow Blink arrival execution combo
    if (this.activeBlinkCombo) {
      const comboState = this.activeBlinkCombo;
      const stepRes = stepShadowBlinkCombo(comboState, dt);
      for (const stage of stepRes.triggeredStages) {
        this.executeShadowBlinkComboStage(stage, comboState);
      }
      if (stepRes.finished && this.activeBlinkCombo === comboState) {
        this.activeBlinkCombo = null;
      }
    }

    // Step per-weapon E-skill cooldown and active multi-beat E-skills
    if (this.weaponSkillCooldown > 0) {
      this.weaponSkillCooldown = Math.max(0, this.weaponSkillCooldown - dt);
    }
    this.stepActiveWeaponESkills(dt);

    // Step Tutorial Lobby dummy respawns, gentle HP sustain, and fast F-Ultimate auto-refill
    if (this.encounterMode === 'tutorial_lobby' && this.tutorialState) {
      const respawnIds = stepTutorialDummyRespawns(this.tutorialState, dt);
      for (const id of respawnIds) {
        this.spawnTutorialDummy(id);
      }
      if (this.combat.hp < this.combat.maxHp) {
        this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + 18 * dt);
      }
      if (!this.hadesSkills.callActive && this.hadesSkills.callGauge < 100) {
        this.tutorialState.ultimateAutoRefillTimer += dt;
        if (this.tutorialState.ultimateAutoRefillTimer >= TUTORIAL_ULT_REFILL_DELAY_SEC) {
          this.hadesSkills.callGauge = Math.min(100, this.hadesSkills.callGauge + 85 * dt);
        }
      } else {
        this.tutorialState.ultimateAutoRefillTimer = 0;
      }
    }

    // Smoothly align camera behind the player during Shadow Blink arrival so the backstab combo is framed clearly
    if (this.blinkCamAlignTimer > 0) {
      this.blinkCamAlignTimer = Math.max(0, this.blinkCamAlignTimer - dt);
      this.camYaw += shortestAngleDiff(this.camYaw, this.blinkCamTargetYaw) * (1 - Math.exp(-12 * dt));
    }

    // Step multi-dash charge recharge & Hades Dash-Strike window
    const effectiveDashCd = computeEffectiveDashCooldown(
      HADES_MOVEMENT_TUNING.dashCooldown,
      this.permanentMods,
      this.boonMods.dashCooldownMult
    );
    if (this.dashCharges < this.dashMaxCharges) {
      this.dashRechargeTimer -= dt;
      if (this.dashRechargeTimer <= 0) {
        this.dashCharges = Math.min(this.dashMaxCharges, this.dashCharges + 1);
        this.dashRechargeTimer = this.dashCharges < this.dashMaxCharges ? effectiveDashCd : 0;
      }
      this.combat.dashCooldown = Math.max(0, this.dashRechargeTimer);
    } else {
      this.combat.dashCooldown = 0;
    }
    if (this.dashStrikeWindowTimer > 0) {
      this.dashStrikeWindowTimer = Math.max(0, this.dashStrikeWindowTimer - dt);
    }

    // Step Void Reapers Anomaly Heat, Rift Scythe Fracture Marks & Event Horizon field, & Boon trigger cooldowns
    const activeWeaponDef = getWeaponDefinition(this.combat.weapon);
    if (activeWeaponDef.mechanics.ranged && this.combat.gunFireCooldown > 0) {
      this.combat.gunFireCooldown = Math.max(0, this.combat.gunFireCooldown - dt);
    }
    if (activeWeaponDef.mechanics.usesAnomalyHeat) {
      const heatStep = stepWeaponHeat(
        this.weaponHeat,
        dt,
        VOID_REAPERS_HEAT_CONFIG,
        this.boonMods.heatCoolingMult
      );
      if (heatStep.recoveredFromOverheat) {
        this.audio.playBlinkRefresh();
      }
      this.playerRig.setWeaponHeatVisual(
        this.weaponHeat.heat / VOID_REAPERS_HEAT_CONFIG.maxHeat,
        this.weaponHeat.overheated
      );
    } else {
      this.playerRig.setWeaponHeatVisual(0, false);
    }

    if (this.fractureMarks.size > 0) {
      stepFractureMarks(this.fractureMarks, dt);
    }
    this.stepEventHorizonRuntime(dt);

    for (const [k, rem] of this.boonTriggerCooldowns.entries()) {
      const next = rem - dt;
      if (next <= 0) this.boonTriggerCooldowns.delete(k);
      else this.boonTriggerCooldowns.set(k, next);
    }
    if (this.killSurgeTimer > 0) {
      this.killSurgeTimer = Math.max(0, this.killSurgeTimer - dt);
    }
    if (this.zeroHeatWindowTimer > 0) {
      this.zeroHeatWindowTimer = Math.max(0, this.zeroHeatWindowTimer - dt);
    }
    if (this.boonMods.legendaryBarrierCooldownSec > 0 && !this.aegisWardReady) {
      this.aegisWardCooldown = Math.max(0, this.aegisWardCooldown - dt);
      if (this.aegisWardCooldown <= 0) {
        this.aegisWardReady = true;
      }
    }
    if (this.synergyToast) {
      this.synergyToast.timer -= dt;
      if (this.synergyToast.timer <= 0) {
        this.synergyToast = null;
      }
    }

    if (this.staffComboResetTimer > 0) {
      this.staffComboResetTimer = Math.max(0, this.staffComboResetTimer - dt);
      if (this.staffComboResetTimer <= 0) {
        this.staffCastStep = 1;
      }
    }

    // Step combat state machine (Colossus Form accelerates Gravebreaker swings +45%!)
    const combatDt =
      this.combat.weapon === 'gravebreaker' && this.activeColossusForm
        ? dt * COLOSSUS_FORM_CONFIG.swingSpeedMultiplier
        : dt;
    const combatTick = stepPlayerCombat(this.combat, combatDt);
    if (combatTick.startedCombo) {
      this.onPrimarySwingStarted(combatTick.startedCombo);
    }
    if (combatTick.enteredActive) {
      // Weapon slash arc synchronized precisely with the active contact frame
      if (activeWeaponDef.visualAudio.slashVfxId === 'phase_blade_arc') {
        this.vfx.spawnPhaseBladeSlash(
          this.px,
          this.py,
          this.pz,
          this.playerYaw,
          combatTick.enteredActive.step,
          !!combatTick.enteredActive.isDashStrike
        );
      } else if (activeWeaponDef.visualAudio.slashVfxId === 'resonance_staff_arc') {
        this.vfx.spawnResonanceStaffSlash(
          this.px,
          this.py,
          this.pz,
          this.playerYaw,
          combatTick.enteredActive.step,
          !!combatTick.enteredActive.isDashStrike
        );
      } else if (activeWeaponDef.visualAudio.slashVfxId === 'greatsword_cleave') {
        this.vfx.spawnGravebreakerSlash(
          this.px,
          this.py,
          this.pz,
          this.playerYaw,
          combatTick.enteredActive.step,
          !!combatTick.enteredActive.isDashStrike
        );
        if (this.activeColossusForm) {
          this.fireColossusSwingShockwave(combatTick.enteredActive.step);
        }
      } else if (activeWeaponDef.visualAudio.slashVfxId === 'rift_scythe_arc') {
        this.vfx.spawnRiftScytheArc(
          this.px,
          this.py,
          this.pz,
          this.playerYaw,
          combatTick.enteredActive.step,
          !!combatTick.enteredActive.isDashStrike
        );
      } else {
        this.vfx.spawnComboSlash(
          this.px,
          this.py,
          this.pz,
          this.playerYaw,
          combatTick.enteredActive.step,
          !!combatTick.enteredActive.isDashStrike
        );
      }
    }

    // Sync Rift Scythe chain extension smoothly across attack phases
    if (this.combat.weapon === 'rift_scythe') {
      const specNow = getActiveMeleeSpec(this.combat);
      if (specNow && this.combat.attackPhase === 'active') {
        const ext = specNow.step === 2 ? 1.0 : specNow.isDashStrike ? 0.92 : specNow.step === 3 ? 0.85 : 0.72;
        const sweep = specNow.step === 2 ? 0 : (specNow.step === 1 ? 0.55 : -0.65);
        this.playerRig.setScytheExtension(ext, sweep);
      } else if (specNow && this.combat.attackPhase === 'windup') {
        this.playerRig.setScytheExtension(0.28, -0.35);
      } else {
        this.playerRig.setScytheExtension(0, 0);
      }
    }

    // Basic Attack (LMB or J) — Ranged weapons (Void Reapers, Void Bow, Resonance Staff Spellcasting!) OR Melee Combos
    if (activeWeaponDef.mechanics.ranged) {
      const fireHeld = this.lmbHeld || this.keys.has('KeyJ');
      if (
        (fireHeld || this.lmbJustPressed || this.justPressed.has('KeyJ')) &&
        this.combat.gunFireCooldown <= 0 &&
        this.combat.dashTimer <= 0 &&
        !this.combat.specialCharging &&
        this.combat.specialRecoveryTimer <= 0
      ) {
        if (this.combat.weapon === 'resonance_staff') {
          this.fireResonanceStaffSpell(activeWeaponDef.mechanics.ranged);
        } else if (!activeWeaponDef.mechanics.usesAnomalyHeat || canFireVoidReaperPrimary(this.weaponHeat)) {
          this.fireVoidReaperPrimaryShot(activeWeaponDef.mechanics.ranged);
        } else if (this.lmbJustPressed || this.justPressed.has('KeyJ')) {
          this.audio.playOverheatVent();
        }
      }
    } else {
      const attackPressed = this.lmbJustPressed || this.justPressed.has('KeyJ');
      const attackHeld = this.lmbHeld || this.keys.has('KeyJ');
      // Hades Signature Dash-Strike: pressing LMB during the second half of a Dash cancels straight into Dash-Strike!
      const canDashStrikeCancel =
        this.combat.dashTimer > 0 &&
        this.combat.dashTimer <=
          HADES_MOVEMENT_TUNING.dashDuration - HADES_MOVEMENT_TUNING.dashStrikeCancelAfterSec;
      if (attackPressed && canDashStrikeCancel) {
        this.combat.dashTimer = 0;
        this.dashStrikeWindowTimer = 0.42;
        const started = requestPrimaryAttack(this.combat, true);
        if (started) {
          this.onPrimarySwingStarted(started);
        }
      } else if (
        attackPressed ||
        (attackHeld &&
          this.combat.dashTimer <= 0 &&
          (this.combat.attackPhase === 'none' || this.combat.attackPhase === 'recovery'))
      ) {
        const started = requestPrimaryAttack(this.combat, this.dashStrikeWindowTimer > 0);
        if (started) {
          this.onPrimarySwingStarted(started);
        }
      }
    }

    // Special Attack (RMB or K):
    // - Spectral Daggers: instant Spectral Fan
    // - Gravebreaker: hold-and-release Rupture
    // - Void Reapers: piercing Nullshot rail beam
    // - Rift Scythe: Event Horizon gravity pull field
    const specialHeld = this.rmbHeld || this.keys.has('KeyK');
    if (!specialHeld) {
      this.specialRequireRelease = false;
    }

    if (activeWeaponDef.special.kind === 'instant_fan') {
      if (this.rmbJustPressed || this.justPressed.has('KeyK')) {
        if (this.combat.markCooldown <= 0) {
          this.throwSpectralDagger();
          if (this.tutorialState) recordTutorialEvent(this.tutorialState, { type: 'special_rmb' });
        }
      }
    } else if (activeWeaponDef.special.kind === 'charge_shockwave') {
      if (
        (this.rmbJustPressed || this.justPressed.has('KeyK') || (specialHeld && !this.specialRequireRelease)) &&
        !this.combat.specialCharging
      ) {
        if (beginSpecialCharge(this.combat)) {
          this.onRuptureChargeStarted();
        }
      }
      if (this.combat.specialCharging) {
        const chargeTick = stepSpecialCharge(this.combat, dt);
        const evalNow = evaluateRuptureCharge(activeWeaponDef.special, this.combat.specialChargeTime);
        const desiredYaw = Math.atan2(-this.cursorAim.dirX, -this.cursorAim.dirZ);
        this.playerYaw += shortestAngleDiff(this.playerYaw, desiredYaw) * (1 - Math.exp(-16 * dt));
        this.vfx.updateRuptureTelegraph(
          true,
          this.px,
          this.py,
          this.pz,
          this.playerYaw,
          evalNow.chargeRatio,
          evalNow.range,
          evalNow.halfWidth
        );
        this.playerRig.setWeaponCharge(true, evalNow.chargeRatio);

        if (!specialHeld || chargeTick.autoReleased) {
          if (chargeTick.autoReleased) {
            this.specialRequireRelease = true;
          }
          this.releaseGravebreakerRupture();
          if (this.tutorialState) recordTutorialEvent(this.tutorialState, { type: 'special_rmb' });
        }
      } else {
        this.vfx.updateRuptureTelegraph(false, 0, 0, 0, 0, 0, 1, 1);
        this.playerRig.setWeaponCharge(false, 0);
      }
    } else if (activeWeaponDef.special.kind === 'piercing_nullshot') {
      if (
        (this.rmbJustPressed || this.justPressed.has('KeyK')) &&
        !this.combat.specialCharging &&
        this.combat.specialCooldown <= 0 &&
        !this.weaponHeat.overheated &&
        this.combat.dashTimer <= 0
      ) {
        this.combat.specialCharging = true;
        this.combat.specialChargeTime = 0;
        this.audio.playNullshotCharge();
        this.playerRig.playClip('VrNullshotCharge', 0.05, 1.0, true, true);
      }
      if (this.combat.specialCharging) {
        this.combat.specialChargeTime += dt;
        const desiredYaw = Math.atan2(-this.cursorAim.dirX, -this.cursorAim.dirZ);
        this.playerYaw += shortestAngleDiff(this.playerYaw, desiredYaw) * (1 - Math.exp(-18 * dt));
        if (this.combat.specialChargeTime >= activeWeaponDef.special.chargeSec) {
          this.fireVoidReaperNullshot(activeWeaponDef.special);
          if (this.tutorialState) recordTutorialEvent(this.tutorialState, { type: 'special_rmb' });
        }
      }
    } else if (activeWeaponDef.special.kind === 'event_horizon_field') {
      if (
        (this.rmbJustPressed || this.justPressed.has('KeyK')) &&
        this.combat.specialCooldown <= 0 &&
        this.combat.dashTimer <= 0
      ) {
        this.castRiftScytheEventHorizon(activeWeaponDef.special);
        if (this.tutorialState) recordTutorialEvent(this.tutorialState, { type: 'special_rmb' });
      }
    }

    // Interact / Weapon Signature Skill (E): enter nearby Exit Door/Seal first; otherwise unleash the active weapon's unique E skill!
    if (this.justPressed.has('KeyE')) {
      const enteredDoor = this.tryInteractChamberDoor();
      if (!enteredDoor) {
        const interacted = this.encounterMode === 'main' && this.tryInteractNearby();
        if (!interacted) {
          this.tryExecuteWeaponESkill();
        }
      }
    }

    // Hades Call Ultimate (F or Q): 1-3 bars = Storm Surge Overdrive, 4 bars (100%) = Greater Call "RIFT CATACLYSM"!
    if (this.justPressed.has('KeyF') || this.justPressed.has('KeyQ')) {
      this.tryActivateCall();
    }

    // Hades Signature Multi-Dash (Space, ShiftLeft, KeyC, ControlLeft) with crisp input buffer!
    const dashPressed =
      this.justPressed.has('Space') ||
      this.justPressed.has('ShiftLeft') ||
      this.justPressed.has('KeyC') ||
      this.justPressed.has('ControlLeft');
    if (dashPressed) {
      this.dashBufferTimer = HADES_MOVEMENT_TUNING.dashBufferWindow;
    } else if (this.dashBufferTimer > 0) {
      this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    }

    if (this.dashBufferTimer > 0 && this.dashCharges > 0 && this.combat.dashTimer <= 0) {
      this.dashBufferTimer = 0;
      if (this.tutorialState) recordTutorialEvent(this.tutorialState, { type: 'dash' });
      const startX = this.px;
      const startY = this.py;
      const startZ = this.pz;
      this.dashCharges -= 1;
      if (this.dashRechargeTimer <= 0) {
        this.dashRechargeTimer = effectiveDashCd;
      }
      this.combat.dashTimer = HADES_MOVEMENT_TUNING.dashDuration;
      this.combat.dashCooldown = this.dashCharges === 0 ? this.dashRechargeTimer : 0;
      this.combat.invulnTimer = Math.max(this.combat.invulnTimer, HADES_MOVEMENT_TUNING.dashIFrames);
      this.dashStrikeWindowTimer = 0.42;
      if (this.combat.specialCharging) {
        this.specialRequireRelease = true;
      }
      cancelAttackForDash(this.combat);
      this.vfx.updateRuptureTelegraph(false, 0, 0, 0, 0, 0, 1, 1);
      this.playerRig.setWeaponCharge(false, 0);
      if (inputLen > 0.01) {
        this.combat.dashDirX = wishX;
        this.combat.dashDirZ = wishZ;
      } else {
        this.combat.dashDirX = this.cursorAim.dirX;
        this.combat.dashDirZ = this.cursorAim.dirZ;
      }
      this.playerYaw = Math.atan2(-this.combat.dashDirX, -this.combat.dashDirZ);
      this.specialAnimClip = null;
      this.specialAnimTimer = 0;
      this.activeBlinkCombo = null;
      this.pendingBlink = null;
      this.playerRig.clearChoreography();
      this.audio.playDash(false);
      this.vfx.spawnDashBurst(startX, startY, startZ, this.combat.dashDirX, this.combat.dashDirZ);
      this.emitCombatHook({
        type: 'dash',
        dirX: this.combat.dashDirX,
        dirZ: this.combat.dashDirZ,
      });

      // Ranged Dash-Shot Burst: Void Reapers Crossfire, Void Bow snap-arrows, OR Resonance Staff Blink Cast!
      if (this.combat.weapon === 'resonance_staff') {
        this.fireResonanceStaffDashCast();
      } else if (
        (this.combat.weapon === 'void_reapers' && !this.weaponHeat.overheated) ||
        this.combat.weapon === 'void_bow'
      ) {
        this.fireVoidReaperCrossfireBurst();
      }

      // Legendary Zero-Latency Drive: every 2nd dash empowers next 3 strikes (+45% dmg)
      if (this.boonMods.legendaryThirdDashRefund) {
        this.dashComboCounter += 1;
        if (this.dashComboCounter >= 2) {
          this.dashComboCounter = 0;
          this.zeroLatencyEmpoweredHits = 3;
          this.vfx.spawnShockwaveRing(startX, startY, startZ, 3.0, 0xf59e0b, 0.36);
        }
      }

      // Rift Slipstream Boon: Cyan damage burst around departure!
      if (this.boonMods.dashBurstDamage > 0) {
        this.vfx.spawnShockwaveRing(startX, startY, startZ, 3.4, DARK_MYTHIC_INT.spectralCyan, 0.34);
        for (const enemy of this.enemies) {
          if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
          if (Math.hypot(enemy.x - startX, enemy.z - startZ) <= 3.4 + enemy.radius) {
            this.damageEnemy(
              enemy,
              this.boonMods.dashBurstDamage,
              2.6,
              0.025,
              0.14,
              DARK_MYTHIC_INT.spectralCyanBright,
              { kind: 'generic', hitKey: `dashburst_${Math.round(this.elapsed * 20)}` }
            );
          }
        }
      }
    }

    // Allow smooth movement cancel during late recovery once the attack's moveCancelAt threshold passes
    const activeSpec = getActiveMeleeSpec(this.combat);
    if (
      this.combat.attackPhase === 'recovery' &&
      activeSpec &&
      this.combat.attackTimer >= activeSpec.moveCancelAt &&
      inputLen > 0.15
    ) {
      this.combat.attackPhase = 'none';
      this.combat.attackTimer = 0;
      if (this.combat.attackStep === 3) {
        this.combat.attackStep = 0;
        this.combat.comboResetTimer = 0;
      }
    }

    // Horizontal velocity resolution (agile Hades run pace, crisp acceleration & snappy dash)
    const sprinting = inputLen > 0.01 && this.combat.attackPhase === 'none';
    if (this.combat.dashTimer > 0) {
      this.vx = this.combat.dashDirX * HADES_MOVEMENT_TUNING.dashSpeed;
      this.vz = this.combat.dashDirZ * HADES_MOVEMENT_TUNING.dashSpeed;
      this.vfx.emitActiveDashTrail(dt, this.px, this.py, this.pz, this.combat.dashDirX, this.combat.dashDirZ);
    } else if (this.combat.specialCharging && activeWeaponDef.special.kind === 'charge_shockwave') {
      const chargeSpeed = HADES_MOVEMENT_TUNING.baseRunSpeed * activeWeaponDef.special.moveSpeedMultWhileCharging;
      const blend = 1 - Math.exp(-28 * dt);
      this.vx += (wishX * chargeSpeed - this.vx) * blend;
      this.vz += (wishZ * chargeSpeed - this.vz) * blend;
    } else if (this.combat.specialRecoveryTimer > 0) {
      const drag = Math.exp(-14 * dt);
      this.vx *= drag;
      this.vz *= drag;
    } else if (this.combat.attackPhase === 'windup' || this.combat.attackPhase === 'active') {
      // Per-step forward lunge driven directly by active weapon attack spec
      const stepLunge = activeSpec ? activeSpec.lungeSpeed : 4.8;
      const lunge = this.combat.attackPhase === 'active' ? stepLunge : stepLunge * 0.42;
      this.vx = -Math.sin(this.playerYaw) * lunge;
      this.vz = -Math.cos(this.playerYaw) * lunge;
    } else {
      const callSpeedMult = this.hadesSkills.callActive
        ? this.hadesSkills.callIsGreater
          ? 1.35
          : 1.2
        : 1.0;
      const targetSpeed = HADES_MOVEMENT_TUNING.baseRunSpeed * callSpeedMult;
      const accel = inputLen > 0.01 ? HADES_MOVEMENT_TUNING.accel : HADES_MOVEMENT_TUNING.decel;
      const targetVx = wishX * targetSpeed;
      const targetVz = wishZ * targetSpeed;
      const blend = 1 - Math.exp(-accel * dt);
      this.vx += (targetVx - this.vx) * blend;
      this.vz += (targetVz - this.vz) * blend;

      if (inputLen > 0.01) {
        const targetYaw = Math.atan2(-wishX, -wishZ);
        const turnRate = 1 - Math.exp(-20 * dt);
        this.playerYaw += shortestAngleDiff(this.playerYaw, targetYaw) * turnRate;
      }
    }

    // Resolve horizontal movement against pillars, walls, and abyss bounds
    const moved = resolveHorizontalMovement(
      this.px,
      this.py,
      this.pz,
      this.vx * dt,
      this.vz * dt,
      PLAYER_RADIUS,
      true
    );
    const stepDist = Math.hypot(moved.x - this.px, moved.z - this.pz);
    this.px = moved.x;
    this.pz = moved.z;

    // Vertical gravity & ground landing
    this.vy += GRAVITY * dt;
    const nextY = this.py + this.vy * dt;
    const floorY = groundHeightAt(this.px, this.pz, this.py + 0.15);

    if (floorY !== null && nextY <= floorY && this.vy <= 0) {
      if (!this.grounded && this.vy < -4.2) {
        const impactIntensity = Math.min(1.35, Math.abs(this.vy) / 9.5);
        this.squashX = 1.16;
        this.squashY = 0.84;
        this.audio.playLand(impactIntensity);
        this.vfx.spawnBurst(this.px, floorY + 0.08, this.pz, 6, DARK_MYTHIC_INT.ancientBone, 2.8, 0.7, -9);
        // Brief grounded landing recovery clip (immediately canceled if player runs/attacks/dashes)
        if (this.combat.attackPhase === 'none' && this.combat.dashTimer <= 0 && !this.specialAnimClip) {
          this.specialAnimClip = 'Land';
          this.specialAnimTimer = 0.2;
          this.playerRig.playClip('Land', 0.05, 1.0, true, true);
        }
      }
      this.py = floorY;
      this.vy = 0;
      this.grounded = true;
    } else if (this.grounded && floorY !== null && Math.abs(floorY - this.py) <= 0.45) {
      // Smoothly glue to stairs & ramps when descending
      this.py = floorY;
      this.vy = 0;
    } else {
      this.py = nextY;
      this.grounded = false;
      // Safety net if ever forced off abyss: respawn cleanly on nearest checkpoint or crossing
      if (this.py < -12) {
        if (this.encounterMode === 'main') {
          const cp = ADVENTURE_CHECKPOINTS[this.adventure.checkpoint];
          this.px = cp.spawnPos.x;
          this.py = cp.spawnPos.y;
          this.pz = cp.spawnPos.z;
        } else {
          this.px = 0;
          this.py = 0;
          this.pz = 6;
        }
        this.vy = 0;
        this.grounded = true;
      }
    }

    // Fallback distance footsteps only while GLB rig is still loading (once loaded, footsteps sync directly to skeletal foot-contact frames)
    if (!this.playerRig.isLoaded && this.grounded && this.combat.dashTimer <= 0 && stepDist > 0.002) {
      this.footstepDist += stepDist;
      const strideLen = sprinting ? 2.15 : 1.75;
      if (this.footstepDist >= strideLen) {
        this.footstepDist = 0;
        this.audio.playFootstep(sprinting ? 'sprint' : 'run');
      }
    }

    // Active melee hit checks against all live enemies (and Ancient Seals!)
    if (this.combat.attackPhase === 'active') {
      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      if (this.encounterMode === 'main') {
        this.tryStrikeSealInCone(this.px, this.py, this.pz, fwdX, fwdZ, activeSpec?.range ?? 3.3);
      }
      for (const enemy of this.enemies) {
        if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
        const spec = tryRegisterMeleeHit(
          this.combat,
          enemy.id,
          this.px,
          this.py,
          this.pz,
          fwdX,
          fwdZ,
          enemy.x,
          enemy.y,
          enemy.z,
          enemy.radius
        );
        if (spec) {
          this.damageEnemy(
            enemy,
            spec.damage,
            spec.knockback,
            spec.hitstop,
            spec.shake,
            activeWeaponDef.accentInt,
            {
              kind: activeWeaponDef.mechanics.hitSourceKind,
              step: spec.step,
              poiseDamage: spec.poiseDamage,
              hitKey: `swing_${this.swingSeq}`,
            }
          );
        }
      }
    }

    // Step Hades Cast (lodge expiry, crystal magnetization & pickup) and per-weapon unique F Ultimates!
    const hadesStep = stepHadesSkills(
      this.hadesSkills,
      dt,
      { x: this.px, y: this.py, z: this.pz },
      (enemyId) => {
        const target = this.enemies.find((en) => en.id === enemyId && en.aiState !== 'dead');
        return target ? { x: target.x, y: target.y, z: target.z } : null;
      }
    );
    if (hadesStep.pickedUpCrystals > 0) {
      this.audio.playHadesCastPickup();
      this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 2.0, 0xf43f5e, 0x38e8f2, 0.24);
      this.emitHudSnapshot();
    }
    this.stepActiveWeaponUltimates(dt);
    if (hadesStep.callEnded || hadesStep.expiredLodges > 0) {
      this.emitHudSnapshot();
    }

    // Chrono Iaido time dilation slows all enemies & enemy projectiles to 22% speed!
    const enemyDt = this.activeChronoIaido ? dt * this.activeChronoIaido.timeScale : dt;

    // Update projectiles, ground hazards, encounter director, and enemy AI
    this.updateProjectiles(dt, enemyDt);
    this.updateGroundHazards(enemyDt);
    this.updateEncounterDirector();
    this.updateEnemies(enemyDt);

    // Clear per-tick edge inputs
    this.justPressed.clear();
    this.jumpReleasedEdge = false;
    this.lmbJustPressed = false;
    this.rmbJustPressed = false;
  }

  private onPrimarySwingStarted(spec: MeleeAttackSpec): void {
    this.swingSeq += 1;
    this.currentSwingIsDashStrike = !!spec.isDashStrike || this.dashStrikeWindowTimer > 0;
    this.dashStrikeWindowTimer = 0;

    const weaponDef = getWeaponDefinition(this.combat.weapon);
    // Hades Signature Cursor Aiming: every swing snaps directly toward cursor (with subtle magnetic assist)
    this.playerYaw = Math.atan2(-this.cursorAim.dirX, -this.cursorAim.dirZ);
    this.specialAnimClip = null;
    this.specialAnimTimer = 0;

    if (weaponDef.visualAudio.swingAudioId === 'greatsword_swing') {
      this.audio.playGreatswordSwing(spec.step, !!spec.isDashStrike);
    } else if (
      weaponDef.visualAudio.swingAudioId === 'rift_scythe_lash' ||
      weaponDef.visualAudio.swingAudioId === 'resonance_staff_sweep'
    ) {
      this.audio.playRiftScytheSwing(spec.step);
    } else {
      this.audio.playDaggerSwing(spec.step, !!spec.isDashStrike);
    }

    const clipName: PlayerClipName =
      this.combat.weapon === 'spectral_daggers' && spec.isDashStrike
        ? 'DashStrike'
        : (spec.clipName as PlayerClipName);
    const choreoId = resolveWeaponChoreographyId(
      this.combat.weapon,
      spec.step,
      !!spec.isDashStrike
    );
    this.playerRig.playClip(clipName, 0.04, 1.0, true, true);
    this.playerRig.triggerChoreography(choreoId, spec.windup + spec.active + spec.recovery);
  }

  private fireHadesCast(): void {
    if (this.combat.dashTimer > 0) return;
    const res = tryConsumeCastCrystal(this.hadesSkills);
    if (!res.fired) return;

    const snappedTarget = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : null;

    let dx = this.cursorAim.dirX;
    let dy = 0;
    let dz = this.cursorAim.dirZ;
    if (snappedTarget) {
      dx = snappedTarget.x - this.px;
      dy = snappedTarget.y + 1.18 - (this.py + 1.28);
      dz = snappedTarget.z - this.pz;
    }
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len;
    dy /= len;
    dz /= len;

    this.playerYaw = Math.atan2(-dx, -dz);
    const startX = this.px + dx * 0.8;
    const startY = this.py + 1.28;
    const startZ = this.pz + dz * 0.8;

    const mesh = this.vfx.acquireCastProjectile();
    mesh.position.set(startX, startY, startZ);

    this.projectiles.push({
      owner: 'player',
      kind: 'hades_cast',
      x: startX,
      y: startY,
      z: startZ,
      prevX: startX,
      prevY: startY,
      prevZ: startZ,
      vx: dx * HADES_SKILLS_CONFIG.castProjectileSpeed,
      vy: dy * HADES_SKILLS_CONFIG.castProjectileSpeed,
      vz: dz * HADES_SKILLS_CONFIG.castProjectileSpeed,
      age: 0,
      maxAge: HADES_SKILLS_CONFIG.castMaxRange / HADES_SKILLS_CONFIG.castProjectileSpeed,
      damage: HADES_SKILLS_CONFIG.castDamage,
      radius: 0.42,
      homingTargetId: snappedTarget?.id ?? null,
      castId: res.castId,
      mesh,
    });

    this.specialAnimClip = 'HadesCast';
    this.specialAnimTimer = 0.24;
    this.playerRig.playClip('HadesCast', 0.04, 1.15, true, true);
    this.playerRig.triggerChoreography('hades_cast', 0.28);
    this.audio.playHadesCastThrow();
    this.vfx.spawnPiercingLance(this.px, this.py, this.pz, this.playerYaw, 0xf43f5e, 1.25);
    this.vfx.spawnBurst(startX, startY, startZ, 10, 0xf43f5e, 4.8, 0.72, 0);
    this.emitHudSnapshot();
  }

  private clearAllActiveWeaponUltimates(): void {
    this.activePhantomWaltz = null;
    this.activeChronoIaido = null;
    this.activeAstralBarrage = null;
    this.activeArcaneSanctum = null;
    this.activeColossusForm = null;
    this.activeGunKataOverclock = null;
    this.activeReapersMark = null;
    this.playerRig.setUltimateVisuals(this.combat.weapon, false, false);
  }

  private tryActivateCall(): void {
    const res = tryActivateHadesCall(this.hadesSkills);
    if (!res.activated) return;

    const kit = getWeaponSkillKit(this.combat.weapon);
    const ult = kit.ultimate;
    const isGreater = res.isGreater;
    const ultDuration = isGreater ? ult.greaterDurationSec : ult.durationSec;
    this.hadesSkills.callRemaining = ultDuration;
    this.hadesSkills.callActive = true;

    const primaryInt = ult.primaryInt;
    const secondaryInt = ult.secondaryInt;
    const callSeq = this.hadesSkills.callActivationSeq;
    const weaponId = this.combat.weapon;
    if (this.tutorialState) {
      recordTutorialEvent(this.tutorialState, { type: 'ultimate_f' });
    }

    this.clearAllActiveWeaponUltimates();
    this.hitstopTimer = Math.max(this.hitstopTimer, isGreater ? 0.09 : 0.05);
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + (isGreater ? 0.62 : 0.34));
    this.applyDirectionalCameraImpulse(0, 0, 0, isGreater ? 0.14 : 0.08);
    this.audio.playHadesCallActivate(isGreater);

    const clip: 'HadesGreaterCall' | 'HadesCall' = isGreater ? 'HadesGreaterCall' : 'HadesCall';
    this.specialAnimClip = clip;
    this.specialAnimTimer = isGreater ? 0.42 : 0.3;
    this.playerRig.playClip(clip, 0.04, 1.15, true, true);
    this.vfx.spawnBurst(this.px, this.py + 1.25, this.pz, isGreater ? 26 : 16, primaryInt, 7.2, 1.0, -3);

    // 7 Completely Unique Weapon Ultimates — ZERO shared AoE bursts!
    if (weaponId === 'spectral_daggers') {
      // 1. PHANTOM WALTZ: Omnislash behind-the-back teleport chain (no static AoE!)
      this.combat.invulnTimer = Math.max(this.combat.invulnTimer, ultDuration + 0.18);
      this.combat.blinkCooldown = 0;
      this.activePhantomWaltz = createPhantomWaltzState(callSeq, isGreater);
      this.vfx.spawnBlinkDeparture(this.px, this.py, this.pz, this.playerYaw);
    } else if (weaponId === 'phase_blade') {
      // 2. CHRONO IAIDO: Slows all enemies & enemy projectiles to 22% speed; hits stack delayed Rift Cuts!
      this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.45);
      this.activeChronoIaido = createChronoIaidoState(callSeq, isGreater);
      this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 9.5, primaryInt, secondaryInt, 0.65);
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 10.5, primaryInt, 0.58, false);
    } else if (weaponId === 'void_bow') {
      // 3. ASTRAL BARRAGE: Fires ONE 28m piercing Rail-Snipe along aim line + Triple-Homing Ranger Overdraw!
      this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.35);
      this.activeAstralBarrage = createAstralBarrageState(callSeq, isGreater);
      const dirX = this.cursorAim.dirX;
      const dirZ = this.cursorAim.dirZ;
      this.playerYaw = Math.atan2(-dirX, -dirZ);
      const railRange = ASTRAL_BARRAGE_CONFIG.railRange;
      const railDamage = isGreater
        ? ASTRAL_BARRAGE_CONFIG.greaterRailDamage
        : ASTRAL_BARRAGE_CONFIG.railDamage;
      const endX = this.px + dirX * railRange;
      const endZ = this.pz + dirZ * railRange;
      this.vfx.spawnNullshotBeam(this.px, this.py + 1.32, this.pz, endX, this.py + 1.32, endZ, primaryInt);
      this.vfx.spawnPiercingLance(this.px, this.py, this.pz, this.playerYaw, secondaryInt, 2.6);
      this.audio.playNullshotFire();
      for (const enemy of this.enemies) {
        if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
        const relX = enemy.x - this.px;
        const relZ = enemy.z - this.pz;
        const along = relX * dirX + relZ * dirZ;
        const perp = Math.abs(relX * -dirZ + relZ * dirX);
        if (along >= 0 && along <= railRange && perp <= ASTRAL_BARRAGE_CONFIG.railHalfWidth + enemy.radius) {
          this.damageEnemy(enemy, railDamage, 6.2, 0.04, 0.22, primaryInt, {
            kind: 'hades_call',
            poiseDamage: 52,
            hitKey: `astral_rail_${callSeq}`,
          });
        }
      }
    } else if (weaponId === 'resonance_staff') {
      // 4. ARCANE SANCTUM: Summons 2 (3 Greater) orbiting Arcane Familiars + Heal + Phase Barrier + +35% Cast Haste!
      this.activeArcaneSanctum = createArcaneSanctumState(callSeq, isGreater);
      this.combat.veilActiveTimer = Math.max(
        this.combat.veilActiveTimer,
        isGreater
          ? ARCANE_SANCTUM_CONFIG.greaterBarrierDurationSec
          : ARCANE_SANCTUM_CONFIG.barrierDurationSec
      );
      this.playerRig.setUltimateVisuals('resonance_staff', true, isGreater);
      this.audio.playMageVeilCast();
      this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 4.2, primaryInt, secondaryInt, 0.55);
    } else if (weaponId === 'gravebreaker') {
      // 5. COLOSSUS FORM: Grow +18% taller, 60% DR + stagger immunity + +45% swing speed + directional seismic wave swings!
      this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.4);
      this.activeColossusForm = createColossusFormState(callSeq, isGreater);
      this.playerRig.setUltimateVisuals('gravebreaker', true, isGreater);
      this.audio.playRuptureRelease(1.0, { x: this.px, y: this.py + 1.0, z: this.pz });
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 4.6, primaryInt, 0.42, true);
    } else if (weaponId === 'void_reapers') {
      // 6. GUN-KATA OVERCLOCK: Vent 100% Heat, lock Zero-Heat, +85% Fire Rate & Auto-Ricochet bullets!
      this.weaponHeat.heat = 0;
      this.weaponHeat.overheated = false;
      this.weaponHeat.overheatTimer = 0;
      this.zeroHeatWindowTimer = Math.max(this.zeroHeatWindowTimer, ultDuration);
      this.activeGunKataOverclock = createGunKataOverclockState(callSeq, isGreater);
      this.audio.playOverheatVent();
      this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 3.8, primaryInt, secondaryInt, 0.42);
    } else if (weaponId === 'rift_scythe') {
      // 7. REAPER'S MARK: Tether up to 4 (6 Greater) enemies with Soul Chains — 45% slow, life drain & 45% shared damage!
      const maxLinks = isGreater ? REAPERS_MARK_CONFIG.greaterMaxTethers : REAPERS_MARK_CONFIG.maxTethers;
      const tethered = this.enemies
        .filter(
          (e) =>
            e.aiState !== 'dead' &&
            e.aiState !== 'dormant' &&
            Math.hypot(e.x - this.px, e.z - this.pz) <= REAPERS_MARK_CONFIG.tetherAcquireRange + e.radius
        )
        .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))
        .slice(0, maxLinks);
      this.activeReapersMark = createReapersMarkState(
        callSeq,
        isGreater,
        tethered.map((e) => e.id)
      );
      this.audio.playEventHorizonCast({ x: this.px, y: this.py + 1.1, z: this.pz });
      for (const foe of tethered) {
        this.vfx.spawnNullshotBeam(this.px, this.py + 1.2, this.pz, foe.x, foe.y + 1.2, foe.z, primaryInt);
        this.vfx.spawnGroundSigilBurst(foe.x, foe.y, foe.z, 2.2, primaryInt, secondaryInt, 0.38);
      }
      if (tethered.length === 0) {
        this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 6.0, primaryInt, 0.36, false);
      }
    }

    this.showBanner(
      isGreater ? ult.greaterName : ult.name.toUpperCase(),
      isGreater ? `${kit.archetypeTag} · Greater Ultimate` : `${kit.archetypeTag} · Ultimate`,
      isGreater ? 2.2 : 1.5
    );
    this.emitHudSnapshot();
  }

  private stepActiveWeaponUltimates(dt: number): void {
    // 1. Spectral Daggers — Phantom Waltz Omnislash Teleport Chain
    if (this.activePhantomWaltz) {
      const pw = this.activePhantomWaltz;
      const step = stepPhantomWaltz(pw, dt);
      for (const strike of step.triggeredStrikes) {
        this.executePhantomWaltzStrike(pw, strike.index, strike.isFinal, strike.damage);
      }
      if (step.finished && this.activePhantomWaltz === pw) {
        this.activePhantomWaltz = null;
        this.combat.blinkCooldown = 0;
        this.hadesSkills.callActive = false;
        this.hadesSkills.callRemaining = 0;
        this.emitHudSnapshot();
      }
    }

    // 2. Phase Blade — Chrono Iaido Time Dilation + Delayed Rift Cut Detonation
    if (this.activeChronoIaido) {
      const ci = this.activeChronoIaido;
      const step = stepChronoIaido(ci, dt);
      if (step.finished && this.activeChronoIaido === ci) {
        this.activeChronoIaido = null;
        this.hadesSkills.callActive = false;
        this.hadesSkills.callRemaining = 0;
        if (step.detonations.length > 0) {
          this.audio.playDaggerSwing(3, false);
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.09);
          this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.58);
        }
        for (const det of step.detonations) {
          const enemy = this.enemies.find((e) => e.id === det.enemyId && e.aiState !== 'dead');
          if (!enemy) continue;
          this.vfx.spawnPhaseBladeSlash(enemy.x, enemy.y, enemy.z, this.playerYaw, 3, false);
          this.vfx.spawnSlashArc(enemy.x, enemy.y, enemy.z, this.playerYaw + Math.PI * 0.5, 3, 0xf0abfc);
          this.vfx.spawnShockwaveRing(enemy.x, enemy.y, enemy.z, 3.4, 0xa855f7, 0.36, true);
          this.damageEnemy(enemy, det.damage, 4.8, 0.03, 0.18, 0xe879f9, {
            kind: 'hades_call',
            poiseDamage: det.stacks * 16,
            hitKey: `chrono_det_${ci.castSeq}_${enemy.id}`,
          });
          this.spawnDamagePopup(
            enemy.x,
            enemy.y + 2.5,
            enemy.z,
            det.damage,
            'finisher',
            `CHRONO CUT ×${det.stacks}`,
            true,
            0,
            0
          );
        }
        this.emitHudSnapshot();
      }
    }

    // 3. Void Bow — Astral Barrage Overdraw timer
    if (this.activeAstralBarrage) {
      const ab = this.activeAstralBarrage;
      const step = stepAstralBarrage(ab, dt);
      if (step.finished && this.activeAstralBarrage === ab) {
        this.activeAstralBarrage = null;
        this.hadesSkills.callActive = false;
        this.hadesSkills.callRemaining = 0;
        this.emitHudSnapshot();
      }
    }

    // 4. Resonance Staff — Arcane Sanctum Orbiting Familiar Turrets + Heal
    if (this.activeArcaneSanctum) {
      const as = this.activeArcaneSanctum;
      const step = stepArcaneSanctum(as, dt);
      if (step.healAmount > 0 && this.combat.hp < this.combat.maxHp) {
        this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + step.healAmount);
      }
      for (const famIdx of step.firedFamiliarIndices) {
        const offset = step.familiarOffsets[famIdx] ?? { dx: 1.2, dy: 1.55, dz: 0 };
        const originX = this.px + offset.dx;
        const originY = this.py + offset.dy;
        const originZ = this.pz + offset.dz;
        const target = this.enemies
          .filter(
            (e) =>
              e.aiState !== 'dead' &&
              e.aiState !== 'dormant' &&
              Math.hypot(e.x - this.px, e.z - this.pz) <= ARCANE_SANCTUM_CONFIG.targetRange
          )
          .sort((a, b) => Math.hypot(a.x - originX, a.z - originZ) - Math.hypot(b.x - originX, b.z - originZ))[0];
        if (target) {
          const dx = target.x - originX;
          const dy = target.y + 1.15 - originY;
          const dz = target.z - originZ;
          const len = Math.hypot(dx, dy, dz) || 1;
          const mesh = new THREE.Mesh(this.mageBoltGeo, this.mageBoltMat);
          mesh.scale.setScalar(0.95);
          mesh.position.set(originX, originY, originZ);
          this.scene.add(mesh);
          this.projectiles.push({
            owner: 'player',
            kind: 'sanctum_bolt',
            x: originX,
            y: originY,
            z: originZ,
            vx: (dx / len) * ARCANE_SANCTUM_CONFIG.boltSpeed,
            vy: (dy / len) * ARCANE_SANCTUM_CONFIG.boltSpeed,
            vz: (dz / len) * ARCANE_SANCTUM_CONFIG.boltSpeed,
            age: 0,
            maxAge: 1.15,
            damage: as.isGreater ? ARCANE_SANCTUM_CONFIG.greaterBoltDamage : ARCANE_SANCTUM_CONFIG.boltDamage,
            radius: 0.36,
            homingTargetId: target.id,
            appliesFractureMark: true,
            castId: ++this.reaperShotSeq,
            mesh,
          });
          this.vfx.spawnBurst(originX, originY, originZ, 5, 0xe879f9, 3.2, 0.5, 0);
          this.audio.playMageBoltCast();
        }
      }
      if (step.finished && this.activeArcaneSanctum === as) {
        this.activeArcaneSanctum = null;
        this.playerRig.setUltimateVisuals('resonance_staff', false, false);
        this.hadesSkills.callActive = false;
        this.hadesSkills.callRemaining = 0;
        this.emitHudSnapshot();
      }
    }

    // 5. Gravebreaker — Colossus Form Giant Titan Timer
    if (this.activeColossusForm) {
      const cf = this.activeColossusForm;
      const step = stepColossusForm(cf, dt);
      if (step.finished && this.activeColossusForm === cf) {
        this.activeColossusForm = null;
        this.playerRig.setUltimateVisuals('gravebreaker', false, false);
        this.hadesSkills.callActive = false;
        this.hadesSkills.callRemaining = 0;
        this.emitHudSnapshot();
      }
    }

    // 6. Void Reapers — Gun-Kata Overclock Timer
    if (this.activeGunKataOverclock) {
      const gk = this.activeGunKataOverclock;
      const step = stepGunKataOverclock(gk, dt);
      if (step.finished && this.activeGunKataOverclock === gk) {
        this.activeGunKataOverclock = null;
        this.hadesSkills.callActive = false;
        this.hadesSkills.callRemaining = 0;
        this.emitHudSnapshot();
      }
    }

    // 7. Rift Scythe — Reaper's Mark Soul Tether Web + Life Drain
    if (this.activeReapersMark) {
      const rm = this.activeReapersMark;
      // Prune dead or out-of-break-range tethered enemies
      rm.tetheredEnemyIds = rm.tetheredEnemyIds.filter((id) => {
        const foe = this.enemies.find((e) => e.id === id && e.aiState !== 'dead');
        if (!foe) return false;
        return Math.hypot(foe.x - this.px, foe.z - this.pz) <= REAPERS_MARK_CONFIG.tetherBreakRange + foe.radius;
      });
      const step = stepReapersMark(rm, dt);
      if (step.shouldDrainTick && rm.tetheredEnemyIds.length > 0) {
        let drainedCount = 0;
        for (const id of rm.tetheredEnemyIds) {
          const foe = this.enemies.find((e) => e.id === id && e.aiState !== 'dead');
          if (!foe) continue;
          drainedCount += 1;
          this.vfx.spawnBurst(foe.x, foe.y + 1.1, foe.z, 4, 0x2dd4bf, 3.0, 0.5, 1.5);
          this.damageEnemy(foe, step.drainDamage, 0, 0, 0, 0x2dd4bf, {
            kind: 'entropy_dot',
            hitKey: `reapers_drain_${rm.castSeq}_${Math.round(this.elapsed * 4)}_${foe.id}`,
            recursionDepth: 1,
          });
        }
        if (drainedCount > 0) {
          const heal = Math.min(
            REAPERS_MARK_CONFIG.maxHealPerTick,
            Math.round(drainedCount * step.healPerTarget)
          );
          if (heal > 0) {
            this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + heal);
          }
        }
      }
      if (step.finished && this.activeReapersMark === rm) {
        this.activeReapersMark = null;
        this.hadesSkills.callActive = false;
        this.hadesSkills.callRemaining = 0;
        this.emitHudSnapshot();
      }
    }
  }

  private executePhantomWaltzStrike(
    pw: PhantomWaltzState,
    index: number,
    isFinal: boolean,
    damage: number
  ): void {
    const candidates = this.enemies
      .filter(
        (e) =>
          e.aiState !== 'dead' &&
          e.aiState !== 'dormant' &&
          Math.hypot(e.x - this.px, e.z - this.pz) <= PHANTOM_WALTZ_CONFIG.searchRange
      )
      .sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz));

    if (candidates.length === 0) {
      this.vfx.spawnComboSlash(this.px, this.py, this.pz, this.playerYaw + index * 0.85, isFinal ? 3 : 2, false);
      return;
    }

    // Prefer cycling to a different enemy when multiple foes exist for true Omnislash choreography!
    const target =
      candidates.find((e) => e.id !== pw.lastTargetId) ?? candidates[0];
    pw.lastTargetId = target.id;

    const fromX = this.px;
    const fromY = this.py;
    const fromZ = this.pz;

    // Teleport cleanly behind the enemy's back!
    const backDirX = Math.sin(target.yaw);
    const backDirZ = Math.cos(target.yaw);
    const desiredX = target.x + backDirX * (target.radius + 1.35);
    const desiredZ = target.z + backDirZ * (target.radius + 1.35);
    const safeDest = clampPointToWalkableArena(this.px, this.py, this.pz, desiredX, desiredZ);
    const destFloor = groundHeightAt(safeDest.x, safeDest.z, target.y + 0.6) ?? target.y;

    this.px = safeDest.x;
    this.py = destFloor;
    this.pz = safeDest.z;
    this.playerYaw = Math.atan2(-(target.x - this.px), -(target.z - this.pz));

    this.vfx.spawnBlinkTransition(fromX, fromY, fromZ, this.px, this.py, this.pz);
    this.vfx.spawnComboSlash(this.px, this.py, this.pz, this.playerYaw, isFinal ? 3 : ((index % 2) + 1) as 1 | 2, false);
    this.vfx.spawnBurst(target.x, target.y + 1.25, target.z, isFinal ? 20 : 12, 0x38e8f2, 6.2, 0.88, -3);
    this.audio.playShadowBlinkArrival({ x: this.px, y: this.py + 1.0, z: this.pz });
    this.playerRig.playClip(isFinal ? 'Attack3' : index % 2 === 0 ? 'Attack1' : 'Attack2', 0.02, 1.35, true, true);
    this.playerRig.triggerChoreography(isFinal ? 'sd_hit3' : index % 2 === 0 ? 'sd_hit1' : 'sd_hit2', 0.16);

    applySpectralMark(this.combat, target.id);
    this.damageEnemy(target, damage, isFinal ? 5.6 : 1.8, isFinal ? 0.045 : 0.015, isFinal ? 0.24 : 0.09, 0x38e8f2, {
      kind: 'hades_call',
      poiseDamage: isFinal ? 48 : 20,
      hitKey: `waltz_${pw.castSeq}_s${index}`,
    });
  }

  private fireColossusSwingShockwave(step: 1 | 2 | 3): void {
    const cf = this.activeColossusForm;
    if (!cf) return;
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const range = COLOSSUS_FORM_CONFIG.shockwaveRange;
    const halfW = COLOSSUS_FORM_CONFIG.shockwaveHalfWidth;
    const dmg = cf.isGreater
      ? COLOSSUS_FORM_CONFIG.greaterShockwaveDamage
      : COLOSSUS_FORM_CONFIG.shockwaveDamage;

    this.vfx.spawnRuptureShockwave(this.px, this.py, this.pz, this.playerYaw, 0.85, range, halfW);
    this.audio.playRuptureRelease(0.65, { x: this.px, y: this.py + 1.0, z: this.pz });

    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      const relX = enemy.x - this.px;
      const relZ = enemy.z - this.pz;
      const along = relX * fwdX + relZ * fwdZ;
      const perp = Math.abs(relX * -fwdZ + relZ * fwdX);
      if (along >= 0.4 && along <= range && perp <= halfW + enemy.radius) {
        this.damageEnemy(enemy, dmg, 6.2, 0.022, 0.18, 0xf59e0b, {
          kind: 'rupture',
          poiseDamage: COLOSSUS_FORM_CONFIG.shockwavePoise,
          hitKey: `colossus_wave_${this.swingSeq}_s${step}`,
          popupLabelOverride: 'COLOSSUS WAVE',
        });
      }
    }
  }

  /** Resonance Staff (LMB): Pure Void Archmage 3-Step Spellcraft — NEVER melee swings! */
  private fireResonanceStaffSpell(
    cfg: NonNullable<ReturnType<typeof getWeaponDefinition>['mechanics']['ranged']>
  ): void {
    const aspectMods = this.getActiveAspectMods();
    const sanctumHaste = this.activeArcaneSanctum ? ARCANE_SANCTUM_CONFIG.castSpeedMultiplier : 1.0;
    const castStep = this.staffCastStep;
    this.staffCastStep = castStep === 3 ? 1 : ((castStep + 1) as 1 | 2 | 3);
    this.staffComboResetTimer = 1.25;

    const baseInterval = castStep === 3 ? cfg.fireIntervalSec * 1.32 : cfg.fireIntervalSec;
    this.combat.gunFireCooldown =
      baseInterval / Math.max(0.5, aspectMods.attackSpeedMult * sanctumHaste);

    const snappedTarget = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : null;
    if (snappedTarget) {
      this._v1
        .set(snappedTarget.x - this.px, snappedTarget.y + 1.2 - (this.py + 1.48), snappedTarget.z - this.pz)
        .normalize();
    } else {
      this._v1.set(this.cursorAim.dirX, 0, this.cursorAim.dirZ).normalize();
    }
    this.playerYaw = Math.atan2(-this._v1.x, -this._v1.z);

    const spawnStaffOrb = (
      yawOffset: number,
      kind: 'staff_bolt' | 'staff_comet',
      damage: number,
      speed: number,
      radius: number,
      meshScale: number,
      appliesFracture: boolean,
      consumesFracture: boolean,
      explosionRadius = 0
    ) => {
      this._v2.copy(this._v1).applyAxisAngle(this._upAxis, yawOffset).normalize();
      const startX = this.px + this._v2.x * 0.85;
      const startY = this.py + 1.52;
      const startZ = this.pz + this._v2.z * 0.85;
      const mesh = new THREE.Mesh(this.mageBoltGeo, this.mageBoltMat);
      mesh.scale.setScalar(meshScale);
      mesh.position.set(startX, startY, startZ);
      this.scene.add(mesh);
      this.projectiles.push({
        owner: 'player',
        kind,
        x: startX,
        y: startY,
        z: startZ,
        prevX: startX,
        prevY: startY,
        prevZ: startZ,
        vx: this._v2.x * speed,
        vy: this._v2.y * speed,
        vz: this._v2.z * speed,
        age: 0,
        maxAge: cfg.maxRange / speed,
        damage,
        radius,
        homingTargetId: snappedTarget?.id ?? null,
        appliesFractureMark: appliesFracture,
        consumesFractureMarks: consumesFracture,
        explosionRadius,
        weaponStep: castStep,
        castId: ++this.reaperShotSeq,
        mesh,
      });
    };

    if (castStep === 1) {
      // Cast 1: Arcane Bolt (single crisp homing amethyst orb)
      spawnStaffOrb(0, 'staff_bolt', 24, cfg.projectileSpeed, 0.44, 1.25, true, false);
      this.audio.playMageBoltCast();
      this.vfx.spawnBurst(this.px + this._v1.x * 0.9, this.py + 1.55, this.pz + this._v1.z * 0.9, 8, 0xc084fc, 4.2, 0.65, 0);
      this.playerRig.playClip('MageCast', 0.04, 1.2, true, true);
      this.playerRig.triggerChoreography('st_hit1', 0.32);
    } else if (castStep === 2) {
      // Cast 2: Twin Star-Shards (dual arcing homing shards)
      spawnStaffOrb(-0.14, 'staff_bolt', 16, cfg.projectileSpeed * 1.08, 0.38, 1.05, true, false);
      spawnStaffOrb(0.14, 'staff_bolt', 16, cfg.projectileSpeed * 1.08, 0.38, 1.05, true, false);
      this.audio.playMageBoltCast();
      this.vfx.spawnBurst(this.px + this._v1.x * 0.9, this.py + 1.55, this.pz + this._v1.z * 0.9, 12, 0xe879f9, 4.8, 0.72, 0);
      this.playerRig.playClip('MageCast', 0.04, 1.25, true, true);
      this.playerRig.triggerChoreography('st_hit2', 0.34);
    } else {
      // Cast 3: Void Comet (large explosive meteor orb that shatters Fracture Marks!)
      spawnStaffOrb(0, 'staff_comet', 44, cfg.projectileSpeed * 0.86, 0.72, 2.55, false, true, 3.8);
      this.audio.playMageNovaDetonate({ x: this.px, y: this.py + 1.4, z: this.pz });
      this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 2.8, 0xd946ef, 0x38e8f2, 0.3);
      this.vfx.spawnBurst(this.px + this._v1.x * 0.95, this.py + 1.72, this.pz + this._v1.z * 0.95, 18, 0xd946ef, 5.8, 0.92, 0);
      this.playerRig.playClip('MageNova', 0.04, 1.2, true, true);
      this.playerRig.triggerChoreography('st_hit3', 0.44);
    }
  }

  /** Resonance Staff Dash-Attack: Blink Cast 3-Orb Arcane Scatter! */
  private fireResonanceStaffDashCast(): void {
    const weaponDef = getWeaponDefinition('resonance_staff');
    const cfg = weaponDef.mechanics.ranged;
    if (!cfg) return;
    const snappedTarget = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : null;
    if (snappedTarget) {
      this._v1
        .set(snappedTarget.x - this.px, snappedTarget.y + 1.2 - (this.py + 1.48), snappedTarget.z - this.pz)
        .normalize();
    } else {
      this._v1.set(this.cursorAim.dirX, 0, this.cursorAim.dirZ).normalize();
    }
    const angles = [-0.2, 0, 0.2];
    for (const spread of angles) {
      this._v2.copy(this._v1).applyAxisAngle(this._upAxis, spread).normalize();
      const startX = this.px + this._v2.x * 0.75;
      const startY = this.py + 1.48;
      const startZ = this.pz + this._v2.z * 0.75;
      const mesh = new THREE.Mesh(this.mageBoltGeo, this.mageBoltMat);
      mesh.scale.setScalar(1.0);
      mesh.position.set(startX, startY, startZ);
      this.scene.add(mesh);
      this.projectiles.push({
        owner: 'player',
        kind: 'staff_bolt',
        x: startX,
        y: startY,
        z: startZ,
        vx: this._v2.x * (cfg.projectileSpeed * 1.05),
        vy: this._v2.y * (cfg.projectileSpeed * 1.05),
        vz: this._v2.z * (cfg.projectileSpeed * 1.05),
        age: 0,
        maxAge: 0.65,
        damage: 15,
        radius: 0.38,
        homingTargetId: snappedTarget?.id ?? null,
        appliesFractureMark: true,
        weaponStep: 1,
        castId: ++this.reaperShotSeq,
        mesh,
      });
    }
    this.playerRig.playClip('MageCast', 0.03, 1.3, true, true);
    this.playerRig.triggerChoreography('st_dash', 0.3);
    this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 3.2, 0xc084fc, 0x38e8f2, 0.28);
    this.audio.playMageBoltCast();
  }

  /** Explosive Void Comet Impact: 3.8m Amethyst Nova that shatters all Fracture Marks in blast radius! */
  private detonateVoidComet(x: number, y: number, z: number, radius: number, baseDamage: number, castId: number): void {
    this.vfx.spawnShockwaveRing(x, y, z, radius, 0xd946ef, 0.42, true);
    this.vfx.spawnGroundSigilBurst(x, y, z, radius, 0xc084fc, 0x38e8f2, 0.38);
    this.vfx.spawnBurst(x, y + 0.9, z, 26, 0xe879f9, 7.6, 1.05, -5);
    this.audio.playMageNovaDetonate({ x, y: y + 0.8, z });
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      if (Math.hypot(enemy.x - x, enemy.z - z) <= radius + enemy.radius) {
        this.damageEnemy(enemy, baseDamage, 5.2, 0.036, 0.24, 0xd946ef, {
          kind: 'resonance_staff',
          step: 3,
          poiseDamage: 46,
          hitKey: `void_comet_${castId}`,
        });
      }
    }
  }

  private fireVoidReaperPrimaryShot(
    cfg: NonNullable<ReturnType<typeof getWeaponDefinition>['mechanics']['ranged']>
  ): void {
    const weaponDef = getWeaponDefinition(this.combat.weapon);
    const isVoidBow = this.combat.weapon === 'void_bow';
    const aspectMods = this.getActiveAspectMods();

    let heatRatio = 0;
    let triggeredOverheat = false;
    if (weaponDef.mechanics.usesAnomalyHeat) {
      const effectiveHeatMult =
        this.zeroHeatWindowTimer > 0 || this.activeGunKataOverclock
          ? 0
          : this.boonMods.heatPerShotMult;
      const heatRes = registerVoidReaperShot(
        this.weaponHeat,
        VOID_REAPERS_HEAT_CONFIG,
        effectiveHeatMult
      );
      if (!heatRes.fired) return;
      heatRatio = heatRes.heatRatio;
      triggeredOverheat = heatRes.triggeredOverheat;
    }

    const highHeatActive =
      weaponDef.mechanics.usesAnomalyHeat &&
      this.weaponHeat.heat / VOID_REAPERS_HEAT_CONFIG.maxHeat >= 0.5;
    let speedFactor =
      highHeatActive && aspectMods.highHeatFireRateBonus > 0
        ? 1 + aspectMods.highHeatFireRateBonus
        : Math.max(0.5, aspectMods.attackSpeedMult);
    if (isVoidBow && this.activeAstralBarrage) {
      speedFactor *= ASTRAL_BARRAGE_CONFIG.fireRateMultiplier;
    } else if (!isVoidBow && this.activeGunKataOverclock) {
      speedFactor *= GUNKATA_OVERCLOCK_CONFIG.fireRateMultiplier;
    }
    this.combat.gunFireCooldown = cfg.fireIntervalSec / speedFactor;

    // 3-step distinct ranged rhythm (Shot 3 = piercing Power-Shot!)
    const shotStep = this.vrShotStep;
    this.vrShotStep = shotStep === 3 ? 1 : ((shotStep + 1) as 1 | 2 | 3);
    const hand: 'left' | 'right' = isVoidBow ? 'left' : shotStep === 2 ? 'left' : 'right';
    this.combat.gunAltHand = hand === 'right' ? 1 : 0;

    const snappedTarget = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : null;
    if (snappedTarget) {
      this._v1
        .set(snappedTarget.x - this.px, snappedTarget.y + 1.2 - (this.py + 1.32), snappedTarget.z - this.pz)
        .normalize();
    } else {
      this._v1.set(this.cursorAim.dirX, 0, this.cursorAim.dirZ).normalize();
    }
    this.playerYaw = Math.atan2(-this._v1.x, -this._v1.z);

    const sideSign = isVoidBow || shotStep === 3 ? 0 : hand === 'right' ? 1 : -1;
    const rightX = Math.cos(this.playerYaw) * sideSign;
    const rightZ = -Math.sin(this.playerYaw) * sideSign;
    const startX = this.px + this._v1.x * 0.68 + rightX * 0.28;
    const startY = this.py + 1.34;
    const startZ = this.pz + this._v1.z * 0.68 + rightZ * 0.28;

    const isPowerShot = shotStep === 3;
    const baseDamage = isPowerShot
      ? Math.round(cfg.damagePerShot * (isVoidBow ? 1.55 : 1.3))
      : cfg.damagePerShot;

    // Astral Barrage Overdraw: Void Bow splits every shot into 3 homing Astral Arrows!
    const spreadAngles: readonly number[] =
      isVoidBow && this.activeAstralBarrage
        ? ASTRAL_BARRAGE_CONFIG.splitSpreadAnglesRad
        : [0];
    const perArrowDamage =
      spreadAngles.length > 1
        ? Math.max(10, Math.round(baseDamage * ASTRAL_BARRAGE_CONFIG.splitArrowDamageMult))
        : baseDamage;

    for (const spread of spreadAngles) {
      this._v2.copy(this._v1).applyAxisAngle(this._upAxis, spread).normalize();
      const mesh = this.acquireReaperBoltMesh(isPowerShot || isVoidBow || !!this.activeGunKataOverclock);
      mesh.position.set(startX, startY, startZ);
      const shotSeq = ++this.reaperShotSeq;
      this.projectiles.push({
        owner: 'player',
        kind: 'void_reaper_bolt',
        x: startX,
        y: startY,
        z: startZ,
        prevX: startX,
        prevY: startY,
        prevZ: startZ,
        vx: this._v2.x * (isPowerShot ? cfg.projectileSpeed * 1.15 : cfg.projectileSpeed),
        vy: this._v2.y * (isPowerShot ? cfg.projectileSpeed * 1.15 : cfg.projectileSpeed),
        vz: this._v2.z * (isPowerShot ? cfg.projectileSpeed * 1.15 : cfg.projectileSpeed),
        age: 0,
        maxAge: cfg.maxRange / cfg.projectileSpeed,
        damage: perArrowDamage,
        radius: isPowerShot ? cfg.projectileRadius * 1.35 : cfg.projectileRadius,
        homingTargetId: isVoidBow && this.activeAstralBarrage ? (snappedTarget?.id ?? null) : null,
        alreadyHitIds: new Set<string>(),
        piercing: isPowerShot,
        ricochetRemaining: !isVoidBow && this.activeGunKataOverclock ? 1 : 0,
        castId: shotSeq,
        mesh,
      });
    }

    if (!isVoidBow) {
      if (isPowerShot) {
        this.playerRig.triggerPistolRecoil('left');
        this.playerRig.triggerPistolRecoil('right');
      } else {
        this.playerRig.triggerPistolRecoil(hand);
      }
    }
    this.playerRig.playClip(hand === 'right' ? 'VrFireRight' : 'VrFireLeft', 0.03, 1.15, true, true);
    this.playerRig.triggerChoreography(
      isVoidBow
        ? shotStep === 1
          ? 'vb_shot1'
          : shotStep === 2
          ? 'vb_shot2'
          : 'vb_shot3'
        : shotStep === 1
        ? 'vr_shot1'
        : shotStep === 2
        ? 'vr_shot2'
        : 'vr_shot3',
      isVoidBow ? 0.28 : 0.24
    );
    this.audio.playVoidReaperShot(
      isVoidBow ? (isPowerShot ? 0.85 : 0.45) : isPowerShot ? Math.min(1, heatRatio + 0.35) : heatRatio
    );
    const muzzleColor = isVoidBow
      ? shotStep === 1
        ? 0x38bdf8
        : shotStep === 2
        ? 0x818cf8
        : 0xc084fc
      : shotStep === 1
      ? 0x38e8f2
      : shotStep === 2
      ? 0xa855f7
      : 0xf43f5e;
    this.vfx.spawnBurst(startX, startY, startZ, isPowerShot ? 12 : 6, muzzleColor, isPowerShot ? 5.6 : 3.6, isPowerShot ? 0.82 : 0.56, 0);
    if (isPowerShot) {
      this.vfx.spawnPiercingLance(this.px, this.py, this.pz, this.playerYaw, isVoidBow ? 0xc084fc : 0xf43f5e, 1.35);
    }

    if (triggeredOverheat) {
      this.audio.playOverheatVent();
      this.vfx.spawnBurst(this.px, this.py + 1.35, this.pz, 14, 0xf97316, 4.8, 0.85, -1);
      this.showBanner('THERMAL OVERHEAT', 'Void Reapers venting anomaly heat...', 1.4);
    }
  }

  private fireVoidReaperCrossfireBurst(): void {
    const weaponDef = getWeaponDefinition(this.combat.weapon);
    const isVoidBow = this.combat.weapon === 'void_bow';
    const cfg = weaponDef.mechanics.ranged;
    if (!cfg) return;
    const snappedTarget = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : null;
    if (snappedTarget) {
      this._v1
        .set(snappedTarget.x - this.px, snappedTarget.y + 1.2 - (this.py + 1.3), snappedTarget.z - this.pz)
        .normalize();
    } else {
      this._v1.set(this.cursorAim.dirX, 0, this.cursorAim.dirZ).normalize();
    }
    for (let i = 0; i < 2; i++) {
      const spread = (i === 0 ? -0.055 : 0.055);
      this._v2.copy(this._v1).applyAxisAngle(this._upAxis, spread).normalize();
      const startX = this.px + this._v2.x * 0.6;
      const startY = this.py + 1.3;
      const startZ = this.pz + this._v2.z * 0.6;
      const mesh = this.acquireReaperBoltMesh(true);
      mesh.position.set(startX, startY, startZ);
      this.projectiles.push({
        owner: 'player',
        kind: 'crossfire_bolt',
        x: startX,
        y: startY,
        z: startZ,
        prevX: startX,
        prevY: startY,
        prevZ: startZ,
        vx: this._v2.x * (cfg.projectileSpeed * 1.12),
        vy: this._v2.y * (cfg.projectileSpeed * 1.12),
        vz: this._v2.z * (cfg.projectileSpeed * 1.12),
        age: 0,
        maxAge: (cfg.maxRange * 0.85) / (cfg.projectileSpeed * 1.12),
        damage: Math.round(cfg.damagePerShot * 1.15),
        radius: cfg.projectileRadius * 1.15,
        homingTargetId: null,
        alreadyHitIds: new Set<string>(),
        piercing: isVoidBow,
        castId: ++this.reaperShotSeq,
        mesh,
      });
    }
    if (!isVoidBow) {
      this.playerRig.triggerPistolRecoil('left');
      this.playerRig.triggerPistolRecoil('right');
    }
    this.playerRig.triggerChoreography(isVoidBow ? 'vb_dash' : 'vr_dash', 0.34);
    this.vfx.spawnGroundSigilBurst(
      this.px,
      this.py,
      this.pz,
      3.4,
      isVoidBow ? 0x818cf8 : 0x38bdf8,
      0xa855f7,
      0.28
    );
    this.audio.playVoidReaperShot(0.8);
  }

  private fireVoidReaperNullshot(
    spec: Extract<ReturnType<typeof getWeaponDefinition>['special'], { kind: 'piercing_nullshot' }>
  ): void {
    const aspectMods = this.getActiveAspectMods();
    const artifactEffects = this.getActiveArtifactEffects();
    this.combat.specialCharging = false;
    this.combat.specialChargeTime = 0;
    this.combat.specialCooldown =
      spec.cooldown *
      this.boonMods.specialCooldownMult *
      aspectMods.specialCooldownMult *
      artifactEffects.specialCooldownMult;
    this.combat.specialRecoveryTimer = spec.recoverySec;
    if (this.boonMods.legendaryMasterworkAscendant) {
      this.zeroHeatWindowTimer = 3.0;
    }

    const heatInteraction = applyNullshotHeatInteraction(
      this.weaponHeat,
      VOID_REAPERS_HEAT_CONFIG,
      this.boonMods.nullshotVentOnHighHeat
    );
    const thermalMult = heatInteraction.thermalOvercharged ? 1.25 : 1.0;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const startX = this.px + fwdX * 0.65;
    const startY = this.py + 1.34;
    const startZ = this.pz + fwdZ * 0.65;
    const rawEndX = startX + fwdX * spec.range;
    const rawEndZ = startZ + fwdZ * spec.range;

    const envHit = raycastProjectileEnvironment(
      { x: startX, y: startY, z: startZ },
      { x: rawEndX, y: startY, z: rawEndZ },
      0.16
    );
    const stopT = envHit.t;
    const endX = envHit.x;
    const endZ = envHit.z;

    const targets = this.enemies
      .filter((e) => e.aiState !== 'dead' && e.aiState !== 'dormant')
      .map((e) => ({ id: e.id, x: e.x, y: e.y, z: e.z, radius: e.radius }));
    const hitSet = new Set<string>();
    const hits = evaluateSweptProjectileStep(
      startX,
      startY,
      startZ,
      rawEndX,
      startY,
      rawEndZ,
      spec.beamRadius,
      targets,
      true,
      hitSet,
      stopT
    );

    const castId = ++this.combat.specialCastSeq;
    for (const h of hits) {
      const enemy = this.enemies.find((e) => e.id === h.targetId);
      if (!enemy || enemy.aiState === 'dead') continue;
      this.combat.comboCount += 1;
      this.combat.comboDisplayTimer = 3.2;
      this.damageEnemy(
        enemy,
        Math.round(spec.damage * thermalMult * this.boonMods.nullshotDamageMult),
        spec.knockback,
        spec.hitstop,
        spec.shake * 0.6,
        0x7ef9ff,
        {
          kind: 'nullshot',
          poiseDamage: spec.poiseDamage,
          hitKey: `nullshot_${castId}`,
        }
      );
    }

    this.vfx.spawnNullshotBeam(startX, startY, startZ, endX, startY, endZ, heatInteraction.thermalOvercharged ? 0xf59e0b : 0x7ef9ff);
    this.vfx.spawnBurst(endX, startY, endZ, 12, 0x7ef9ff, 5.2, 0.85, -3);
    this.audio.playNullshotFire();
    this.specialAnimClip = 'VrNullshotFire';
    this.specialAnimTimer = spec.recoverySec;
    this.playerRig.playClip('VrNullshotFire', 0.03, 1.0, true, true);
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + spec.shake);
    this.applyDirectionalCameraImpulse(-fwdX, -fwdZ, 0.22, 0.05);
    if (heatInteraction.triggeredOverheat) {
      this.audio.playOverheatVent();
    }
    this.emitHudSnapshot();
  }

  private castRiftScytheEventHorizon(
    spec: Extract<ReturnType<typeof getWeaponDefinition>['special'], { kind: 'event_horizon_field' }>
  ): void {
    const aspectMods = this.getActiveAspectMods();
    const artifactEffects = this.getActiveArtifactEffects();
    this.combat.specialCooldown =
      spec.cooldown *
      this.boonMods.specialCooldownMult *
      aspectMods.specialCooldownMult *
      artifactEffects.specialCooldownMult;
    this.combat.specialRecoveryTimer = spec.recoverySec;

    const toAimX = this.cursorAim.aimX - this.px;
    const toAimZ = this.cursorAim.aimZ - this.pz;
    const rawAimDist = Math.hypot(toAimX, toAimZ);
    const clampedDist = Math.min(spec.castRange, Math.max(1.6, rawAimDist));
    const aimX = this.px + this.cursorAim.dirX * clampedDist;
    const aimZ = this.pz + this.cursorAim.dirZ * clampedDist;
    this.playerYaw = Math.atan2(-this.cursorAim.dirX, -this.cursorAim.dirZ);

    const safePos = clampPointToWalkableArena(this.px, this.py, this.pz, aimX, aimZ);
    const ascendantDurationBonus = this.boonMods.legendaryMasterworkAscendant ? 1.5 : 0;
    this.eventHorizon = createEventHorizonField(
      ++this.eventHorizonSeq,
      safePos.x,
      safePos.y,
      safePos.z,
      EVENT_HORIZON_CONFIG,
      this.boonMods.eventHorizonRadiusBonus,
      this.boonMods.eventHorizonDurationBonus + ascendantDurationBonus
    );

    this.specialAnimClip = 'RsEventHorizon';
    this.specialAnimTimer = spec.recoverySec;
    this.playerRig.playClip('RsEventHorizon', 0.04, 1.0, true, true);
    this.audio.playEventHorizonCast(safePos);
    this.vfx.spawnShockwaveRing(safePos.x, safePos.y, safePos.z, this.eventHorizon.radius, 0x2dd4bf, 0.45, true);
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.24);
    this.emitHudSnapshot();
  }

  private stepEventHorizonRuntime(dt: number): void {
    const eh = this.eventHorizon;
    if (!eh) {
      this.vfx.syncEventHorizonField(false, 0, 0, 0, 1, 0, this.elapsed);
      return;
    }

    const stepRes = stepEventHorizonField(eh, dt);
    if (stepRes.expired) {
      this.eventHorizon = null;
      this.vfx.syncEventHorizonField(false, 0, 0, 0, 1, 0, this.elapsed);
      return;
    }

    // Apply bounded, wall-safe gravity pull to enemies inside field (bosses immune!)
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      const pull = computeEventHorizonPullDelta(eh, enemy.id, enemy.variant, enemy.x, enemy.z, dt);
      if (pull.distancePulled > 0.0001) {
        const safeMoved = resolveHorizontalMovement(
          enemy.x,
          enemy.y,
          enemy.z,
          pull.dx,
          pull.dz,
          enemy.radius,
          true
        );
        enemy.x = safeMoved.x;
        enemy.z = safeMoved.z;
        const gY = groundHeightAt(enemy.x, enemy.z, enemy.y + 0.45);
        if (gY !== null) enemy.y = gY;
      }

      if (stepRes.shouldDamageTick) {
        const dist = Math.hypot(enemy.x - eh.x, enemy.z - eh.z);
        if (dist <= eh.radius + enemy.radius) {
          applyFractureMark(
            this.fractureMarks,
            enemy.id,
            1,
            RIFT_SCYTHE_FRACTURE_CONFIG,
            this.boonMods.extraMarkDurationSec,
            this.boonMods.extraFractureMaxStacks
          );
          this.damageEnemy(
            enemy,
            eh.tickDamage,
            0.8,
            0.015,
            0.08,
            0x2dd4bf,
            {
              kind: 'event_horizon',
              poiseDamage: eh.tickPoise,
              hitKey: `eh_${eh.id}_${eh.tickSeq}`,
            }
          );
        }
      }
    }

    this.vfx.syncEventHorizonField(
      true,
      eh.x,
      eh.y,
      eh.z,
      eh.radius,
      eh.remaining / Math.max(0.1, eh.duration),
      this.elapsed
    );
  }

  private onRuptureChargeStarted(): void {
    const weaponDef = getWeaponDefinition(this.combat.weapon);
    if (weaponDef.special.kind !== 'charge_shockwave') return;
    this.playerYaw = Math.atan2(-this.cursorAim.dirX, -this.cursorAim.dirZ);
    this.specialAnimClip = null;
    this.specialAnimTimer = 0;
    this.audio.playRuptureChargeStart();
    this.playerRig.playClip(weaponDef.special.chargeClip, 0.08, 1.0, true, true);
    this.emitHudSnapshot();
  }

  /**
   * Releases Gravebreaker's charged Rupture directional anomaly shockwave.
   */
  private releaseGravebreakerRupture(): void {
    const weaponDef = getWeaponDefinition(this.combat.weapon);
    if (weaponDef.special.kind !== 'charge_shockwave') return;
    const evalRes = releaseSpecialCharge(this.combat);
    if (!evalRes) return;

    this.vfx.updateRuptureTelegraph(false, 0, 0, 0, 0, 0, 1, 1);
    this.playerRig.setWeaponCharge(false, 0);

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);

    this.specialAnimClip = 'GbRuptureRelease';
    this.specialAnimTimer = weaponDef.special.recoverySec;
    this.playerRig.playClip('GbRuptureRelease', 0.04, 1.0, true, true);

    this.audio.playRuptureRelease(evalRes.chargeRatio, { x: this.px, y: this.py + 0.9, z: this.pz });
    this.vfx.spawnRuptureShockwave(
      this.px,
      this.py,
      this.pz,
      this.playerYaw,
      evalRes.chargeRatio,
      evalRes.range,
      evalRes.halfWidth
    );
    this.vfx.spawnShockwaveRing(
      this.px + fwdX * 1.1,
      this.py,
      this.pz + fwdZ * 1.1,
      2.4 + evalRes.chargeRatio * 1.6,
      DARK_MYTHIC_INT.spectralCyanBright,
      0.38,
      true
    );

    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + evalRes.shake);
    this.applyDirectionalCameraImpulse(fwdX, fwdZ, 0.24 + evalRes.chargeRatio * 0.16, 0.12);
    this.emitCombatHook({
      type: 'rupture_release',
      chargeRatio: evalRes.chargeRatio,
      range: evalRes.range,
      halfWidth: evalRes.halfWidth,
    });

    const aspectMods = this.getActiveAspectMods();
    const artifactEffects = this.getActiveArtifactEffects();
    this.combat.specialCooldown =
      this.combat.specialCooldown *
      this.boonMods.specialCooldownMult *
      aspectMods.specialCooldownMult *
      artifactEffects.specialCooldownMult;
    const hitKey = `rupture_${this.combat.ruptureCastSeq}`;
    const ruptureMult =
      aspectMods.specialDamageMult *
      this.boonMods.ruptureDamageMult *
      (this.boonMods.legendaryMasterworkAscendant ? 1.35 : 1.0);
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      const inWave = isTargetInDirectionalShockwave(
        this.px,
        this.py,
        this.pz,
        fwdX,
        fwdZ,
        enemy.x,
        enemy.y,
        enemy.z,
        enemy.radius,
        evalRes.range,
        evalRes.halfWidth
      );
      if (inWave) {
        this.combat.comboCount += 1;
        this.combat.comboDisplayTimer = 3.2;
        this.damageEnemy(
          enemy,
          Math.round(evalRes.damage * ruptureMult),
          evalRes.knockback,
          weaponDef.special.hitstop,
          evalRes.shake * 0.6,
          DARK_MYTHIC_INT.spectralCyanBright,
          {
            kind: 'rupture',
            poiseDamage: evalRes.poiseDamage,
            hitKey,
          }
        );
      }
    }
    this.emitHudSnapshot();
  }

  private findNearestEnemyInFront(maxDist: number, minDot: number): EnemyEntity | null {
    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    const candidates: Array<EnemyEntity & { marked: boolean }> = [];
    for (const e of this.enemies) {
      if (e.aiState === 'dead' || e.aiState === 'dormant') continue;
      candidates.push(Object.assign(e, { marked: this.combat.markedEnemyId === e.id }));
    }
    return resolveSoftTarget(
      { x: this.px, y: this.py, z: this.pz },
      camFwdX,
      camFwdZ,
      this.lastWishX,
      this.lastWishZ,
      candidates,
      maxDist,
      minDot
    );
  }

  /**
   * Spectral Daggers Special Attack (RMB / K): Spectral Fan.
   * Launches 3 short-range spectral blades in a tight tactical arc (~11.5m reach).
   * Shared `castHitIds` enforces strictly 1 hit per enemy per cast (no close-range shotgun stacking)
   * while cleanly applying Spectral Mark for Step 3 Finisher detonation or Shadow Blink.
   */
  private throwSpectralDagger(): void {
    const weaponDef = getWeaponDefinition(this.combat.weapon);
    const fanSpec = weaponDef.special.kind === 'instant_fan' ? weaponDef.special : null;
    const aspectMods = this.getActiveAspectMods();
    const artifactEffects = this.getActiveArtifactEffects();
    const baseCooldown = fanSpec ? fanSpec.cooldown : COMBAT_CONSTANTS.markCooldown;
    this.combat.markCooldown =
      baseCooldown *
      this.boonMods.specialCooldownMult *
      aspectMods.specialCooldownMult *
      artifactEffects.specialCooldownMult;
    const castId = ++this.combat.specialCastSeq;
    const castHitIds = new Set<string>();
    const snappedTarget =
      (this.cursorAim.snappedEnemyId
        ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
        : null) ?? this.findNearestEnemyInFront(16.0, 0.28);
    const baseDir = new THREE.Vector3();

    if (snappedTarget) {
      baseDir
        .set(snappedTarget.x - this.px, snappedTarget.y + 1.2 - (this.py + 1.32), snappedTarget.z - this.pz)
        .normalize();
    } else {
      baseDir.set(this.cursorAim.dirX, 0, this.cursorAim.dirZ).normalize();
    }
    this.playerYaw = Math.atan2(-baseDir.x, -baseDir.z);

    const upAxis = new THREE.Vector3(0, 1, 0);
    const ascendantBlades = this.boonMods.legendaryMasterworkAscendant ? 2 : 0;
    const baseCount = fanSpec ? fanSpec.bladeCount : COMBAT_CONSTANTS.specialBladeCount;
    const count =
      baseCount +
      this.boonMods.extraFanBlades +
      aspectMods.bonusFanBlades +
      ascendantBlades;
    const half = (count - 1) / 2;
    const spreadRad = fanSpec ? fanSpec.spreadRad : COMBAT_CONSTANTS.specialSpreadRad;
    const projSpeed = fanSpec ? fanSpec.projectileSpeed : COMBAT_CONSTANTS.markProjectileSpeed;
    const projRange = fanSpec ? fanSpec.maxRange : COMBAT_CONSTANTS.specialMaxRange;
    const maxAge = projRange / projSpeed;
    const baseDamage = fanSpec ? fanSpec.damage : COMBAT_CONSTANTS.markDamage;
    const fanDmg = baseDamage * this.boonMods.fanDamageMult * aspectMods.specialDamageMult;

    for (let b = 0; b < count; b++) {
      const yawOffset = (b - half) * spreadRad;
      const bladeDir = baseDir.clone().applyAxisAngle(upAxis, yawOffset).normalize();

      const mesh = this.vfx.acquireSpectralFanBlade();
      const startX = this.px + bladeDir.x * 0.62;
      const startY = this.py + 1.32;
      const startZ = this.pz + bladeDir.z * 0.62;
      mesh.position.set(startX, startY, startZ);
      mesh.quaternion.setFromUnitVectors(upAxis, bladeDir);

      this.projectiles.push({
        owner: 'player',
        kind: 'spectral_dagger',
        x: startX,
        y: startY,
        z: startZ,
        vx: bladeDir.x * projSpeed,
        vy: bladeDir.y * projSpeed,
        vz: bladeDir.z * projSpeed,
        age: 0,
        maxAge,
        damage: fanDmg,
        radius: this.combat.weapon === 'phase_blade' ? 0.48 : 0.44,
        // Gentle aim assist on center blade only; side blades hold clean fan geometry
        homingTargetId: b === Math.floor(count / 2) && snappedTarget ? snappedTarget.id : null,
        castHitIds,
        castId,
        bladeIndex: b,
        bladeCount: count,
        piercing: this.combat.weapon === 'phase_blade',
        mesh,
      });
    }

    this.specialAnimClip = 'ThrowDagger';
    this.specialAnimTimer = 0.22;
    this.playerRig.playClip('ThrowDagger', 0.045, 1.08, true, true);
    this.audio.playSpectralThrow();
    this.vfx.spawnSpectralFanRelease(this.px, this.py, this.pz, baseDir.x, baseDir.z);
    if (this.combat.weapon === 'phase_blade') {
      this.vfx.spawnPhaseBladeSlash(this.px, this.py, this.pz, this.playerYaw, 2, false);
    } else if (this.combat.weapon === 'void_bow') {
      this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 3.4, 0x818cf8, 0x38bdf8, 0.28);
    }
  }

  /**
   * Dispatches KeyE to the active weapon's unique Signature Skill!
   * Spectral Daggers keeps Shadow Blink (Behind Marked Enemy + 3-Hit Combo),
   * while each of the other 6 weapons has its own bespoke E-skill.
   */
  private tryExecuteWeaponESkill(): void {
    const weaponId = this.combat.weapon;
    if (weaponId === 'spectral_daggers') {
      this.tryExecuteShadowBlink();
      return;
    }
    if (this.weaponSkillCooldown > 0 || this.activeTitanLeap) {
      return;
    }

    const kit = getWeaponSkillKit(weaponId);
    const cdMult = this.boonMods.blinkCooldownMult;
    this.weaponSkillCooldown = kit.eSkill.cooldownSec * cdMult;

    switch (weaponId) {
      case 'phase_blade':
        this.executePhaseBladeJudgementFlash();
        break;
      case 'void_bow':
        this.executeVoidBowStarfallRain();
        break;
      case 'resonance_staff':
        this.executeResonanceStaffAegisNova();
        break;
      case 'gravebreaker':
        this.executeGravebreakerTitanLeap();
        break;
      case 'void_reapers':
        this.executeVoidReapersBulletStorm();
        break;
      case 'rift_scythe':
        this.executeRiftScytheSoulReap();
        break;
    }
    if (this.tutorialState) {
      recordTutorialEvent(this.tutorialState, { type: 'signature_e' });
    }
    this.emitHudSnapshot();
  }

  /**
   * Phase Blade (E): Dimensional Cleave — Grounded Samurai Iaido Counter-Guard +
   * 3 Sweeping 15m Piercing Violet Crescent Sword-Waves! (Zero teleport/blink!)
   */
  private executePhaseBladeJudgementFlash(): void {
    const snapped = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : this.findNearestEnemyInFront(JUDGEMENT_FLASH_CONFIG.waveRange, 0.25);

    let dirX = this.cursorAim.dirX;
    let dirZ = this.cursorAim.dirZ;
    if (snapped) {
      const dx = snapped.x - this.px;
      const dz = snapped.z - this.pz;
      const len = Math.hypot(dx, dz);
      if (len > 0.1) {
        dirX = dx / len;
        dirZ = dz / len;
      }
    }
    this.playerYaw = Math.atan2(-dirX, -dirZ);
    // Grounded parry-deflect guard window (zero teleport!)
    this.vx *= 0.2;
    this.vz *= 0.2;
    this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.44);

    this.specialAnimClip = 'Attack3';
    this.specialAnimTimer = 0.42;
    this.playerRig.playClip('Attack3', 0.02, 1.15, true, true);
    this.playerRig.triggerChoreography('pb_judgement_flash', 0.46);
    this.audio.playDaggerSwing(3, true);
    this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 3.6, 0xa855f7, 0xf0abfc, 0.45);
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.8, 0xa855f7, 0.34, true);

    const castSeq = ++this.weaponSkillSeq;
    const state = createJudgementFlashState(castSeq, [], this.px, this.pz);
    this.activeJudgementFlash = state;
    const initial = stepJudgementFlash(state, 0);
    for (const waveIdx of initial.triggeredWaves) {
      this.firePhaseBladeDimensionalWave(state, waveIdx);
    }
  }

  private firePhaseBladeDimensionalWave(state: JudgementFlashState, waveIdx: number): void {
    const spread = JUDGEMENT_FLASH_CONFIG.waveSpreadRad[waveIdx] ?? 0;
    const waveYaw = this.playerYaw + spread;
    const dirX = -Math.sin(waveYaw);
    const dirZ = -Math.cos(waveYaw);
    const dmg = JUDGEMENT_FLASH_CONFIG.waveDamages[waveIdx] ?? 26;
    const poise = JUDGEMENT_FLASH_CONFIG.wavePoise[waveIdx] ?? 22;
    const isFinal = waveIdx === JUDGEMENT_FLASH_CONFIG.waveTimesSec.length - 1;
    const range = JUDGEMENT_FLASH_CONFIG.waveRange;

    const endX = this.px + dirX * range;
    const endZ = this.pz + dirZ * range;
    // Dramatic wide violet crescent slash wave + piercing dimensional beam!
    this.vfx.spawnPhaseBladeSlash(this.px, this.py, this.pz, waveYaw, isFinal ? 3 : 2, isFinal);
    this.vfx.spawnNullshotBeam(
      this.px + dirX * 0.8,
      this.py + 1.15,
      this.pz + dirZ * 0.8,
      endX,
      this.py + 1.15,
      endZ,
      isFinal ? 0xf0abfc : 0xa855f7
    );
    this.vfx.spawnPiercingLance(this.px, this.py, this.pz, waveYaw, isFinal ? 0xf0abfc : 0xa855f7, isFinal ? 2.4 : 1.75);
    this.audio.playDaggerSwing(isFinal ? 3 : 2, isFinal);

    // Also launch a visible high-speed piercing crescent projectile along the lane!
    const mesh = this.acquireReaperBoltMesh(true);
    mesh.position.set(this.px + dirX * 0.9, this.py + 1.18, this.pz + dirZ * 0.9);
    this.projectiles.push({
      owner: 'player',
      kind: 'spectral_dagger',
      x: this.px + dirX * 0.9,
      y: this.py + 1.18,
      z: this.pz + dirZ * 0.9,
      prevX: this.px,
      prevY: this.py + 1.18,
      prevZ: this.pz,
      vx: dirX * JUDGEMENT_FLASH_CONFIG.waveSpeed,
      vy: 0,
      vz: dirZ * JUDGEMENT_FLASH_CONFIG.waveSpeed,
      age: 0,
      maxAge: range / JUDGEMENT_FLASH_CONFIG.waveSpeed,
      damage: Math.round(dmg * 0.45),
      radius: 0.72,
      homingTargetId: null,
      castId: state.castSeq * 10 + waveIdx,
      piercing: true,
      castHitIds: new Set<string>(),
      mesh,
    });

    // Immediate corridor cleave along the wave lane so hits feel razor-sharp
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      const relX = enemy.x - this.px;
      const relZ = enemy.z - this.pz;
      const along = relX * dirX + relZ * dirZ;
      const perp = Math.abs(relX * -dirZ + relZ * dirX);
      if (along >= 0.3 && along <= range && perp <= JUDGEMENT_FLASH_CONFIG.corridorHalfWidth + enemy.radius) {
        this.vfx.spawnSlashArc(enemy.x, enemy.y, enemy.z, waveYaw, isFinal ? 3 : 2, isFinal ? 0xf0abfc : 0xa855f7);
        this.vfx.spawnBurst(enemy.x, enemy.y + 1.2, enemy.z, isFinal ? 18 : 10, 0xe879f9, 6.2, 0.85, -4);
        if (isFinal) {
          this.vfx.spawnShockwaveRing(enemy.x, enemy.y, enemy.z, 3.4, 0xa855f7, 0.32, true);
        }
        this.damageEnemy(enemy, dmg, isFinal ? 5.0 : 2.0, isFinal ? 0.036 : 0.016, isFinal ? 0.22 : 0.1, 0xe879f9, {
          kind: 'phase_blade',
          step: isFinal ? 3 : 2,
          poiseDamage: poise,
          hitKey: `dim_cleave_${state.castSeq}_w${waveIdx}`,
          popupLabelOverride: isFinal ? 'DIMENSIONAL CLEAVE' : 'PHASE WAVE',
        });
      }
    }
  }

  /** Void Bow (E): Vault & Starfall — Backflip 4.5m Away + 4 Waves of Orbital Astral Arrows! */
  private executeVoidBowStarfallRain(): void {
    const snapped = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : this.findNearestEnemyInFront(STARFALL_RAIN_CONFIG.maxCastRange, 0.25);

    let targetX = this.px + this.cursorAim.dirX * 8.5;
    let targetZ = this.pz + this.cursorAim.dirZ * 8.5;
    if (snapped) {
      targetX = snapped.x;
      targetZ = snapped.z;
    } else {
      const aimDist = Math.hypot(this.cursorAim.aimX - this.px, this.cursorAim.aimZ - this.pz);
      const clampedDist = Math.min(STARFALL_RAIN_CONFIG.maxCastRange, Math.max(3.0, aimDist));
      targetX = this.px + this.cursorAim.dirX * clampedDist;
      targetZ = this.pz + this.cursorAim.dirZ * clampedDist;
    }
    const clamped = clampPointToWalkableArena(this.px, this.py, this.pz, targetX, targetZ);
    const targetY = groundHeightAt(clamped.x, clamped.z, this.py + 1.2) ?? this.py;

    const toTargetX = clamped.x - this.px;
    const toTargetZ = clamped.z - this.pz;
    const toTargetLen = Math.hypot(toTargetX, toTargetZ) || 1;
    const fwdX = toTargetX / toTargetLen;
    const fwdZ = toTargetZ / toTargetLen;
    this.playerYaw = Math.atan2(-fwdX, -fwdZ);

    // Archer tactical BACKFLIP vault away from danger!
    const vaultStartX = this.px;
    const vaultStartZ = this.pz;
    const vaultDist = STARFALL_RAIN_CONFIG.backflipDistance;
    let vxCur = this.px;
    let vzCur = this.pz;
    for (let s = 0; s < 6; s++) {
      const moved = resolveHorizontalMovement(
        vxCur,
        this.py,
        vzCur,
        (-fwdX * vaultDist) / 6,
        (-fwdZ * vaultDist) / 6,
        PLAYER_RADIUS
      );
      vxCur = moved.x;
      vzCur = moved.z;
    }
    this.px = vxCur;
    this.pz = vzCur;
    this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.34);
    this.vfx.spawnDashBurst(vaultStartX, this.py, vaultStartZ, -fwdX, -fwdZ);
    // Visible sky-ward signal arrow shooting up into the heavens!
    this.vfx.spawnNullshotBeam(this.px, this.py + 1.4, this.pz, this.px, this.py + 11.5, this.pz, 0x38bdf8);

    this.specialAnimClip = 'ThrowDagger';
    this.specialAnimTimer = 0.38;
    this.playerRig.playClip('ThrowDagger', 0.03, 1.0, true, true);
    this.playerRig.triggerChoreography('vb_starfall', 0.48);
    this.audio.playSpectralThrow();
    this.vfx.spawnGroundSigilBurst(clamped.x, targetY, clamped.z, STARFALL_RAIN_CONFIG.radius, 0x818cf8, 0x38bdf8, 1.05);
    this.vfx.spawnShockwaveRing(clamped.x, targetY, clamped.z, STARFALL_RAIN_CONFIG.radius, 0x818cf8, 0.44, true);

    const castSeq = ++this.weaponSkillSeq;
    const state = createStarfallRainState(castSeq, clamped.x, targetY, clamped.z);
    this.activeStarfallRain = state;
    const initial = stepStarfallRain(state, 0);
    for (const wave of initial.triggeredWaves) {
      this.executeStarfallRainWave(state, wave);
    }
  }

  private executeStarfallRainWave(state: StarfallRainState, waveIdx: number): void {
    const dmg = STARFALL_RAIN_CONFIG.waveDamages[waveIdx] ?? 20;
    const poise = STARFALL_RAIN_CONFIG.wavePoise[waveIdx] ?? 16;
    const isFinal = waveIdx === STARFALL_RAIN_CONFIG.waveTimesSec.length - 1;

    // Rain orbital star-arrow shafts from above into the reticle zone
    for (let s = 0; s < (isFinal ? 6 : 4); s++) {
      const a = (s / (isFinal ? 6 : 4)) * Math.PI * 2 + waveIdx * 0.7;
      const r = s === 0 ? 0 : state.radius * 0.56;
      const sx = state.centerX + Math.cos(a) * r;
      const sz = state.centerZ + Math.sin(a) * r;
      this.vfx.spawnNullshotBeam(sx, state.centerY + 10.5, sz, sx, state.centerY + 0.15, sz, isFinal ? 0x38bdf8 : 0x818cf8);
    }
    this.vfx.spawnShockwaveRing(state.centerX, state.centerY, state.centerZ, state.radius * (isFinal ? 1.15 : 0.88), isFinal ? 0x38bdf8 : 0x818cf8, 0.32, true);
    this.vfx.spawnBurst(state.centerX, state.centerY + 1.0, state.centerZ, isFinal ? 24 : 14, 0x818cf8, 7.0, 0.9, -5);
    this.audio.playHadesCallBolt({ x: state.centerX, y: state.centerY + 1.2, z: state.centerZ }, isFinal);

    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      if (Math.hypot(enemy.x - state.centerX, enemy.z - state.centerZ) <= state.radius + enemy.radius) {
        this.damageEnemy(enemy, dmg, isFinal ? 5.4 : 1.8, isFinal ? 0.03 : 0.012, isFinal ? 0.2 : 0.08, 0x818cf8, {
          kind: 'special_fan',
          poiseDamage: poise,
          hitKey: `starfall_${state.castSeq}_w${waveIdx}`,
          popupLabelOverride: isFinal ? 'STARFALL' : undefined,
        });
      }
    }
  }

  /** Resonance Staff (E): Aegis Nova — Pure Magic 5s Arcane Barrier + +12 HP Heal + Repulsion + 8 Homing Arcane Missiles! */
  private executeResonanceStaffAegisNova(): void {
    const castSeq = ++this.weaponSkillSeq;
    this.combat.veilActiveTimer = Math.max(this.combat.veilActiveTimer, AEGIS_NOVA_CONFIG.shieldDurationSec);
    this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.36);

    // Pure Archmage Arcane Mend heal
    const heal = AEGIS_NOVA_CONFIG.healAmount;
    const prevHp = this.combat.hp;
    this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + heal);
    if (this.combat.hp > prevHp) {
      this.spawnDamagePopup(this.px, this.py + 2.4, this.pz, Math.round(this.combat.hp - prevHp), 'stagger', `+${Math.round(this.combat.hp - prevHp)} HP`, false, 0, 0);
    }

    this.specialAnimClip = 'MageNova';
    this.specialAnimTimer = 0.42;
    this.playerRig.playClip('MageNova', 0.03, 1.05, true, true);
    this.playerRig.triggerChoreography('st_aegis_nova', 0.52);
    this.audio.playMageVeilCast();
    this.audio.playMageNovaDetonate({ x: this.px, y: this.py + 1.1, z: this.pz });

    // Pure magic amethyst dome & rune wave (ZERO melee slash arc!)
    this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, AEGIS_NOVA_CONFIG.repulseRadius, 0xc084fc, 0x38e8f2, 0.55);
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, AEGIS_NOVA_CONFIG.repulseRadius, 0xc084fc, 0.42, true);
    this.vfx.spawnShockwaveRing(this.px, this.py + 0.9, this.pz, 2.8, 0x38e8f2, 0.48, false);
    this.vfx.spawnBurst(this.px, this.py + 1.25, this.pz, 28, 0xc084fc, 8.0, 1.0, -3);

    // Repulse and stagger all nearby enemies + apply Fracture Mark
    const liveEnemies: EnemyEntity[] = [];
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      liveEnemies.push(enemy);
      if (Math.hypot(enemy.x - this.px, enemy.z - this.pz) <= AEGIS_NOVA_CONFIG.repulseRadius + enemy.radius) {
        applyFractureMark(this.fractureMarks, enemy.id, 1, RIFT_SCYTHE_FRACTURE_CONFIG, 0, 0);
        this.damageEnemy(
          enemy,
          AEGIS_NOVA_CONFIG.repulseDamage,
          AEGIS_NOVA_CONFIG.repulseKnockback,
          0.035,
          0.22,
          0xc084fc,
          {
            kind: 'nova',
            poiseDamage: AEGIS_NOVA_CONFIG.repulsePoise,
            hitKey: `aegis_nova_${castSeq}`,
            popupLabelOverride: 'AEGIS NOVA',
          }
        );
      }
    }

    // Launch 8 HOMING amethyst Arcane Missiles that curve into live enemies!
    for (let o = 0; o < AEGIS_NOVA_CONFIG.orbCount; o++) {
      const angle = this.playerYaw + (o / AEGIS_NOVA_CONFIG.orbCount) * Math.PI * 2;
      const dirX = -Math.sin(angle);
      const dirZ = -Math.cos(angle);
      const startX = this.px + dirX * 0.85;
      const startY = this.py + 1.4;
      const startZ = this.pz + dirZ * 0.85;
      const homingTarget = liveEnemies.length > 0 ? liveEnemies[o % liveEnemies.length] : null;
      const mesh = new THREE.Mesh(this.mageBoltGeo, this.mageBoltMat);
      mesh.scale.setScalar(1.05);
      mesh.position.set(startX, startY, startZ);
      this.scene.add(mesh);
      this.projectiles.push({
        owner: 'player',
        kind: 'staff_bolt',
        x: startX,
        y: startY,
        z: startZ,
        vx: dirX * AEGIS_NOVA_CONFIG.orbSpeed,
        vy: 0,
        vz: dirZ * AEGIS_NOVA_CONFIG.orbSpeed,
        age: 0,
        maxAge: AEGIS_NOVA_CONFIG.orbRange / AEGIS_NOVA_CONFIG.orbSpeed,
        damage: AEGIS_NOVA_CONFIG.orbDamage,
        radius: 0.44,
        homingTargetId: homingTarget ? homingTarget.id : null,
        mesh,
      });
    }
  }

  /** Gravebreaker (E): Titan Leap — Armored High-Arc Parabolic Meteor Vault & Seismic Crater Slam! */
  private executeGravebreakerTitanLeap(): void {
    const snapped = this.cursorAim.snappedEnemyId
      ? this.enemies.find((e) => e.id === this.cursorAim.snappedEnemyId && e.aiState !== 'dead')
      : this.findNearestEnemyInFront(TITAN_LEAP_CONFIG.maxRange + 1.5, 0.25);

    let rawDestX = this.px + this.cursorAim.dirX * 6.8;
    let rawDestZ = this.pz + this.cursorAim.dirZ * 6.8;
    if (snapped) {
      const dx = snapped.x - this.px;
      const dz = snapped.z - this.pz;
      const d = Math.hypot(dx, dz);
      const stepDist = Math.min(TITAN_LEAP_CONFIG.maxRange, Math.max(TITAN_LEAP_CONFIG.minRange, d - 0.85));
      if (d > 0.1) {
        rawDestX = this.px + (dx / d) * stepDist;
        rawDestZ = this.pz + (dz / d) * stepDist;
      }
    }
    const clamped = clampPointToWalkableArena(this.px, this.py, this.pz, rawDestX, rawDestZ);
    const destY = groundHeightAt(clamped.x, clamped.z, this.py + 1.5) ?? this.py;

    this.playerYaw = Math.atan2(-(clamped.x - this.px), -(clamped.z - this.pz));
    this.combat.invulnTimer = Math.max(this.combat.invulnTimer, TITAN_LEAP_CONFIG.durationSec + 0.18);
    this.specialAnimClip = 'GbRuptureRelease';
    this.specialAnimTimer = TITAN_LEAP_CONFIG.durationSec + 0.3;
    this.playerRig.playClip('GbAttack3', 0.03, 0.9, true, true);
    this.playerRig.triggerChoreography('gb_titan_leap', TITAN_LEAP_CONFIG.durationSec + 0.24);
    this.audio.playJump();
    this.audio.playGreatswordSwing(3, true);
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.0, 0xf59e0b, 0.3, true);
    this.vfx.spawnGroundSigilBurst(clamped.x, destY, clamped.z, TITAN_LEAP_CONFIG.impactRadius * 0.85, 0xf59e0b, 0x38e8f2, TITAN_LEAP_CONFIG.durationSec);
    this.vfx.spawnBurst(this.px, this.py + 0.3, this.pz, 18, 0xf59e0b, 6.2, 0.85, -5);

    this.activeTitanLeap = createTitanLeapState(
      ++this.weaponSkillSeq,
      this.px,
      this.py,
      this.pz,
      clamped.x,
      destY,
      clamped.z
    );
  }

  private completeTitanLeapImpact(leap: TitanLeapState): void {
    this.px = leap.destX;
    this.py = leap.destY;
    this.pz = leap.destZ;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = true;

    this.hitstopTimer = Math.max(this.hitstopTimer, 0.08);
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.78);
    this.applyDirectionalCameraImpulse(0, 0, 0, 0.22);
    this.audio.playRuptureRelease(1.0, { x: this.px, y: this.py + 0.8, z: this.pz });
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, TITAN_LEAP_CONFIG.impactRadius, 0xf59e0b, 0.48, true);
    this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, TITAN_LEAP_CONFIG.impactRadius, 0xf59e0b, 0x38e8f2, 0.55);
    this.vfx.spawnGravebreakerSlash(this.px, this.py, this.pz, this.playerYaw, 3, false);
    this.vfx.spawnBurst(this.px, this.py + 0.9, this.pz, 36, 0xf59e0b, 9.2, 1.1, -7);

    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      if (Math.hypot(enemy.x - this.px, enemy.z - this.pz) <= TITAN_LEAP_CONFIG.impactRadius + enemy.radius) {
        this.damageEnemy(
          enemy,
          TITAN_LEAP_CONFIG.impactDamage,
          TITAN_LEAP_CONFIG.impactKnockback,
          0.052,
          0.34,
          0xf59e0b,
          {
            kind: 'rupture',
            poiseDamage: TITAN_LEAP_CONFIG.impactPoise,
            hitKey: `titan_leap_${leap.castSeq}`,
            popupLabelOverride: 'TITAN SLAM',
          }
        );
      }
    }
  }

  /** Void Reapers (E): Bullet Storm — Instant 100% Heat Vent + 2.6s Zero-Heat + Visible 720° 12-Shot Cyclone! */
  private executeVoidReapersBulletStorm(): void {
    // Instantly clear Heat & Overheat lockout and grant Zero-Heat Overclock window!
    this.weaponHeat.heat = 0;
    this.weaponHeat.overheated = false;
    this.weaponHeat.overheatTimer = 0;
    this.zeroHeatWindowTimer = Math.max(this.zeroHeatWindowTimer, BULLET_STORM_CONFIG.zeroHeatDurationSec);
    this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.48);

    this.specialAnimClip = 'VrCrossfire';
    this.specialAnimTimer = 0.52;
    this.playerRig.playClip('VrCrossfire', 0.03, 1.25, true, true);
    this.playerRig.triggerChoreography('vr_bullet_storm', 0.56);
    this.audio.playOverheatVent();
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 4.4, 0xfb923c, 0.36, true);
    this.vfx.spawnGroundSigilBurst(this.px, this.py, this.pz, 4.0, 0xfb923c, 0xb784f7, 0.44);
    this.vfx.spawnBurst(this.px, this.py + 1.2, this.pz, 22, 0xfb923c, 7.6, 0.9, -3);

    const state = createBulletStormState(++this.weaponSkillSeq, this.playerYaw);
    this.activeBulletStorm = state;
    const initial = stepBulletStorm(state, 0);
    for (const shot of initial.firedShots) {
      this.fireBulletStormShot(state, shot.yaw);
    }
  }

  private fireBulletStormShot(state: BulletStormState, yaw: number): void {
    // Visibly spin the gunslinger through the full 720° gun-kata cyclone!
    this.playerYaw = yaw;
    const dirX = -Math.sin(yaw);
    const dirZ = -Math.cos(yaw);
    const startX = this.px + dirX * 0.72;
    const startY = this.py + 1.3;
    const startZ = this.pz + dirZ * 0.72;
    const mesh = this.acquireReaperBoltMesh(true);
    mesh.position.set(startX, startY, startZ);
    const shotSeq = ++this.reaperShotSeq;
    this.projectiles.push({
      owner: 'player',
      kind: 'void_reaper_bolt',
      x: startX,
      y: startY,
      z: startZ,
      prevX: startX,
      prevY: startY,
      prevZ: startZ,
      vx: dirX * BULLET_STORM_CONFIG.projectileSpeed,
      vy: 0,
      vz: dirZ * BULLET_STORM_CONFIG.projectileSpeed,
      age: 0,
      maxAge: BULLET_STORM_CONFIG.maxRange / BULLET_STORM_CONFIG.projectileSpeed,
      damage: BULLET_STORM_CONFIG.damagePerShot,
      radius: 0.36,
      homingTargetId: null,
      castId: state.castSeq * 100 + shotSeq,
      piercing: true,
      castHitIds: new Set<string>(),
      mesh,
    });
    this.vfx.spawnNullshotBeam(startX, startY, startZ, startX + dirX * 7.5, startY, startZ + dirZ * 7.5, 0xfb923c);
    this.audio.playVoidReaperShot(0.8);
    this.vfx.spawnBurst(startX, startY, startZ, 5, 0xfb923c, 4.8, 0.5, 0);
  }

  /** Rift Scythe (E): Soul Tether & Reap — Live 3D Chain-Yank Cone + Fracture Marks + Sweeping Harvest Heal! */
  private executeRiftScytheSoulReap(): void {
    const castSeq = ++this.weaponSkillSeq;
    const fwdX = this.cursorAim.dirX;
    const fwdZ = this.cursorAim.dirZ;
    this.playerYaw = Math.atan2(-fwdX, -fwdZ);
    this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.34);

    this.specialAnimClip = 'RsEventHorizon';
    this.specialAnimTimer = 0.48;
    this.playerRig.playClip('RsCrescentSweep', 0.03, 1.1, true, true);
    this.playerRig.triggerChoreography('rs_soul_reap', 0.52);
    this.audio.playEventHorizonCast({ x: this.px, y: this.py + 1.1, z: this.pz });
    this.vfx.spawnPiercingLance(this.px, this.py, this.pz, this.playerYaw, 0x2dd4bf, 2.0);
    this.vfx.spawnGroundSigilBurst(this.px + fwdX * 3.0, this.py, this.pz + fwdZ * 3.0, 4.8, 0x2dd4bf, 0xa855f7, 0.46);

    // Beat 1: Yank enemies in frontal 10.2m cone into melee range + live glowing 3D Soul Chains!
    this.soulReapTetherIds = [];
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const d = Math.hypot(dx, dz);
      if (d > SOUL_REAP_CONFIG.tetherRange + enemy.radius || d < 0.05) continue;
      const dot = (dx / d) * fwdX + (dz / d) * fwdZ;
      if (dot < SOUL_REAP_CONFIG.tetherConeCos && d > 3.2) continue;

      this.soulReapTetherIds.push(enemy.id);
      this.vfx.spawnNullshotBeam(this.px, this.py + 1.15, this.pz, enemy.x, enemy.y + 1.1, enemy.z, 0x2dd4bf);
      if (d > SOUL_REAP_CONFIG.pullTargetDistance) {
        const pullDist = d - SOUL_REAP_CONFIG.pullTargetDistance;
        const moved = resolveHorizontalMovement(
          enemy.x,
          enemy.y,
          enemy.z,
          (-dx / d) * pullDist,
          (-dz / d) * pullDist,
          enemy.radius
        );
        enemy.x = moved.x;
        enemy.z = moved.z;
      }
      applyFractureMark(this.fractureMarks, enemy.id, 2, RIFT_SCYTHE_FRACTURE_CONFIG, 0, 0);
      this.damageEnemy(enemy, SOUL_REAP_CONFIG.tetherDamage, -2.0, 0.02, 0.12, 0x2dd4bf, {
        kind: 'rift_scythe',
        step: 1,
        poiseDamage: SOUL_REAP_CONFIG.tetherPoise,
        hitKey: `soul_tether_${castSeq}`,
        popupLabelOverride: 'YANKED',
      });
    }

    this.activeSoulReap = createSoulReapState(castSeq);
  }

  private completeSoulReapHarvest(state: SoulReapState): void {
    this.soulReapTetherIds = [];
    this.vfx.spawnRiftScytheArc(this.px, this.py, this.pz, this.playerYaw, 3, false);
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, SOUL_REAP_CONFIG.harvestRadius, 0x2dd4bf, 0.4, true);
    this.vfx.spawnBurst(this.px, this.py + 1.15, this.pz, 26, 0x2dd4bf, 7.6, 0.95, -4);
    this.audio.playRiftScytheSwing(3);

    let reapedCount = 0;
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      if (Math.hypot(enemy.x - this.px, enemy.z - this.pz) <= SOUL_REAP_CONFIG.harvestRadius + enemy.radius) {
        reapedCount += 1;
        this.damageEnemy(enemy, SOUL_REAP_CONFIG.harvestDamage, 4.4, 0.04, 0.24, 0x2dd4bf, {
          kind: 'rift_scythe',
          step: 3,
          poiseDamage: SOUL_REAP_CONFIG.harvestPoise,
          hitKey: `soul_harvest_${state.castSeq}`,
          popupLabelOverride: 'SOUL REAP',
        });
      }
    }
    const heal = computeSoulReapHeal(reapedCount);
    if (heal > 0) {
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + heal);
      this.spawnDamagePopup(this.px, this.py + 2.35, this.pz, heal, 'stagger', `+${heal} HP`, false, 0, 0);
    }
  }

  /** Steps all active multi-beat per-weapon E-skills frame by frame. */
  private stepActiveWeaponESkills(dt: number): void {
    if (this.activeJudgementFlash) {
      const jf = this.activeJudgementFlash;
      const step = stepJudgementFlash(jf, dt);
      for (const waveIdx of step.triggeredWaves) {
        this.firePhaseBladeDimensionalWave(jf, waveIdx);
      }
      if (step.finished && this.activeJudgementFlash === jf) {
        this.activeJudgementFlash = null;
      }
    }

    if (this.activeStarfallRain) {
      const sr = this.activeStarfallRain;
      const step = stepStarfallRain(sr, dt);
      for (const waveIdx of step.triggeredWaves) {
        this.executeStarfallRainWave(sr, waveIdx);
      }
      if (step.finished && this.activeStarfallRain === sr) {
        this.activeStarfallRain = null;
      }
    }

    if (this.activeTitanLeap) {
      const leap = this.activeTitanLeap;
      const step = stepTitanLeap(leap, dt);
      this.px = step.x;
      this.py = step.y;
      this.pz = step.z;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.grounded = step.justLanded;
      if (!step.justLanded && Math.random() < 0.45) {
        this.vfx.spawnBurst(this.px, this.py + 0.4, this.pz, 3, 0xf59e0b, 3.2, 0.45, -4);
      }
      if (step.justLanded && this.activeTitanLeap === leap) {
        this.activeTitanLeap = null;
        this.completeTitanLeapImpact(leap);
      }
    }

    if (this.activeBulletStorm) {
      const bs = this.activeBulletStorm;
      const step = stepBulletStorm(bs, dt);
      for (const shot of step.firedShots) {
        this.fireBulletStormShot(bs, shot.yaw);
      }
      if (step.finished && this.activeBulletStorm === bs) {
        this.activeBulletStorm = null;
      }
    }

    if (this.activeSoulReap) {
      const sr = this.activeSoulReap;
      const step = stepSoulReap(sr, dt);
      if (step.triggerHarvest) {
        this.completeSoulReapHarvest(sr);
      }
      if (step.finished && this.activeSoulReap === sr) {
        this.activeSoulReap = null;
        this.soulReapTetherIds = [];
      }
    }
  }

  private tryExecuteShadowBlink(): void {
    if (this.pendingBlink) return;
    const marked = this.enemies.find((e) => e.id === this.combat.markedEnemyId);
    const alive = !!marked && marked.aiState !== 'dead';
    const dist = marked ? Math.hypot(marked.x - this.px, marked.z - this.pz) : Infinity;

    if (!canTriggerShadowBlink(this.combat, alive, dist) || !marked) {
      return;
    }

    const fromPos = new THREE.Vector3(this.px, this.py, this.pz);

    // Stage 1 — Departure: consume blink immediately (responsive cooldown & invuln), leave afterimage & vacuum burst
    consumeShadowBlink(this.combat);
    this.combat.blinkCooldown *= this.boonMods.blinkCooldownMult;
    this.stats.shadowBlinks += 1;
    if (this.tutorialState) {
      recordTutorialEvent(this.tutorialState, { type: 'signature_e' });
    }
    this.specialAnimClip = null;
    this.specialAnimTimer = 0;

    this.vfx.spawnBlinkDeparture(this.px, this.py, this.pz, this.playerYaw);
    this.audio.playShadowBlinkDeparture({ x: this.px, y: this.py + 1.1, z: this.pz });

    // Brief 55ms shadow-fold beat makes departure -> arrival feel crisp & telegraphed without delaying combat
    this.pendingBlink = {
      targetId: marked.id,
      fromPos,
      timer: 0.055,
    };
    this.emitHudSnapshot();
  }

  private completeShadowBlinkArrival(targetId: string, fromPos: THREE.Vector3): void {
    const marked = this.enemies.find((e) => e.id === targetId && e.aiState !== 'dead');
    if (!marked) return;

    // Teleport directly behind the enemy's back (using marked.yaw) for guaranteed Backstab angle!
    const dest = findSafeBlinkDestination(
      { x: fromPos.x, y: fromPos.y, z: fromPos.z },
      { x: marked.x, y: marked.y, z: marked.z },
      marked.radius,
      PLAYER_RADIUS,
      marked.yaw
    );

    // Stage 2 — Arrival: snap cleanly behind the enemy's back and kick off the 3-hit Shadow Execution Combo!
    this.px = dest.x;
    this.py = dest.y;
    this.pz = dest.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = true;
    this.playerYaw = Math.atan2(-(marked.x - this.px), -(marked.z - this.pz));
    this.blinkCamTargetYaw = this.playerYaw;
    this.blinkCamAlignTimer = 0.28;

    this.vfx.spawnBlinkTransition(fromPos.x, fromPos.y, fromPos.z, this.px, this.py, this.pz);
    this.vfx.spawnBlinkArrival(this.px, this.py, this.pz, this.playerYaw);
    this.vfx.spawnPiercingLance(this.px, this.py, this.pz, this.playerYaw, DARK_MYTHIC_INT.spectralCyanBright, 1.35);
    this.audio.playShadowBlinkArrival({ x: this.px, y: this.py + 1.1, z: this.pz });

    const comboState = createShadowBlinkComboState(marked.id, this.stats.shadowBlinks);
    this.activeBlinkCombo = comboState;
    const initialStep = stepShadowBlinkCombo(comboState, 0);
    for (const stage of initialStep.triggeredStages) {
      this.executeShadowBlinkComboStage(stage, comboState);
    }
    this.emitHudSnapshot();
  }

  private executeShadowBlinkComboStage(
    stage: ShadowBlinkComboStage,
    combo: ShadowBlinkComboState
  ): void {
    const target = this.enemies.find((e) => e.id === combo.targetId && e.aiState !== 'dead') ?? null;

    // Keep protagonist locked cleanly behind / facing the target across all 3 flurry strikes
    if (target) {
      const dx = target.x - this.px;
      const dz = target.z - this.pz;
      const dist = Math.hypot(dx, dz);
      const idealStandOff = target.radius + PLAYER_RADIUS + 0.65;
      if (stage.index > 1 && dist > idealStandOff + 0.45 && dist < 4.8) {
        const pullDest = findSafeBlinkDestination(
          { x: this.px, y: this.py, z: this.pz },
          { x: target.x, y: target.y, z: target.z },
          target.radius,
          PLAYER_RADIUS,
          target.yaw
        );
        this.px = pullDest.x;
        this.py = pullDest.y;
        this.pz = pullDest.z;
      }
      this.playerYaw = Math.atan2(-(target.x - this.px), -(target.z - this.pz));
    }

    this.specialAnimClip = 'BlinkArrive';
    this.specialAnimTimer = Math.max(this.specialAnimTimer, stage.durationSec + 0.04);
    this.playerRig.playClip(stage.clipName, 0.025, stage.index === 1 ? 1.18 : 1.12, true, true);
    this.playerRig.triggerChoreography(stage.choreoId, stage.durationSec);

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const fxX = target ? target.x : this.px + fwdX * 1.4;
    const fxY = target ? target.y : this.py;
    const fxZ = target ? target.z : this.pz + fwdZ * 1.4;

    // Escalating 3-stage Shadow Assassination VFX + audio choreography
    if (stage.index === 1) {
      this.vfx.spawnComboSlash(this.px, this.py, this.pz, this.playerYaw, 1, true);
      this.vfx.spawnBurst(fxX, fxY + 1.15, fxZ, 12, DARK_MYTHIC_INT.spectralCyanBright, 5.2, 0.78, -4);
      this.audio.playDaggerSwing(1, true);
    } else if (stage.index === 2) {
      this.vfx.spawnComboSlash(this.px, this.py, this.pz, this.playerYaw, 2, false);
      this.vfx.spawnSlashArc(this.px, this.py, this.pz, this.playerYaw, 2, 0xa855f7);
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.0, 0xa855f7, 0.28, true);
      this.vfx.spawnBurst(fxX, fxY + 1.2, fxZ, 16, 0xa855f7, 6.2, 0.86, -4);
      this.audio.playDaggerSwing(2, false);
    } else {
      this.vfx.spawnComboSlash(this.px, this.py, this.pz, this.playerYaw, 3, false);
      this.vfx.spawnSlashArc(this.px, this.py, this.pz, this.playerYaw, 3, 0xf43f5e);
      this.vfx.spawnShockwaveRing(fxX, fxY, fxZ, 3.9, DARK_MYTHIC_INT.spectralCyanBright, 0.36, true);
      this.vfx.spawnGroundSigilBurst(fxX, fxY, fxZ, 3.8, 0xf43f5e, DARK_MYTHIC_INT.spectralCyan, 0.38);
      this.vfx.spawnBurst(fxX, fxY + 1.25, fxZ, 24, DARK_MYTHIC_INT.spectralCyanBright, 7.6, 0.96, -5);
      this.audio.playDaggerSwing(3, false);
      this.applyDirectionalCameraImpulse(fwdX, fwdZ, 0.14, 0.12);
    }

    const hitKey = `blink_${combo.blinkSeq}_s${stage.index}`;
    const struckIds = new Set<string>();

    if (target) {
      struckIds.add(target.id);
      this.combat.comboCount += 1;
      this.combat.comboDisplayTimer = 3.2;
      this.damageEnemy(
        target,
        stage.damage,
        stage.knockback,
        stage.hitstop,
        stage.shake,
        stage.index === 2 ? 0xa855f7 : DARK_MYTHIC_INT.spectralCyanBright,
        {
          kind: 'blink',
          poiseDamage: stage.poiseDamage,
          hitKey,
          blinkConsumeMark: stage.consumesMark,
          popupLabelOverride: stage.consumesMark ? undefined : stage.popupTag,
        }
      );
    }

    // Stages 2 (Phantom Cyclone) and 3 (Umbral X-Detonation) cleave adjacent foes around the target!
    if (stage.index >= 2) {
      const cleaveDmg = Math.round(stage.damage * 0.65);
      for (const other of this.enemies) {
        if (struckIds.has(other.id) || other.aiState === 'dead' || other.aiState === 'dormant') continue;
        if (Math.hypot(other.x - fxX, other.z - fxZ) <= stage.cleaveRadius + other.radius) {
          this.combat.comboCount += 1;
          this.combat.comboDisplayTimer = 3.2;
          this.damageEnemy(
            other,
            cleaveDmg,
            stage.knockback * 0.75,
            stage.hitstop * 0.5,
            stage.shake * 0.45,
            stage.index === 2 ? 0xa855f7 : DARK_MYTHIC_INT.spectralCyan,
            {
              kind: 'blink',
              poiseDamage: Math.round(stage.poiseDamage * 0.65),
              hitKey: `${hitKey}_cleave`,
              blinkConsumeMark: false,
            }
          );
        }
      }
    }

    this.emitHudSnapshot();
  }

  private fireMageArcaneBolt(): void {
    this.combat.mageBoltCooldown = COMBAT_CONSTANTS.mageBoltCooldown;
    const target = this.findNearestEnemyInFront(26, 0.4);
    const aimDir = new THREE.Vector3();

    if (target) {
      aimDir.set(target.x - this.px, target.y + 1.25 - (this.py + 1.35), target.z - this.pz).normalize();
      this.playerYaw = Math.atan2(-aimDir.x, -aimDir.z);
    } else {
      this.camera.getWorldDirection(aimDir);
      aimDir.y = THREE.MathUtils.clamp(aimDir.y, -0.3, 0.3);
      aimDir.normalize();
      this.playerYaw = Math.atan2(-aimDir.x, -aimDir.z);
    }

    // Play casting hand-thrust animation first and synchronize bolt release to animated casting hand
    this.specialAnimClip = 'MageCast';
    this.specialAnimTimer = 0.2;
    this.playerRig.playClip('MageCast', 0.05, 1.05, true, true);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.updateMatrixWorld(true);

    const handPos = this.playerRig.getLeftHandWorldPos(this._v1);
    const startX = handPos.x + aimDir.x * 0.28;
    const startY = Math.max(this.py + 0.9, handPos.y + 0.06);
    const startZ = handPos.z + aimDir.z * 0.28;

    const mesh = new THREE.Mesh(this.mageBoltGeo, this.mageBoltMat);
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);

    this.projectiles.push({
      owner: 'player',
      kind: 'mage_bolt',
      x: startX,
      y: startY,
      z: startZ,
      vx: aimDir.x * COMBAT_CONSTANTS.mageBoltSpeed,
      vy: aimDir.y * COMBAT_CONSTANTS.mageBoltSpeed,
      vz: aimDir.z * COMBAT_CONSTANTS.mageBoltSpeed,
      age: 0,
      maxAge: 1.5,
      damage: COMBAT_CONSTANTS.mageBoltDamage,
      radius: 0.35,
      homingTargetId: target ? target.id : null,
      mesh,
    });

    this.audio.playMageBoltCast();
    this.vfx.spawnBurst(startX, startY, startZ, 6, DARK_MYTHIC_INT.voidViolet, 3.2, 0.72, 0);
  }

  private castMageVoidNova(): void {
    this.combat.novaCooldown = COMBAT_CONSTANTS.mageNovaCooldown;
    this.specialAnimClip = 'MageNova';
    this.specialAnimTimer = 0.36;
    this.playerRig.playClip('MageNova', 0.05, 1.0, true, true);
    this.audio.playMageNovaDetonate({ x: this.px, y: this.py + 1.0, z: this.pz });
    this.vfx.spawnShockwaveRing(
      this.px,
      this.py,
      this.pz,
      COMBAT_CONSTANTS.mageNovaRadius,
      DARK_MYTHIC_INT.voidViolet,
      0.42,
      true
    );
    this.vfx.spawnBurst(this.px, this.py + 1.0, this.pz, 16, DARK_MYTHIC_INT.voidVioletBright, 6.8, 0.9, -3);
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.35);
    this.camImpulseY += 0.16;

    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      const dist = Math.hypot(enemy.x - this.px, enemy.z - this.pz);
      if (dist <= COMBAT_CONSTANTS.mageNovaRadius + enemy.radius) {
        this.damageEnemy(enemy, COMBAT_CONSTANTS.mageNovaDamage, 7.5, 0.05, 0.24, DARK_MYTHIC_INT.voidVioletBright, {
          kind: 'nova',
        });
      }
    }

    // Void Nova also attunes any unactivated Ancient Seal within blast radius
    if (this.encounterMode === 'main') {
      for (const seal of ANCIENT_SEALS) {
        if (this.adventure.activatedSeals[seal.id]) continue;
        const dist = Math.hypot(seal.position.x - this.px, seal.position.z - this.pz);
        if (dist <= COMBAT_CONSTANTS.mageNovaRadius + seal.strikeRadius) {
          this.handleSealActivated(seal.id);
        }
      }
    }
  }

  private castMagePhaseVeil(): void {
    this.combat.veilCooldown = COMBAT_CONSTANTS.mageVeilCooldown;
    this.combat.veilActiveTimer = COMBAT_CONSTANTS.mageVeilDuration;
    this.specialAnimClip = 'MageVeil';
    this.specialAnimTimer = 0.28;
    this.playerRig.playClip('MageVeil', 0.06, 1.0, true, true);
    this.audio.playMageVeilCast();
    this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.4, DARK_MYTHIC_INT.voidVioletBright, 0.36, true);
    this.vfx.spawnBurst(this.px, this.py + 1.1, this.pz, 12, DARK_MYTHIC_INT.voidVioletBright, 4.4, 0.82, -1);

    // Repel close enemies slightly
    for (const enemy of this.enemies) {
      if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.2 && dist > 0.01) {
        enemy.vx += (dx / dist) * 7.5;
        enemy.vz += (dz / dist) * 7.5;
      }
    }
  }

  private applyDirectionalCameraImpulse(dirX: number, dirZ: number, strength: number, lift = 0): void {
    this.camImpulseX = THREE.MathUtils.clamp(this.camImpulseX + dirX * strength, -0.45, 0.45);
    this.camImpulseZ = THREE.MathUtils.clamp(this.camImpulseZ + dirZ * strength, -0.45, 0.45);
    this.camImpulseY = THREE.MathUtils.clamp(this.camImpulseY + lift, -0.25, 0.25);
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    knockback: number,
    hitstop: number,
    shake: number,
    sparkHex: number,
    hitSource:
      | { kind: 'dagger'; step: 1 | 2 | 3; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'phase_blade'; step: 1 | 2 | 3; poiseDamage?: number; hitKey?: string; recursionDepth?: number; popupLabelOverride?: string }
      | { kind: 'resonance_staff'; step: 1 | 2 | 3; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'greatsword'; step: 1 | 2 | 3; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'rift_scythe'; step: 1 | 2 | 3; poiseDamage?: number; hitKey?: string; recursionDepth?: number; popupLabelOverride?: string }
      | { kind: 'void_bow'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'void_reaper'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'crossfire'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'nullshot'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'event_horizon'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'fracture_consume'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'entropy_dot'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'special_fan'; poiseDamage?: number; hitKey?: string; recursionDepth?: number; popupLabelOverride?: string }
      | { kind: 'rupture'; poiseDamage?: number; hitKey?: string; recursionDepth?: number; popupLabelOverride?: string }
      | { kind: 'mage_bolt'; hitKey?: string; recursionDepth?: number }
      | {
          kind: 'blink';
          poiseDamage?: number;
          hitKey?: string;
          recursionDepth?: number;
          blinkConsumeMark?: boolean;
          popupLabelOverride?: string;
        }
      | { kind: 'nova'; poiseDamage?: number; hitKey?: string; recursionDepth?: number; popupLabelOverride?: string }
      | { kind: 'hades_cast'; hitKey?: string; recursionDepth?: number }
      | { kind: 'hades_call'; poiseDamage?: number; hitKey?: string; recursionDepth?: number }
      | { kind: 'generic'; hitKey?: string; recursionDepth?: number } = { kind: 'generic' }
  ): void {
    if (enemy.aiState === 'dead') return;
    const recursionDepth = hitSource.recursionDepth ?? 0;

    // Secondary per-enemy hit-source dedupe guard (prevents accidental double-registration on same swing/cast)
    const hitKey = hitSource.hitKey;
    if (hitKey && enemy.lastHitKey === hitKey && this.elapsed - enemy.lastHitTime < 0.08) {
      return;
    }
    if (hitKey) {
      enemy.lastHitKey = hitKey;
      enemy.lastHitTime = this.elapsed;
    }

    // Apply Permanent Lethal Resonance cleanly ONCE to weapon attacks based on active weapon definition
    // (primary combo/fire, dash-strike/crossfire, special), followed by temporary Boon & Corruption multipliers.
    const activeWeaponDef = getWeaponDefinition(this.combat.weapon);
    const permCompat = activeWeaponDef.permanentModCompatibility;
    const isMeleePrimaryHit =
      hitSource.kind === 'dagger' ||
      hitSource.kind === 'phase_blade' ||
      hitSource.kind === 'resonance_staff' ||
      hitSource.kind === 'greatsword' ||
      hitSource.kind === 'rift_scythe';
    const isWeaponPrimaryHit =
      isMeleePrimaryHit || hitSource.kind === 'void_reaper' || hitSource.kind === 'void_bow';
    const isWeaponDashHit =
      (isMeleePrimaryHit && this.currentSwingIsDashStrike) || hitSource.kind === 'crossfire';
    const isWeaponSpecialHit =
      hitSource.kind === 'special_fan' ||
      hitSource.kind === 'rupture' ||
      hitSource.kind === 'nullshot' ||
      hitSource.kind === 'event_horizon';
    const eligibleForLethalResonance =
      (isWeaponDashHit && permCompat.lethalResonanceAppliesToDashStrike) ||
      (isWeaponPrimaryHit && !isWeaponDashHit && permCompat.lethalResonanceAppliesToPrimary) ||
      (isWeaponSpecialHit && permCompat.lethalResonanceAppliesToSpecial);
    let finalAmount = eligibleForLethalResonance
      ? computeEffectiveWeaponBaseDamage(amount, this.permanentMods)
      : amount;

    // M9.4 Temporary Run-Only Corruption weapon damage bonus
    if (
      this.encounterMode === 'anomaly_run' &&
      (isWeaponPrimaryHit || isWeaponDashHit || isWeaponSpecialHit)
    ) {
      finalAmount *= this.corruptionMods.weaponDamageMult;
    }

    const aspectMods = this.getActiveAspectMods();
    const artifactEffects = this.getActiveArtifactEffects();
    let isDashStrikeHit = false;
    let isCritHit = false;
    if (isWeaponPrimaryHit || hitSource.kind === 'crossfire') {
      finalAmount *= this.boonMods.comboDamageMult * aspectMods.primaryDamageMult;
      if (isMeleePrimaryHit && hitSource.step === 3) {
        finalAmount *= this.boonMods.finisherDamageMult;
      }
      if (isWeaponDashHit) {
        finalAmount *=
          (this.boonMods.dashStrikeBonusMult + artifactEffects.dashStrikeBonus) *
          aspectMods.dashStrikeDamageMult;
        isDashStrikeHit = true;
      }
    }
    if (this.killSurgeTimer > 0 && this.boonMods.killSurgeDamageBonus > 0 && hitSource.kind !== 'entropy_dot') {
      finalAmount *= 1 + this.boonMods.killSurgeDamageBonus;
    }
    if (this.kineticReboundReady && this.boonMods.perfectDashCounterBonus > 0 && hitSource.kind !== 'entropy_dot') {
      finalAmount *= 1 + this.boonMods.perfectDashCounterBonus;
      this.kineticReboundReady = false;
    }
    if (this.zeroLatencyEmpoweredHits > 0 && hitSource.kind !== 'entropy_dot') {
      finalAmount *= 1.45;
      this.zeroLatencyEmpoweredHits -= 1;
    }
    if (this.combat.markedEnemyId === enemy.id && this.boonMods.markedTargetDamageMult > 1) {
      finalAmount *= this.boonMods.markedTargetDamageMult;
    }
    // Authentic Hades Boiling Blood: enemies with lodged Cast crystals take +35% / +45% / +55% damage!
    if (hitSource.kind !== 'hades_cast' && hitSource.kind !== 'entropy_dot') {
      const boilingBloodMult = getBoilingBloodMultiplier(this.hadesSkills, enemy.id);
      if (boilingBloodMult > 1.0) {
        finalAmount *= boilingBloodMult;
      }
    }
    const heatCritBonus =
      this.combat.weapon === 'void_reapers' &&
      this.weaponHeat.heat / VOID_REAPERS_HEAT_CONFIG.maxHeat >= 0.5
        ? aspectMods.highHeatCritBonus
        : 0;
    const effectiveCritChance = Math.min(
      0.85,
      this.boonMods.critChance + aspectMods.critChanceBonus + heatCritBonus
    );
    const guaranteedCallCrit =
      this.hadesSkills.callActive &&
      this.hadesSkills.callIsGreater &&
      hitSource.kind !== 'entropy_dot';
    if (
      guaranteedCallCrit ||
      (this.encounterMode === 'anomaly_run' &&
        hitSource.kind !== 'entropy_dot' &&
        Math.random() < effectiveCritChance)
    ) {
      finalAmount *= Math.max(1.5, this.boonMods.critMultiplier);
      isCritHit = true;
    }

    // Hades Signature Backstab (+50% damage when striking an enemy from behind!)
    const localHit = computeLocalHitDirection(enemy.yaw, enemy.x, enemy.z, this.px, this.pz);
    const backstabEligible =
      hitSource.kind !== 'entropy_dot' &&
      hitSource.kind !== 'event_horizon' &&
      hitSource.kind !== 'generic';
    const backstabEval = evaluateBackstab(localHit.frontBack, { eligible: backstabEligible });
    const isBackstabHit = backstabEval.isBackstab;
    if (isBackstabHit) {
      finalAmount *= backstabEval.damageMultiplier;
    }

    // M9.2 Bulwark directional frontal shield mitigation (bypassed by flank/back, stagger, Nullshot, Event Horizon, DoT)
    let shieldMitigated = false;
    if (enemy.variant === 'bulwark') {
      const bypassShield =
        hitSource.kind === 'nullshot' ||
        hitSource.kind === 'event_horizon' ||
        hitSource.kind === 'entropy_dot' ||
        hitSource.kind === 'fracture_consume';
      const shieldEval = evaluateDirectionalShieldMultiplier(
        enemy.variant,
        enemy.yaw,
        enemy.x,
        enemy.z,
        this.px,
        this.pz,
        enemy.aiState === 'stagger',
        bypassShield
      );
      if (shieldEval.blockedFront) {
        shieldMitigated = true;
        finalAmount *= shieldEval.multiplier;
        this.audio.playShieldDeflect({ x: enemy.x, y: enemy.y + 1.25, z: enemy.z });
      }
    }

    // M9.2 Conduit protective ally link (capped <= 30% DR, breaks when Conduit is dead/staggered)
    if (enemy.variant !== 'conduit') {
      const conduitCandidates = this.enemies
        .filter((other) => other.variant === 'conduit')
        .map((c) => ({
          id: c.id,
          variant: c.variant,
          x: c.x,
          z: c.z,
          alive: c.aiState !== 'dead',
          staggered: c.aiState === 'stagger',
        }));
      const conduitEval = evaluateConduitProtection(
        {
          id: enemy.id,
          variant: enemy.variant,
          x: enemy.x,
          z: enemy.z,
          alive: true,
          staggered: enemy.aiState === 'stagger',
        },
        conduitCandidates
      );
      if (conduitEval.linked) {
        finalAmount *= conduitEval.incomingDamageMultiplier;
      }
    }

    // Consume Spectral Mark on Combo Step 3 Finisher or Shadow Blink Arrival for crisp bonus detonation!
    let markConsumed = false;
    let fractureConsumedStacks = 0;
    let bonusPoise = 0;
    if (
      (hitSource.kind === 'dagger' && hitSource.step === 3) ||
      (hitSource.kind === 'blink' && hitSource.blinkConsumeMark !== false)
    ) {
      const markRes = consumeSpectralMark(this.combat, enemy.id);
      if (markRes.consumed) {
        markConsumed = true;
        finalAmount += markRes.bonusDamage * this.boonMods.markDetonateMult;
        bonusPoise = markRes.bonusPoise;
        this.vfx.spawnMarkDetonation(enemy.x, enemy.y, enemy.z);
        this.audio.playMarkApplied({ x: enemy.x, y: enemy.y + 1.35, z: enemy.z });
        this.emitCombatHook({
          type: 'mark_consumed',
          enemyId: enemy.id,
          source: hitSource.kind === 'blink' ? 'blink' : 'finisher',
          bonusDamage: Math.round(markRes.bonusDamage * this.boonMods.markDetonateMult),
        });

        // Fracture Shockwave Boon: AoE damage blast on Mark Detonation (recursion guarded!)
        if (this.boonMods.markAoeDamage > 0 && recursionDepth < MAX_BOON_TRIGGER_RECURSION_DEPTH) {
          this.vfx.spawnShockwaveRing(
            enemy.x,
            enemy.y,
            enemy.z,
            this.boonMods.markAoeRadius,
            DARK_MYTHIC_INT.voidVioletBright,
            0.44,
            true
          );
          for (const other of this.enemies) {
            if (other.id === enemy.id || other.aiState === 'dead' || other.aiState === 'dormant') continue;
            if (Math.hypot(other.x - enemy.x, other.z - enemy.z) <= this.boonMods.markAoeRadius + other.radius) {
              this.damageEnemy(
                other,
                this.boonMods.markAoeDamage,
                3.2,
                0.02,
                0.12,
                DARK_MYTHIC_INT.voidVioletBright,
                {
                  kind: 'generic',
                  hitKey: `mark_aoe_${this.stats.shadowBlinks}_${this.swingSeq}`,
                  recursionDepth: recursionDepth + 1,
                }
              );
            }
          }
        }
      }
    }

    // Rift Scythe & Resonance Staff Fracture Marks (isolated from Spectral Marks):
    // Steps 1 & 2 apply Fracture Marks; Step 3 or Dash-Strike consumes them for shatter burst!
    if (hitSource.kind === 'rift_scythe' || hitSource.kind === 'resonance_staff') {
      if (hitSource.step === 3 || isDashStrikeHit) {
        const consumed = consumeFractureMarks(this.fractureMarks, enemy.id, RIFT_SCYTHE_FRACTURE_CONFIG);
        if (consumed.consumedStacks > 0) {
          fractureConsumedStacks = consumed.consumedStacks;
          finalAmount +=
            consumed.bonusDamage *
            this.boonMods.fractureConsumeDamageMult *
            aspectMods.bonusFractureConsumeMult;
          bonusPoise += consumed.bonusPoise;
          if (aspectMods.markDetonateHorizonRefund > 0) {
            this.combat.specialCooldown = Math.max(
              0,
              this.combat.specialCooldown - aspectMods.markDetonateHorizonRefund
            );
          }
          this.vfx.spawnFractureShatter(enemy.x, enemy.y, enemy.z, consumed.consumedStacks);
          this.audio.playFractureShatter({ x: enemy.x, y: enemy.y + 1.2, z: enemy.z });
        }
      } else {
        applyFractureMark(
          this.fractureMarks,
          enemy.id,
          1,
          RIFT_SCYTHE_FRACTURE_CONFIG,
          this.boonMods.extraMarkDurationSec,
          this.boonMods.extraFractureMaxStacks
        );
      }
    }

    // M9.3 Entropy Boon DoT application (cooldown + recursion guarded)
    if (
      this.boonMods.entropyDps > 0 &&
      hitSource.kind !== 'entropy_dot' &&
      recursionDepth < MAX_BOON_TRIGGER_RECURSION_DEPTH
    ) {
      const wasDecaying = enemy.entropyRemaining > 0.05;
      enemy.entropyDps = Math.max(enemy.entropyDps, this.boonMods.entropyDps);
      enemy.entropyRemaining = Math.max(enemy.entropyRemaining, 3.5);
      // Legendary Entropy Meltdown: hitting a decaying enemy triggers an eruption burst (1.1s ICD)
      if (
        wasDecaying &&
        this.boonMods.legendaryEntropyEruptionDamage > 0 &&
        !this.boonTriggerCooldowns.has(`meltdown_${enemy.id}`)
      ) {
        this.boonTriggerCooldowns.set(`meltdown_${enemy.id}`, 1.1);
        finalAmount += this.boonMods.legendaryEntropyEruptionDamage;
        this.vfx.spawnShockwaveRing(enemy.x, enemy.y, enemy.z, 3.2, 0x34d399, 0.38, true);
      }
    }

    // Legendary Fracture Executioner: execute non-bosses below threshold on Crit or Mark Detonate (+55% vs bosses)
    if (
      this.boonMods.legendaryCritExecuteThreshold > 0 &&
      (isCritHit || markConsumed || fractureConsumedStacks > 0) &&
      enemy.hp / Math.max(1, enemy.maxHp) <= this.boonMods.legendaryCritExecuteThreshold
    ) {
      if (isBossVariant(enemy.variant)) {
        finalAmount *= Math.max(1.35, this.boonMods.legendaryCritBossBonusMult);
      } else {
        finalAmount = Math.max(finalAmount, enemy.hp + 1);
      }
    }

    finalAmount = Math.max(1, Math.round(finalAmount));
    enemy.hp = Math.max(0, enemy.hp - finalAmount);
    enemy.hitFlash = 1.0;
    this.stats.damageDealt += finalAmount;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combat.comboCount);
    this.hitMarkerTimer = 0.22;

    // Phase Blade (F) Chrono Iaido: every strike records a Spatial Rift Cut stack for simultaneous delayed detonation!
    if (this.activeChronoIaido && hitSource.kind !== 'hades_call' && recursionDepth === 0) {
      const stacks = recordChronoIaidoCut(this.activeChronoIaido, enemy.id, 1);
      if (stacks > 0) {
        this.vfx.spawnSlashArc(enemy.x, enemy.y + 0.2, enemy.z, stacks * 0.9, 1, 0xe879f9);
      }
    }

    // Rift Scythe (F) Reaper's Mark: propagate 45% of all damage dealt across every other tethered enemy!
    if (this.activeReapersMark && recursionDepth === 0 && hitSource.kind !== 'entropy_dot') {
      const shared = computeSharedTetherDamage(this.activeReapersMark, enemy.id, finalAmount);
      if (shared.sharedDamage > 0 && shared.targetIds.length > 0) {
        for (const linkedId of shared.targetIds) {
          const linked = this.enemies.find((e) => e.id === linkedId && e.aiState !== 'dead');
          if (!linked) continue;
          this.vfx.spawnNullshotBeam(enemy.x, enemy.y + 1.2, enemy.z, linked.x, linked.y + 1.2, linked.z, 0x2dd4bf);
          this.damageEnemy(linked, shared.sharedDamage, 0, 0, 0.04, 0x2dd4bf, {
            kind: 'hades_call',
            hitKey: `tether_share_${this.activeReapersMark.castSeq}_${Math.round(this.elapsed * 20)}_${linked.id}`,
            recursionDepth: recursionDepth + 1,
          });
        }
      }
    }

    if (
      hitSource.kind === 'dagger' ||
      hitSource.kind === 'phase_blade' ||
      hitSource.kind === 'resonance_staff' ||
      hitSource.kind === 'greatsword' ||
      hitSource.kind === 'rift_scythe'
    ) {
      this.emitCombatHook({
        type: 'basic_hit',
        step: hitSource.step,
        enemyId: enemy.id,
        damage: finalAmount,
        markConsumed: markConsumed || fractureConsumedStacks > 0,
      });
    } else if (hitSource.kind === 'blink') {
      this.emitCombatHook({
        type: 'shadow_blink',
        targetId: enemy.id,
        markConsumed,
      });
    }

    // Compute strike direction before spawning floating damage popup so numbers fan out cleanly
    const dx = enemy.x - this.px;
    const dz = enemy.z - this.pz;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;

    // Floating world-space hit confirmation number with kinetic fan-out & hit classification
    const isLethalHit = enemy.hp <= 0;
    const popupSpec = classifyDamagePopup(hitSource, markConsumed || fractureConsumedStacks > 0, isLethalHit);
    const blinkPopupOverride =
      !markConsumed && !isLethalHit && 'popupLabelOverride' in hitSource
        ? hitSource.popupLabelOverride
        : undefined;
    const popupLabel =
      shieldMitigated
        ? 'SHIELDED'
        : fractureConsumedStacks > 0
        ? `FRACTURE ×${fractureConsumedStacks}`
        : markConsumed
        ? popupSpec.label
        : blinkPopupOverride
        ? isBackstabHit
          ? `${blinkPopupOverride} · BACKSTAB!`
          : blinkPopupOverride
        : isBackstabHit
        ? 'BACKSTAB!'
        : popupSpec.label ?? (isCritHit ? 'CRIT!' : isDashStrikeHit ? 'DASH-STRIKE' : undefined);
    this.spawnDamagePopup(
      enemy.x,
      enemy.y + (isBossVariant(enemy.variant) ? 2.58 : 2.05),
      enemy.z,
      finalAmount,
      (isCritHit || isBackstabHit) && popupSpec.kind === 'normal' ? 'finisher' : popupSpec.kind,
      popupLabel,
      isLethalHit,
      nx,
      nz
    );

    // Alert a patrolling enemy immediately if struck from range
    if (enemy.aiState === 'patrol' || enemy.aiState === 'dormant') {
      enemy.aiState = 'alert';
      enemy.stateTimer = 0;
      enemy.stateDuration = ENEMY_COMBAT_TUNING.alertDuration[enemy.variant];
      if (this.encounterMode === 'main' && enemy.encounterId && !this.adventure.triggeredEncounters[enemy.encounterId]) {
        this.adventure.triggeredEncounters[enemy.encounterId] = true;
        const spec = ADVENTURE_ENCOUNTERS[enemy.encounterId];
        this.showBanner(spec.bannerTitle, spec.bannerSubtitle, 3.0);
      }
    }

    const kbScale =
      isBossVariant(enemy.variant)
        ? 0.56
        : enemy.variant === 'warden'
        ? 0.72
        : isFlankerVariant(enemy.variant)
        ? 1.2
        : isCasterVariant(enemy.variant)
        ? 1.32
        : 1.0;
    const appliedKb = knockback * kbScale * (isBackstabHit ? 1.22 : 1.0);
    if (appliedKb > 0.5) {
      enemy.vx = nx * appliedKb;
      enemy.vz = nz * appliedKb;
      enemy.knockbackTimer = Math.max(enemy.knockbackTimer, Math.min(0.42, 0.14 + appliedKb * 0.024));
    }

    // Directional hit reaction lean away from strike direction
    const heavyHit =
      finalAmount >= 28 ||
      markConsumed ||
      isCritHit ||
      isBackstabHit ||
      hitSource.kind === 'blink' ||
      hitSource.kind === 'nova';
    enemy.rig.triggerDirectionalHit(localHit.frontBack, localHit.leftRight, heavyHit);

    // Track repeated attacks from behind (never interrupts recovery punishes; triggers smart reposition after!)
    if (localHit.frontBack < -0.25 && enemy.aiState !== 'recover' && enemy.aiState !== 'stagger') {
      enemy.behindPressure = Math.min(
        2.0,
        enemy.behindPressure + ENEMY_COMBAT_TUNING.behindPressure.gainPerBackHit
      );
    }

    const hitPos = { x: enemy.x, y: enemy.y + 1.25, z: enemy.z };
    if (isBackstabHit) {
      this.vfx.spawnBurst(hitPos.x, hitPos.y, hitPos.z, 12, 0xfbbf24, 6.2, 0.86, -8);
    }
    if (hitSource.kind === 'dagger' || hitSource.kind === 'phase_blade') {
      this.vfx.spawnMeleeImpact(hitPos.x, hitPos.y, hitPos.z, nx, nz, hitSource.step === 3 || isCritHit || isBackstabHit);
    } else if (hitSource.kind === 'greatsword' || hitSource.kind === 'resonance_staff') {
      const isHeavySwing = hitSource.step === 3 || isCritHit || isDashStrikeHit || isBackstabHit;
      this.vfx.spawnMeleeImpact(hitPos.x, hitPos.y, hitPos.z, nx, nz, isHeavySwing);
      if (isHeavySwing) {
        this.vfx.spawnBurst(hitPos.x, hitPos.y, hitPos.z, 18, sparkHex, 6.8, 0.92, -9.5);
      }
    } else if (hitSource.kind === 'rupture') {
      this.vfx.spawnMeleeImpact(hitPos.x, hitPos.y, hitPos.z, nx, nz, true);
      this.vfx.spawnBurst(hitPos.x, hitPos.y, hitPos.z, 22, sparkHex, 7.6, 0.96, -8.5);
    } else if (hitSource.kind === 'blink') {
      if (!markConsumed) {
        this.vfx.spawnMeleeImpact(hitPos.x, hitPos.y, hitPos.z, nx, nz, true);
      }
    } else if (hitSource.kind !== 'special_fan') {
      this.vfx.spawnBurst(hitPos.x, hitPos.y, hitPos.z, heavyHit ? 16 : 9, sparkHex, 5.8, 0.88, -9);
    }
    const effectiveHitstop = markConsumed
      ? Math.max(hitstop, 0.062)
      : isBackstabHit
      ? Math.max(hitstop, 0.044)
      : hitstop;
    this.hitstopTimer = Math.max(this.hitstopTimer, effectiveHitstop);
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + shake);

    if (heavyHit) {
      this.applyDirectionalCameraImpulse(nx, nz, hitSource.kind === 'blink' ? 0.24 : 0.18, 0.035);
    }

    // Charge Hades 4-Segment Call Gauge on non-Call combat hits & kills!
    if (hitSource.kind !== 'hades_call' && hitSource.kind !== 'entropy_dot') {
      addCallGaugeFromCombat(this.hadesSkills, {
        isHeavyHit: heavyHit || hitSource.kind === 'hades_cast',
        isKill: isLethalHit,
      });
    }

    // Track Tutorial Lobby primary hits & total damage dealt
    if (this.tutorialState) {
      const isPrimaryKind =
        hitSource.kind === 'dagger' ||
        hitSource.kind === 'phase_blade' ||
        hitSource.kind === 'greatsword' ||
        hitSource.kind === 'void_reaper' ||
        hitSource.kind === 'void_bow' ||
        hitSource.kind === 'rift_scythe' ||
        hitSource.kind === 'resonance_staff' ||
        hitSource.kind === 'mage_bolt';
      if (isPrimaryKind) {
        recordTutorialEvent(this.tutorialState, { type: 'primary_hit', damage: finalAmount });
      } else {
        recordTutorialEvent(this.tutorialState, { type: 'damage', amount: finalAmount });
      }
    }

    if (enemy.hp <= 0) {
      enemy.aiState = 'dead';
      enemy.activeAttack = null;
      enemy.attackStepIndex = 0;
      enemy.stateTimer = 0;
      enemy.stateDuration = 1.35;
      clearEnemyFractureMark(this.fractureMarks, enemy.id);
      releaseLodgedCrystalsOnEnemyDeath(this.hadesSkills, enemy.id, enemy.x, enemy.y, enemy.z);
      this.tokenPool.release(enemy.id);
      this.stats.kills += 1;
      if (this.encounterMode === 'tutorial_lobby' && this.tutorialState) {
        recordTutorialEvent(this.tutorialState, { type: 'dummy_defeated', dummyId: enemy.id });
      }
      if (this.encounterMode === 'anomaly_run') {
        const recorded = this.profileService.recordEnemyDefeated(
          this.activeOfficialRunId,
          enemy.id,
          enemy.variant,
          isBossVariant(enemy.variant),
          this.stats.elapsedSeconds
        );
        if (recorded) {
          const rewardEvt = this.profileService.getLastRewardEvent();
          if (rewardEvt && rewardEvt.delta > 0) {
            this.triggerResidueGainFeedback(rewardEvt.kind, rewardEvt.delta);
          }
        }
        this.anomalyRun.shards += isBossVariant(enemy.variant)
          ? 45
          : enemy.variant === 'warden' || enemy.variant === 'bulwark'
          ? 10
          : 5;
        if (this.boonMods.healOnKill > 0) {
          this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + this.boonMods.healOnKill);
          this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
        }
        if (this.boonMods.killSurgeDamageBonus > 0) {
          this.killSurgeTimer = 4.0;
        }
      }

      const reward = onEnemyEliminated(this.combat, enemy.id, markConsumed);
      if (reward.blinkRefreshed) {
        this.stats.markedKills += 1;
        this.audio.playBlinkRefresh();
        this.vfx.spawnBlinkResetConfirm(this.px, this.py, this.pz);
      }
      this.audio.playEnemyDeath(hitPos);
      const deathColor =
        enemy.variant === 'fractured_boss' || enemy.variant === 'fractured' || enemy.variant === 'hollow'
          ? DARK_MYTHIC_INT.spectralCyan
          : enemy.variant === 'warden' || enemy.variant === 'exemplar' || enemy.variant === 'devourer'
          ? DARK_MYTHIC_INT.dangerCoral
          : enemy.variant === 'void_acolyte' || enemy.variant === 'conduit' || enemy.variant === 'architect'
          ? DARK_MYTHIC_INT.voidViolet
          : DARK_MYTHIC_INT.emberGold;
      this.vfx.spawnBurst(enemy.x, enemy.y + 1.1, enemy.z, 20, deathColor, 6.8, 1.05, -11);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.072);
      this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.4);
      this.applyDirectionalCameraImpulse(nx, nz, 0.22, 0.05);
      this.emitHudSnapshot();
    } else {
      if (hitSource.kind === 'dagger' || hitSource.kind === 'phase_blade') {
        this.audio.playDaggerHit(hitSource.step, hitPos);
      } else if (hitSource.kind === 'greatsword' || hitSource.kind === 'resonance_staff') {
        this.audio.playGreatswordHit(hitSource.step, hitPos);
      } else if (hitSource.kind === 'rift_scythe') {
        this.audio.playDaggerHit(hitSource.step, hitPos);
      } else if (hitSource.kind === 'rupture') {
        this.audio.playGreatswordHit(3, hitPos);
      } else if (
        hitSource.kind === 'special_fan' ||
        hitSource.kind === 'void_reaper' ||
        hitSource.kind === 'void_bow' ||
        hitSource.kind === 'crossfire'
      ) {
        this.audio.playDaggerHit(1, hitPos);
      } else if (hitSource.kind === 'nullshot' || hitSource.kind === 'event_horizon') {
        this.audio.playHitImpact(true, hitPos);
      } else if (hitSource.kind === 'mage_bolt') {
        this.audio.playMageBoltImpact(hitPos);
      } else if (hitSource.kind === 'blink') {
        this.audio.playDaggerHit(hitSource.blinkConsumeMark === false ? 2 : 3, hitPos);
      } else if (hitSource.kind !== 'entropy_dot') {
        this.audio.playHitImpact(heavyHit, hitPos);
      }

      const basePoiseDamage =
        hitSource.kind === 'dagger'
          ? hitSource.poiseDamage ?? ASSASSIN_COMBO[hitSource.step - 1].poiseDamage
          : hitSource.kind === 'phase_blade'
          ? hitSource.poiseDamage ?? 24
          : hitSource.kind === 'resonance_staff'
          ? hitSource.poiseDamage ?? 30
          : hitSource.kind === 'greatsword'
          ? hitSource.poiseDamage ?? 38
          : hitSource.kind === 'rift_scythe'
          ? hitSource.poiseDamage ?? 24
          : hitSource.kind === 'void_reaper' || hitSource.kind === 'void_bow' || hitSource.kind === 'crossfire'
          ? hitSource.poiseDamage ?? 12
          : hitSource.kind === 'nullshot'
          ? hitSource.poiseDamage ?? 42
          : hitSource.kind === 'event_horizon'
          ? hitSource.poiseDamage ?? 10
          : hitSource.kind === 'rupture'
          ? hitSource.poiseDamage ?? 56
          : hitSource.kind === 'special_fan'
          ? COMBAT_CONSTANTS.specialPoiseDamage
          : hitSource.kind === 'blink'
          ? hitSource.poiseDamage ?? COMBAT_CONSTANTS.blinkArrivalPoise
          : hitSource.kind === 'nova'
          ? 56
          : hitSource.kind === 'mage_bolt'
          ? 16
          : hitSource.kind === 'entropy_dot'
          ? 0
          : 18;

      const staggerRes = applyEnemyPoiseDamage(
        enemy,
        enemy.variant,
        (basePoiseDamage + bonusPoise) * this.boonMods.poiseDamageMult,
        enemy.aiState === 'attack'
      );
      if (staggerRes.staggered) {
        const cfg = SENTINEL_VARIANTS[enemy.variant];
        enemy.aiState = 'stagger';
        enemy.activeAttack = null;
        enemy.attackStepIndex = 0;
        enemy.stateTimer = 0;
        enemy.stateDuration = cfg.staggerDuration;
        this.tokenPool.release(enemy.id);
        this.spawnDamagePopup(
          enemy.x,
          enemy.y + (isBossVariant(enemy.variant) ? 3.35 : 2.85),
          enemy.z,
          0,
          'stagger',
          'STAGGER',
          false,
          nx,
          nz
        );
      }
      // Flush HUD immediately on discrete enemy hit so damage popups appear on the impact frame
      this.hudSyncTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private getCurrentLocationName(): string {
    if (this.encounterMode === 'anomaly_run') {
      return `${URBAN_SCENE_META[this.anomalyRun.currentScene].sectorCode} · Chamber ${this.anomalyRun.chamberNumber}`;
    }
    if (this.encounterMode === 'urban_garage') {
      return 'Sector B2 Garage';
    }
    if (this.encounterMode === 'urban_subway') {
      return 'Line 04 Subway';
    }
    if (this.encounterMode === 'urban_rooftop') {
      return 'Spire 404 Rooftop';
    }
    if (this.encounterMode === 'anchor_hub') {
      return 'The Anchor · Safehouse';
    }
    if (this.encounterMode === 'tutorial_lobby') {
      return 'The Anchor · Tutorial Lobby';
    }
    if (this.encounterMode !== 'main') {
      return getArenaModeSpec(this.encounterMode).title;
    }
    return ADVENTURE_REGIONS[this.adventure.currentRegion].name;
  }

  private hurtPlayer(
    rawDamage: number,
    sourceX: number,
    sourceZ: number,
    source: DamageSourceInfo
  ): void {
    // Hades Near-Miss / Perfect Dodge when dashing straight through an incoming attack!
    if (this.combat.invulnTimer > 0) {
      const nearMiss = evaluateNearMissDodge({
        isDashing: this.combat.dashTimer > 0,
        nearMissCooldown: this.nearMissCooldown,
      });
      if (nearMiss.triggered) {
        this.nearMissCooldown = nearMiss.nextCooldownSec;
        this.hitstopTimer = Math.max(this.hitstopTimer, nearMiss.hitstopSec);
        this.kineticReboundReady = true;
        this.audio.playBlinkRefresh();
        this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 2.4, DARK_MYTHIC_INT.spectralCyanBright, 0.3);
        this.spawnDamagePopup(this.px, this.py + 2.0, this.pz, 0, 'mark', 'DODGED!', false, 0, -1);
      }
      return;
    }

    // Basalt Aegis Artifact: absorbs the first incoming hit per chamber cleanly
    if (this.encounterMode === 'anomaly_run' && this.chamberShieldActive) {
      this.chamberShieldActive = false;
      this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.45);
      this.audio.playBlinkRefresh();
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 3.8, 0x38bdf8, 0.45);
      this.emitHudSnapshot();
      return;
    }

    // Legendary Aegis of the Anchor: periodic ward absorbs 1 hit and blasts nearby enemies
    if (this.encounterMode === 'anomaly_run' && this.aegisWardReady) {
      this.aegisWardReady = false;
      this.aegisWardCooldown = Math.max(6, this.boonMods.legendaryBarrierCooldownSec);
      this.combat.invulnTimer = Math.max(this.combat.invulnTimer, 0.55);
      this.audio.playRuptureRelease(0.75, { x: this.px, y: this.py + 1.0, z: this.pz });
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 5.2, 0xf59e0b, 0.52, true);
      for (const other of this.enemies) {
        if (other.aiState === 'dead' || other.aiState === 'dormant') continue;
        if (Math.hypot(other.x - this.px, other.z - this.pz) <= 5.2 + other.radius) {
          this.damageEnemy(other, 65, 5.2, 0.03, 0.2, 0xf59e0b, {
            kind: 'generic',
            hitKey: `aegis_ward_${Math.round(this.elapsed * 10)}`,
          });
        }
      }
      this.emitHudSnapshot();
      return;
    }

    const hpBefore = this.combat.hp;
    let mitigatedDamage =
      this.encounterMode === 'anomaly_run'
        ? computeMitigatedIncomingDamage(rawDamage, this.permanentMods)
        : rawDamage;
    if (this.encounterMode === 'anomaly_run' && this.boonMods.incomingDamageReduction > 0) {
      mitigatedDamage = Math.max(1, Math.round(mitigatedDamage * (1 - this.boonMods.incomingDamageReduction)));
    }
    // Gravebreaker (F) Colossus Form: 60% damage reduction while transformed!
    if (this.activeColossusForm) {
      mitigatedDamage = Math.max(
        1,
        Math.round(mitigatedDamage * (1 - COLOSSUS_FORM_CONFIG.damageReduction))
      );
    }
    const taken = applyPlayerDamage(this.combat, mitigatedDamage);
    if (taken <= 0) return;
    addCallGaugeFromCombat(this.hadesSkills, { isPlayerHurt: true });

    if (this.encounterMode === 'anomaly_run' && this.boonMods.perfectDashCounterBonus > 0) {
      this.kineticReboundReady = true;
    }

    this.stats.damageTaken += taken;
    const appliedHpLoss = Math.min(hpBefore, taken);
    const entry = recordDamageEvent(this.damageHistory, {
      timestampSec: this.stats.elapsedSeconds,
      rawDamage: taken,
      appliedDamage: appliedHpLoss,
      hpBefore,
      hpAfter: this.combat.hp,
      source,
    });

    this.playerHitFlash = 1.0;
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.52);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.audio.playPlayerHurt();

    const dx = this.px - sourceX;
    const dz = this.pz - sourceZ;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;
    if (!this.activeColossusForm) {
      this.vx = nx * 6.5;
      this.vz = nz * 6.5;
    }
    this.applyDirectionalCameraImpulse(nx, nz, 0.3, -0.06);
    this.vfx.spawnBurst(this.px, this.py + 1.15, this.pz, 12, DARK_MYTHIC_INT.dangerCoral, 5.0, 0.85, -8);

    if (this.combat.hp <= 0) {
      // Hades-style Phase Defiance second wind (enhanced by Defiance Echo without extra charges)
      if (this.encounterMode === 'anomaly_run') {
        const defiance = tryTriggerPhaseDefiance(
          this.anomalyRun,
          this.combat.maxHp,
          this.permanentMods.phaseDefianceBonusRestoreRatio
        );
        if (defiance.triggered) {
          this.combat.hp = defiance.restoredHp;
          this.ghostHp = defiance.restoredHp;
          this.combat.invulnTimer = 1.6;
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.12);
          this.camShakeTrauma = 0.8;
          this.audio.playVictoryChime();
          this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 6.2, DARK_MYTHIC_INT.spectralCyan, 0.65);
          this.vfx.spawnBurst(this.px, this.py + 1.2, this.pz, 22, DARK_MYTHIC_INT.spectralCyanBright, 7.2, 1.05, -5);
          this.showBanner('PHASE DEFIANCE', `Anomaly Resurgence · +${defiance.restoredHp} Vitality Restored`, 3.2);
          this.emitHudSnapshot();
          return;
        }
      }

      this.deathLog = buildDeathLogSummary(
        this.damageHistory,
        entry,
        hpBefore,
        this.stats.damageTaken
      );

      if (this.encounterMode === 'anomaly_run' && this.activeOfficialRunId) {
        const finalized = this.profileService.finalizeRun(
          this.activeOfficialRunId,
          'failed',
          this.stats.elapsedSeconds
        );
        this.activeOfficialRunId = null;
        if (finalized) {
          const receipt = this.profileService.getLastSettlementReceipt();
          if (receipt) {
            this.lastOfficialRunResults = this.buildOfficialRunResults(receipt, 'failed');
          }
        }
      }

      this.playerRig.playClip('Death', 0.08, 1.0, true, true);
      this.defeatBeatTimer = 0.65;
    } else {
      this.specialAnimClip = 'HitReact';
      this.specialAnimTimer = 0.24;
      this.playerRig.playClip('HitReact', 0.04, 1.0, true, true);
    }
    this.emitHudSnapshot();
  }

  private spawnEnemyVoidBolt(enemy: EnemyEntity, dirX: number, dirZ: number, damage: number): void {
    const startX = enemy.x + dirX * 0.72;
    const startY = enemy.y + 1.35;
    const startZ = enemy.z + dirZ * 0.72;
    const speed = ENEMY_COMBAT_TUNING.acolyte.voidBoltSpeed;
    // Slight vertical aim toward player torso height without any homing mid-flight!
    const dist = Math.max(1, Math.hypot(this.px - startX, this.pz - startZ));
    const vy = THREE.MathUtils.clamp(((this.py + 1.1 - startY) / dist) * speed, -4.5, 4.5);

    const mesh = new THREE.Mesh(this.voidBoltGeo, this.voidBoltMat);
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);

    this.projectiles.push({
      owner: 'enemy',
      kind: 'void_bolt',
      sourceName: enemy.name,
      x: startX,
      y: startY,
      z: startZ,
      vx: dirX * speed,
      vy,
      vz: dirZ * speed,
      age: 0,
      maxAge: ENEMY_COMBAT_TUNING.acolyte.voidBoltMaxAge,
      damage,
      radius: ENEMY_COMBAT_TUNING.acolyte.voidBoltRadius,
      homingTargetId: null, // Strictly non-homing so players can dodge cleanly!
      mesh,
    });
    this.vfx.spawnBurst(startX, startY, startZ, 8, DARK_MYTHIC_INT.voidVioletBright, 4.2, 0.7, -2);
  }

  private spawnAbyssalSigil(ownerId: string, ownerName: string, x: number, y: number, z: number): void {
    const radius = ENEMY_COMBAT_TUNING.acolyte.sigilRadius;
    const delay = ENEMY_COMBAT_TUNING.acolyte.sigilDelay;
    const group = new THREE.Group();
    group.position.set(x, y + 0.055, z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidVioletBright,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outerRing = new THREE.Mesh(this.sigilOuterGeo, ringMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.scale.setScalar(radius);
    group.add(outerRing);

    const fillMat = new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidVioletDeep,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const fillMesh = new THREE.Mesh(this.sigilFillGeo, fillMat);
    fillMesh.rotation.x = -Math.PI / 2;
    fillMesh.position.y = -0.005;
    fillMesh.scale.setScalar(0.15 * radius);
    group.add(fillMesh);

    const runeMat = new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.dangerCoral,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const runeMesh = new THREE.Mesh(this.sigilRuneGeo, runeMat);
    runeMesh.rotation.x = -Math.PI / 2;
    runeMesh.position.y = 0.008;
    runeMesh.scale.setScalar(radius);
    group.add(runeMesh);

    this.scene.add(group);
    this.hazards.push({
      ownerId,
      ownerName,
      x,
      y,
      z,
      radius,
      damage: ENEMY_COMBAT_TUNING.acolyte.sigilDamage,
      age: 0,
      delay,
      group,
      fillMesh,
      runeMesh,
      ringMat,
      fillMat,
      runeMat,
    });
    this.vfx.spawnBurst(x, y + 0.15, z, 8, DARK_MYTHIC_INT.voidViolet, 3.4, 0.72, -1);
  }

  private updateGroundHazards(dt: number): void {
    const playerPos = { x: this.px, y: this.py, z: this.pz };
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.age += dt;
      const t = Math.min(1, h.age / h.delay);

      // Growing inner danger fill disc makes exact detonation timing unmistakable
      h.fillMesh.scale.setScalar(h.radius * (0.12 + t * 0.88));
      h.fillMat.opacity = 0.18 + t * 0.44;
      h.ringMat.opacity = 0.55 + t * 0.42;
      h.runeMesh.rotation.z = h.age * (1.8 + t * 4.5);
      h.runeMat.opacity = 0.4 + t * 0.55;

      if (h.age >= h.delay) {
        // Detonate Abyssal Sigil!
        this.vfx.spawnShockwaveRing(h.x, h.y, h.z, h.radius * 1.15, DARK_MYTHIC_INT.voidViolet, 0.42, true);
        this.vfx.spawnBurst(h.x, h.y + 0.5, h.z, 18, DARK_MYTHIC_INT.voidVioletBright, 6.8, 0.95, -7);
        this.audio.playMageBoltImpact({ x: h.x, y: h.y + 0.6, z: h.z });
        this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.16);

        if (evaluateAbyssalSigilHit({ x: h.x, y: h.y, z: h.z }, h.radius, playerPos, PLAYER_RADIUS)) {
          this.hurtPlayer(h.damage, h.x, h.z, {
            category: 'environment',
            sourceName: h.ownerName ? `Abyssal Sigil (${h.ownerName})` : 'Abyssal Sigil',
            abilityName: formatAttackKindLabel('abyssal_sigil'),
            attackKind: 'abyssal_sigil',
            locationName: this.getCurrentLocationName(),
          });
        }

        this.scene.remove(h.group);
        h.ringMat.dispose();
        h.fillMat.dispose();
        h.runeMat.dispose();
        this.hazards.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number, enemyDt: number = dt): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const stepDt = p.owner === 'enemy' ? enemyDt : dt;
      p.age += stepDt;
      if (p.age >= p.maxAge) {
        if (p.kind === 'hades_cast') {
          const floorY = groundHeightAt(p.x, p.z, p.y + 0.6) ?? this.py;
          dropRiftCrystalAt(this.hadesSkills, p.x, floorY, p.z);
          this.vfx.spawnBurst(p.x, floorY + 0.35, p.z, 8, 0xf43f5e, 3.8, 0.65, -5);
          this.emitHudSnapshot();
        } else if (p.kind === 'staff_comet') {
          const floorY = groundHeightAt(p.x, p.z, p.y + 0.6) ?? this.py;
          this.detonateVoidComet(p.x, floorY, p.z, p.explosionRadius ?? 3.8, p.damage, p.castId ?? 0);
        }
        this.releaseProjectileVisual(p);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Subtle soft-lock guidance ONLY for player projectiles (enemy Void Bolts NEVER home!)
      if (p.owner === 'player' && p.homingTargetId) {
        const target = this.enemies.find((e) => e.id === p.homingTargetId && e.aiState !== 'dead');
        if (target) {
          const speed = Math.hypot(p.vx, p.vy, p.vz);
          const dx = target.x - p.x;
          const dy = target.y + 1.25 - p.y;
          const dz = target.z - p.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          const blend = 1 - Math.exp(-9 * stepDt);
          p.vx = THREE.MathUtils.lerp(p.vx, (dx / len) * speed, blend);
          p.vy = THREE.MathUtils.lerp(p.vy, (dy / len) * speed, blend);
          p.vz = THREE.MathUtils.lerp(p.vz, (dz / len) * speed, blend);
        }
      }

      const prevX = p.x;
      const prevY = p.y;
      const prevZ = p.z;
      p.prevX = prevX;
      p.prevY = prevY;
      p.prevZ = prevZ;

      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      p.z += p.vz * stepDt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.kind === 'spectral_dagger') {
        this._v1.set(p.vx, p.vy, p.vz);
        if (this._v1.lengthSq() > 0.001) {
          this._v1.normalize();
          p.mesh.quaternion.setFromUnitVectors(this._upAxis, this._v1);
        }
      } else if (p.kind === 'hades_cast') {
        this._v1.set(p.vx, p.vy, p.vz);
        if (this._v1.lengthSq() > 0.001) {
          this._v1.normalize();
          p.mesh.quaternion.setFromUnitVectors(this._zAxis, this._v1);
        }
        p.mesh.rotateZ(12 * dt);
      } else if (p.kind === 'void_reaper_bolt' || p.kind === 'crossfire_bolt') {
        p.mesh.scale.set(0.85, 0.85, 2.2);
        this._v1.set(p.vx, p.vy, p.vz);
        if (this._v1.lengthSq() > 0.001) {
          this._v1.normalize();
          p.mesh.quaternion.setFromUnitVectors(this._zAxis, this._v1);
        }
      } else {
        p.mesh.rotation.y += 7 * dt;
        p.mesh.rotation.x += 5 * dt;
      }

      // Swept anti-tunneling collision for Void Reapers Twin Fire & Crossfire bolts!
      if (p.owner === 'player' && (p.kind === 'void_reaper_bolt' || p.kind === 'crossfire_bolt')) {
        const envHit = raycastProjectileEnvironment(
          { x: prevX, y: prevY, z: prevZ },
          { x: p.x, y: p.y, z: p.z },
          p.radius * 0.65
        );
        const stopT = envHit.t;
        const targets = this.enemies
          .filter((e) => e.aiState !== 'dead' && e.aiState !== 'dormant')
          .map((e) => ({ id: e.id, x: e.x, y: e.y, z: e.z, radius: e.radius }));
        const hitIds = p.alreadyHitIds ?? (p.alreadyHitIds = new Set<string>());
        const sweptHits = evaluateSweptProjectileStep(
          prevX,
          prevY,
          prevZ,
          p.x,
          p.y,
          p.z,
          p.radius,
          targets,
          !!p.piercing,
          hitIds,
          stopT
        );
        if (sweptHits.length > 0) {
          for (const sh of sweptHits) {
            const enemy = this.enemies.find((e) => e.id === sh.targetId);
            if (!enemy || enemy.aiState === 'dead') continue;
            this.combat.comboCount += 1;
            this.combat.comboDisplayTimer = 2.8;
            this.vfx.spawnBurst(sh.hitX, sh.hitY, sh.hitZ, 6, 0x38e8f2, 4.2, 0.6, -3);
            this.damageEnemy(enemy, p.damage, 1.35, 0.016, 0.09, 0x38e8f2, {
              kind: p.kind === 'crossfire_bolt' ? 'crossfire' : 'void_reaper',
              hitKey: `vr_${p.castId ?? 0}`,
            });
            // Void Reapers (F) Gun-Kata Overclock: Auto-Ricochet to nearest nearby second enemy!
            if (p.ricochetRemaining && p.ricochetRemaining > 0) {
              p.ricochetRemaining -= 1;
              const ricochetTarget = findGunKataRicochetTarget(
                enemy.id,
                enemy.x,
                enemy.z,
                this.enemies.map((e) => ({
                  id: e.id,
                  x: e.x,
                  z: e.z,
                  alive: e.aiState !== 'dead' && e.aiState !== 'dormant',
                }))
              );
              if (ricochetTarget) {
                const secondEnemy = this.enemies.find((e) => e.id === ricochetTarget.id && e.aiState !== 'dead');
                if (secondEnemy) {
                  const ratio = this.activeGunKataOverclock?.isGreater
                    ? GUNKATA_OVERCLOCK_CONFIG.greaterRicochetDamageRatio
                    : GUNKATA_OVERCLOCK_CONFIG.ricochetDamageRatio;
                  this.vfx.spawnNullshotBeam(
                    enemy.x,
                    enemy.y + 1.2,
                    enemy.z,
                    secondEnemy.x,
                    secondEnemy.y + 1.2,
                    secondEnemy.z,
                    0xfb923c
                  );
                  this.vfx.spawnBurst(secondEnemy.x, secondEnemy.y + 1.2, secondEnemy.z, 8, 0xfb923c, 4.8, 0.68, -2);
                  this.damageEnemy(
                    secondEnemy,
                    Math.max(4, Math.round(p.damage * ratio)),
                    1.2,
                    0.012,
                    0.07,
                    0xfb923c,
                    {
                      kind: 'void_reaper',
                      hitKey: `gk_ric_${p.castId ?? 0}_${secondEnemy.id}`,
                    }
                  );
                }
              }
            }
          }
          if (!p.piercing) {
            this.releaseProjectileVisual(p);
            this.projectiles.splice(i, 1);
            continue;
          }
        }
        if (envHit.hit) {
          this.vfx.spawnBurst(envHit.x, envHit.y, envHit.z, 5, 0x38e8f2, 3.6, 0.55, -4);
          this.releaseProjectileVisual(p);
          this.projectiles.splice(i, 1);
          continue;
        }
        continue;
      }

      // Solid chapel pillars and walls shatter projectiles (allows genuine cover play!)
      if (isBlockedByCollider(p.x, Math.max(0.2, p.y), p.z, 0.24)) {
        if (p.kind === 'spectral_dagger') {
          this.vfx.spawnSpectralFanImpact(p.x, p.y, p.z, p.vx, p.vz);
        } else if (p.kind === 'hades_cast') {
          const floorY = groundHeightAt(prevX, prevZ, prevY + 0.6) ?? this.py;
          dropRiftCrystalAt(this.hadesSkills, prevX, floorY, prevZ);
          this.vfx.spawnBurst(prevX, floorY + 0.5, prevZ, 10, 0xf43f5e, 4.8, 0.72, -6);
          this.emitHudSnapshot();
        } else if (p.kind === 'staff_comet') {
          const floorY = groundHeightAt(prevX, prevZ, prevY + 0.6) ?? this.py;
          this.detonateVoidComet(prevX, floorY, prevZ, p.explosionRadius ?? 3.8, p.damage, p.castId ?? 0);
        } else {
          this.vfx.spawnBurst(p.x, p.y, p.z, 8, DARK_MYTHIC_INT.voidViolet, 4.5, 0.7, -6);
        }
        this.releaseProjectileVisual(p);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.owner === 'enemy') {
        // Enemy Void Bolt vs player
        const distPlayer = Math.hypot(p.x - this.px, p.z - this.pz);
        if (distPlayer < PLAYER_RADIUS + p.radius && Math.abs(p.y - (this.py + 1.1)) < 1.15) {
          this.vfx.spawnBurst(p.x, p.y, p.z, 10, DARK_MYTHIC_INT.voidVioletBright, 5.0, 0.82, -6);
          this.hurtPlayer(p.damage, p.x, p.z, {
            category: 'enemy',
            sourceName: p.sourceName ?? 'Void Acolyte',
            abilityName: formatAttackKindLabel('void_bolt'),
            attackKind: 'void_bolt',
            variant: 'void_acolyte',
            locationName: this.getCurrentLocationName(),
          });
          this.releaseProjectileVisual(p);
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        // Player projectile vs enemies
        let hit = false;
        for (const enemy of this.enemies) {
          if (enemy.aiState === 'dead' || enemy.aiState === 'dormant') continue;
          const dist = Math.hypot(p.x - enemy.x, p.z - enemy.z);
          if (dist < enemy.radius + 0.68 && Math.abs(p.y - (enemy.y + 1.2)) < 1.75) {
            if (p.kind === 'spectral_dagger') {
              // Strictly 1 hit per enemy per Spectral Fan cast (prevents close-range 3x shotgunning!)
              const registered = !p.castHitIds || registerSpecialCastHit(p.castHitIds, enemy.id);
              if (registered) {
                const weaponSupportsMark = getWeaponDefinition(this.combat.weapon).mechanics.usesSpectralMark;
                const shouldApplyMark =
                  weaponSupportsMark &&
                  shouldApplyThrowMark({
                    currentMarkedId: this.combat.markedEnemyId,
                    hitEnemyId: enemy.id,
                    bladeIndex: p.bladeIndex ?? 1,
                    bladeCount: p.bladeCount ?? COMBAT_CONSTANTS.specialBladeCount,
                    castHitCount: p.castHitIds?.size ?? 1,
                  });
                if (shouldApplyMark) {
                  applySpectralMark(this.combat, enemy.id);
                  this.combat.markRemaining += this.boonMods.extraMarkDurationSec;
                  this.audio.playMarkApplied({ x: enemy.x, y: enemy.y + 1.4, z: enemy.z });
                  this.vfx.spawnGroundSigilBurst(
                    enemy.x,
                    enemy.y,
                    enemy.z,
                    2.3,
                    DARK_MYTHIC_INT.spectralCyan,
                    0xe0f2fe,
                    0.3
                  );
                  this.spawnDamagePopup(
                    enemy.x,
                    enemy.y + (isBossVariant(enemy.variant) ? 3.15 : 2.55),
                    enemy.z,
                    0,
                    'stagger',
                    'MARKED · PRESS E',
                    false,
                    0,
                    0
                  );
                  this.emitCombatHook({ type: 'mark_applied', enemyId: enemy.id });
                  this.emitHudSnapshot();
                }
                this.vfx.spawnSpectralFanImpact(p.x, p.y, p.z, p.vx, p.vz);
                this.emitCombatHook({
                  type: 'special_hit',
                  enemyId: enemy.id,
                  damage: p.damage,
                  markApplied: shouldApplyMark,
                });
                const fanColor =
                  this.combat.weapon === 'phase_blade'
                    ? 0xa855f7
                    : this.combat.weapon === 'void_bow'
                      ? 0x818cf8
                      : DARK_MYTHIC_INT.spectralCyan;
                this.damageEnemy(enemy, p.damage, 1.4, 0.022, 0.12, fanColor, {
                  kind: 'special_fan',
                  hitKey: `fan_${p.castId ?? 0}`,
                });
              }
              if (p.piercing) {
                continue;
              }
            } else if (p.kind === 'hades_cast') {
              lodgeCastCrystalInEnemy(this.hadesSkills, enemy.id);
              this.vfx.spawnGroundSigilBurst(enemy.x, enemy.y, enemy.z, 2.7, 0xf43f5e, 0x38e8f2, 0.28);
              this.vfx.spawnBurst(p.x, p.y, p.z, 16, 0xf43f5e, 6.2, 0.9, -6);
              this.audio.playHadesCastLodge({ x: enemy.x, y: enemy.y + 1.2, z: enemy.z });
              this.damageEnemy(enemy, p.damage, 2.4, 0.034, 0.18, 0xf43f5e, {
                kind: 'hades_cast',
                hitKey: `cast_${p.castId ?? 0}`,
              });
            } else if (p.kind === 'staff_comet') {
              this.detonateVoidComet(enemy.x, enemy.y, enemy.z, p.explosionRadius ?? 3.8, p.damage, p.castId ?? 0);
            } else if (p.kind === 'staff_bolt' || p.kind === 'sanctum_bolt') {
              this.vfx.spawnBurst(p.x, p.y, p.z, 10, p.kind === 'sanctum_bolt' ? 0x38e8f2 : 0xc084fc, 5.2, 0.78, -3);
              this.audio.playMageBoltImpact({ x: enemy.x, y: enemy.y + 1.2, z: enemy.z });
              this.damageEnemy(enemy, p.damage, 2.2, 0.02, 0.12, 0xc084fc, {
                kind: 'resonance_staff',
                step: p.weaponStep ?? 1,
                poiseDamage: 18,
                hitKey: `staff_spell_${p.castId ?? 0}`,
              });
            } else {
              this.damageEnemy(enemy, p.damage, 2.5, 0.022, 0.15, DARK_MYTHIC_INT.voidVioletBright, {
                kind: 'mage_bolt',
              });
            }
            hit = true;
            break;
          }
        }
        // Player projectile vs Ancient Seals (allows both Assassin Mark & Battlemage Bolt to activate seals at range!)
        if (!hit && this.encounterMode === 'main') {
          for (const seal of ANCIENT_SEALS) {
            if (this.adventure.activatedSeals[seal.id]) continue;
            const dSeal = Math.hypot(p.x - seal.position.x, p.z - seal.position.z);
            if (dSeal < seal.strikeRadius + 0.55 && Math.abs(p.y - (seal.position.y + 1.55)) < 1.95) {
              this.handleSealActivated(seal.id);
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          this.releaseProjectileVisual(p);
          this.projectiles.splice(i, 1);
          continue;
        }
      }
    }
  }

  private tryStrikeSealInCone(
    ox: number,
    oy: number,
    oz: number,
    fwdX: number,
    fwdZ: number,
    range: number
  ): void {
    for (const seal of ANCIENT_SEALS) {
      if (this.adventure.activatedSeals[seal.id]) continue;
      const dx = seal.position.x - ox;
      const dz = seal.position.z - oz;
      const dist = Math.hypot(dx, dz);
      if (dist > range + seal.strikeRadius) continue;
      if (Math.abs(seal.position.y - oy) > 2.0) continue;
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dot > -0.15) {
        this.handleSealActivated(seal.id);
      }
    }
  }

  private findNearbyInteractable():
    | { kind: 'seal'; id: SealId; label: string }
    | { kind: 'discovery'; id: DiscoveryId; label: string }
    | null {
    if (this.encounterMode !== 'main') return null;
    for (const seal of ANCIENT_SEALS) {
      if (this.adventure.activatedSeals[seal.id]) continue;
      const d = Math.hypot(this.px - seal.position.x, this.pz - seal.position.z);
      if (d <= seal.interactRadius && Math.abs(this.py - seal.position.y) <= 1.8) {
        return { kind: 'seal', id: seal.id, label: `[F] Attune ${seal.label}` };
      }
    }
    for (const disc of ADVENTURE_DISCOVERIES) {
      const d = Math.hypot(this.px - disc.position.x, this.pz - disc.position.z);
      if (d <= disc.interactRadius && Math.abs(this.py - disc.position.y) <= 1.8) {
        const verb = this.adventure.discoveries[disc.id] ? 'Read' : 'Inspect';
        return { kind: 'discovery', id: disc.id, label: `[F] ${verb} · ${disc.title}` };
      }
    }
    return null;
  }

  private tryInteractNearby(): boolean {
    const target = this.findNearbyInteractable();
    if (!target) return false;
    if (target.kind === 'seal') {
      this.handleSealActivated(target.id);
      return true;
    }
    const { newlyFound, spec } = collectDiscovery(this.adventure, target.id);
    this.profileService.recordLoreDiscovery(spec.id);
    this.loreTitle = spec.title;
    this.loreText = spec.loreText;
    this.loreDuration = 6.5;
    this.loreTimer = this.loreDuration;
    this.audio.playMarkApplied({ x: spec.position.x, y: spec.position.y + 1.2, z: spec.position.z });
    this.vfx.spawnBurst(spec.position.x, spec.position.y + 1.1, spec.position.z, 14, DARK_MYTHIC_INT.emberGold, 4.6, 0.9, -2);
    if (newlyFound) {
      this.stats.discoveriesFound = countDiscoveries(this.adventure);
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + spec.healAmount);
      this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
      this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 2.8, DARK_MYTHIC_INT.emberGold, 0.42);
      this.showBanner(spec.title.toUpperCase(), `Relic Restored +${spec.healAmount} Vitality`, 2.8);
    }
    this.emitHudSnapshot();
    return true;
  }

  private handleSealActivated(sealId: SealId): void {
    const seal = ANCIENT_SEALS.find((s) => s.id === sealId);
    if (!seal) return;
    const result = activateAncientSeal(this.adventure, sealId);
    if (!result.newlyActivated) return;

    this.stats.sealsActivated = result.activatedCount;
    this.hitMarkerTimer = 0.25;
    this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.22);
    this.vfx.spawnBurst(seal.position.x, seal.position.y + 1.7, seal.position.z, 18, DARK_MYTHIC_INT.spectralCyan, 6.0, 1.0, -4);
    this.vfx.spawnShockwaveRing(seal.position.x, seal.position.y, seal.position.z, 4.2, DARK_MYTHIC_INT.spectralCyan, 0.5, true);
    this.audio.playMarkApplied({ x: seal.position.x, y: seal.position.y + 1.6, z: seal.position.z });

    if (result.barrierJustUnlocked) {
      setSanctumBarrierSolid(false);
      // Restore partial vitality on reaching the final Sanctum Gate checkpoint
      this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + 35);
      this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
      this.audio.playVictoryChime();
      this.vfx.spawnShockwaveRing(0, 1.2, SANCTUM_BARRIER_Z, 8.5, DARK_MYTHIC_INT.voidViolet, 0.72, true);
      this.vfx.spawnBurst(0, 3.6, SANCTUM_BARRIER_Z, 20, DARK_MYTHIC_INT.spectralCyanBright, 8.2, 1.15, -5);
      this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.45);
      this.showBanner(
        'THE SANCTUM BARRIER SHATTERS',
        'Checkpoint Reached: Abyssal Causeway · Cross to the Abyssal Gate',
        4.2
      );
    } else {
      this.showBanner(
        `${seal.label.toUpperCase()} ATTUNED`,
        `${result.activatedCount} of ${ANCIENT_SEALS.length} Ancient Seals awakened`,
        2.8
      );
    }
    this.emitHudSnapshot();
  }

  private getChapelVisualState(): ChapelVisualState {
    return {
      activatedSeals: this.adventure.activatedSeals,
      barrierUnlocked: this.encounterMode !== 'main' || this.adventure.barrierUnlocked,
      finalGateOpen: this.adventure.finalGateOpen,
      discoveries: this.adventure.discoveries,
      activeCheckpoint: this.adventure.checkpoint,
      playerZ: this.pz,
    };
  }

  private findNearbyChamberDoor(): { id: 'left' | 'right'; label: string } | null {
    if (
      this.encounterMode !== 'anomaly_run' ||
      !this.anomalyRun.chamberCleared ||
      this.anomalyRun.doorOptions.length === 0
    ) {
      return null;
    }
    let best: { id: 'left' | 'right'; label: string } | null = null;
    let bestDist = 3.8;
    for (const door of this.anomalyRun.doorOptions) {
      const d = Math.hypot(door.x - this.px, door.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        best = { id: door.id, label: `[F] Enter ${door.rewardLabel} · ${door.sceneName}` };
      }
    }
    return best;
  }

  private tryInteractChamberDoor(): boolean {
    const near = this.findNearbyChamberDoor();
    if (!near) return false;
    this.enterChamberDoor(near.id);
    return true;
  }

  private updateEncounterDirector(): void {
    const aliveCount = this.enemies.filter((e) => e.aiState !== 'dead').length;

    // Hades-style 5-Chamber Seeded Urban Anomaly Run Director (Multi-Wave -> Boon Draft -> Dual 3D Rift Doors -> Boss!)
    if (this.encounterMode === 'anomaly_run') {
      if (this.anomalyRun.chamberCleared || this.activeChamberEvent) {
        return;
      }
      if (aliveCount === 0) {
        const bp = getChamberBlueprint(this.anomalyRun.chamberNumber, this.anomalyRun.currentScene, {
          seed: this.anomalyRun.seed,
          category: this.anomalyRun.currentCategory,
          runPlan: this.anomalyRun.runPlan,
        });
        if (this.anomalyRun.subWaveIndex < bp.waves.length) {
          this.anomalyRun.subWaveIndex += 1;
          const nextWave = bp.waves[this.anomalyRun.subWaveIndex - 1];
          this.spawnAnomalyWave(nextWave, this.anomalyRun.chamberNumber, this.anomalyRun.subWaveIndex);
          this.audio.playEnemyTelegraph('lancer', { x: this.px, y: this.py + 1.4, z: this.pz - 6 });
          this.showBanner(
            `WAVE ${this.anomalyRun.subWaveIndex}/${bp.waves.length}`,
            'Anomaly Reinforcements Breaching!',
            2.4
          );
          this.emitHudSnapshot();
          return;
        }

        // Chamber cleared! Trigger Hades signature slow-motion final-kill beat before opening rewards
        if (!this.chamberClearSlowMo.active) {
          this.clearHazards();
          this.activeArchitectZones = [];
          this.vfx.syncArchitectZones([], this.elapsed);
          this.vfx.syncConduitTethers([]);
          this.vfx.syncEnemyTelegraphs([], this.elapsed);
          this.audio.playVictoryChime();
          this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 6.2, DARK_MYTHIC_INT.spectralCyanBright, 0.58, true);
          this.showBanner('CHAMBER CLEAR', 'Anomaly neutralized', 1.4);
          triggerChamberClearSlowMo(this.chamberClearSlowMo, 'chamber_clear', 0.54);
        }
      }
      return;
    }

    // Replayable Mixed Encounter Trials A-D and standalone arenas
    if (this.encounterMode !== 'main') {
      if (this.encounterState !== 'cleared' && aliveCount === 0 && !this.chamberClearSlowMo.active) {
        this.clearHazards();
        this.vfx.syncEnemyTelegraphs([], this.elapsed);
        this.audio.playVictoryChime();
        this.vfx.spawnShockwaveRing(this.px, this.py, this.pz, 6.2, DARK_MYTHIC_INT.spectralCyanBright, 0.58, true);
        triggerChamberClearSlowMo(this.chamberClearSlowMo, 'arena_victory', 0.52);
      }
      return;
    }

    // 1. Track continuous 4-region progression and display atmospheric region banner on first entry
    const region = getRegionAtZ(this.pz);
    this.adventure.currentRegion = region;
    if (!this.adventure.visitedRegions[region]) {
      this.adventure.visitedRegions[region] = true;
      const regSpec = ADVENTURE_REGIONS[region];
      this.showBanner(regSpec.name.toUpperCase(), regSpec.subtitle, 3.4);
      this.emitHudSnapshot();
    }

    // 2. Trigger regional encounters cleanly with zero duplicate triggers
    const toTrigger = checkEncounterTrigger(this.adventure, this.pz);
    if (toTrigger) {
      this.adventure.triggeredEncounters[toTrigger] = true;
      const spec = ADVENTURE_ENCOUNTERS[toTrigger];
      const existing = this.enemies.filter((e) => e.encounterId === toTrigger && e.aiState !== 'dead');
      if (existing.length > 0) {
        for (const e of existing) {
          if (e.aiState === 'patrol' || e.aiState === 'dormant') {
            e.aiState = 'alert';
            e.stateTimer = 0;
            e.stateDuration = ENEMY_COMBAT_TUNING.alertDuration[e.variant];
            this.vfx.spawnBurst(e.x, e.y + 1.3, e.z, 10, DARK_MYTHIC_INT.emberGold, 4.4, 0.9, -6);
          }
        }
      } else {
        this.spawnAdventureEncounter(toTrigger, false);
      }

      this.waveIndex = ADVENTURE_ENCOUNTER_ORDER.indexOf(toTrigger) + 1;
      this.stats.waveReached = Math.max(this.stats.waveReached, this.waveIndex);
      this.encounterState =
        this.waveIndex <= 1 ? 'wave1' : this.waveIndex === 2 ? 'wave2' : 'wave3';
      this.showBanner(spec.bannerTitle, spec.bannerSubtitle, 3.2);
      this.audio.playEnemyTelegraph(toTrigger === 'enc_sanctum' ? 'cantor' : 'warden', {
        x: this.px,
        y: this.py + 1.5,
        z: this.pz - 6,
      });
      this.emitHudSnapshot();
    }

    // 3. Detect encounter clearance, grant checkpoints, and open the monumental Abyssal Gate
    for (const encId of ADVENTURE_ENCOUNTER_ORDER) {
      if (!this.adventure.triggeredEncounters[encId] || this.adventure.clearedEncounters[encId]) {
        continue;
      }
      const remainingForEnc = this.enemies.filter(
        (e) => e.encounterId === encId && e.aiState !== 'dead'
      ).length;
      if (remainingForEnc === 0) {
        const res = markEncounterCleared(this.adventure, encId);
        if (res.checkpointGranted) {
          const cp = ADVENTURE_CHECKPOINTS[res.checkpointGranted];
          this.combat.hp = Math.min(this.combat.maxHp, this.combat.hp + 35);
          this.ghostHp = Math.max(this.ghostHp, this.combat.hp);
          this.audio.playVictoryChime();
          this.vfx.spawnShockwaveRing(cp.spawnPos.x, cp.spawnPos.y, cp.spawnPos.z, 4.5, DARK_MYTHIC_INT.spectralCyan, 0.6);
          this.showBanner('CHECKPOINT REACHED', `${cp.name} · Vitality Restored`, 3.4);
          this.emitHudSnapshot();
        }
        if (res.finalGateJustOpened) {
          this.encounterState = 'sanctuary_open';
          this.clearHazards();
          this.audio.playVictoryChime();
          this.vfx.spawnShockwaveRing(
            SANCTUARY_GATE_POS.x,
            SANCTUARY_GATE_POS.y,
            SANCTUARY_GATE_POS.z,
            7.2,
            DARK_MYTHIC_INT.spectralCyan,
            0.8,
            true
          );
          this.vfx.spawnBurst(
            SANCTUARY_GATE_POS.x,
            SANCTUARY_GATE_POS.y + 3.2,
            SANCTUARY_GATE_POS.z,
            20,
            DARK_MYTHIC_INT.spectralCyanBright,
            7.8,
            1.15,
            -4
          );
          this.showBanner(
            'THE ABYSSAL GATE OPENS',
            'Step through the unsealed threshold to complete The Broken Chapel',
            4.8
          );
          this.emitHudSnapshot();
        }
      }
    }

    // 4. Complete the adventure when stepping into the opened Abyssal Gate
    if (this.adventure.finalGateOpen) {
      const distGate = Math.hypot(
        this.px - SANCTUARY_GATE_POS.x,
        this.pz - SANCTUARY_GATE_POS.z
      );
      if (distGate < 4.2) {
        this.adventure.adventureCompleted = true;
        this.encounterState = 'cleared';
        this.audio.playVictoryChime();
        this.setPhase('victory');
      }
    }
  }

  private finalizeAnomalyChamberClear(): void {
    if (this.encounterMode !== 'anomaly_run' || this.anomalyRun.chamberCleared) return;
    const bp = getChamberBlueprint(this.anomalyRun.chamberNumber, this.anomalyRun.currentScene, {
      seed: this.anomalyRun.seed,
      category: this.anomalyRun.currentCategory,
      runPlan: this.anomalyRun.runPlan,
    });
    this.anomalyRun.chamberCleared = true;
    this.anomalyRun.shards +=
      this.fractureTrialActive || this.anomalyRun.currentCategory === 'elite_hunt' ? 30 : 15;
    const chamberRecorded = this.profileService.recordChamberCleared(
      this.activeOfficialRunId,
      this.anomalyRun.chamberNumber,
      this.stats.elapsedSeconds
    );
    if (chamberRecorded) {
      const rewardEvt = this.profileService.getLastRewardEvent();
      if (rewardEvt && rewardEvt.delta > 0) {
        this.triggerResidueGainFeedback('chamber', rewardEvt.delta);
      }
    }
    const wasFractureTrial = this.fractureTrialActive;
    const artifactEffects = this.getActiveArtifactEffects();
    if (this.fractureTrialActive) {
      this.fractureTrialActive = false;
      const trialResidue = Math.round(
        25 * (1 + this.corruptionMods.residueBonusRate + artifactEffects.specialEventResidueBonusRate)
      );
      const trialApplied = this.profileService.recordSpecialEventResidue(
        this.activeOfficialRunId,
        `trial_c${this.anomalyRun.chamberNumber}`,
        trialResidue,
        this.stats.elapsedSeconds
      );
      if (trialApplied) {
        this.triggerResidueGainFeedback('event', trialResidue);
      }
    } else if (this.anomalyRun.currentCategory === 'elite_hunt') {
      const huntResidue = Math.round(
        18 * (1 + this.corruptionMods.residueBonusRate + artifactEffects.specialEventResidueBonusRate)
      );
      const huntApplied = this.profileService.recordSpecialEventResidue(
        this.activeOfficialRunId,
        `elite_hunt_c${this.anomalyRun.chamberNumber}`,
        huntResidue,
        this.stats.elapsedSeconds
      );
      if (huntApplied) {
        this.triggerResidueGainFeedback('event', huntResidue);
      }
    }

    if (bp.isBossChamber || this.anomalyRun.chamberNumber >= this.anomalyRun.chamberTotal) {
      const finalized = this.profileService.finalizeRun(
        this.activeOfficialRunId,
        'completed',
        this.stats.elapsedSeconds
      );
      this.activeOfficialRunId = null;
      if (finalized) {
        const receipt = this.profileService.getLastSettlementReceipt();
        if (receipt) {
          this.lastOfficialRunResults = this.buildOfficialRunResults(receipt, 'completed');
        }
      }
      this.encounterState = 'cleared';
      this.setPhase('victory');
      return;
    }

    if (
      this.anomalyRun.pendingRewardType === 'anomaly_catalyst' &&
      this.anomalyRun.activeBoons.some(canLevelBoon)
    ) {
      this.anomalyRun.catalystOffers = rollCatalystOffers(
        this.anomalyRun,
        this.anomalyRun.activeBoons,
        3
      );
      if (this.anomalyRun.catalystOffers.length > 0) {
        this.setPhase('catalyst_select');
        return;
      }
    }

    const preferredAspect = aspectForRewardType(this.anomalyRun.pendingRewardType);
    const minRarity =
      wasFractureTrial || this.anomalyRun.currentCategory === 'elite_hunt'
        ? ('rare' as const)
        : undefined;
    this.anomalyRun.boonOffers = rollBoonOffers(
      this.anomalyRun,
      preferredAspect,
      3,
      this.combat.weapon,
      minRarity,
      this.corruptionMods.rarityBoost,
      this.activeRunLoadout.artifactId
    );
    this.setPhase('boon_select');
  }

  private updateEnemies(dt: number): void {
    const playerPos = { x: this.px, y: this.py, z: this.pz };
    if (this.attackHandoffTimer > 0) {
      this.attackHandoffTimer = Math.max(0, this.attackHandoffTimer - dt);
    }

    // M9.2 Collect active Conduit nodes for ally protection links & visual tethers
    const conduitCandidates = this.enemies
      .filter((other) => other.variant === 'conduit')
      .map((c) => ({
        id: c.id,
        variant: c.variant,
        x: c.x,
        y: c.y,
        z: c.z,
        alive: c.aiState !== 'dead',
        staggered: c.aiState === 'stagger',
      }));
    const tetherLinks: Array<{
      fromX: number;
      fromY: number;
      fromZ: number;
      toX: number;
      toY: number;
      toZ: number;
    }> = [];

    // M9.2 Step active Architect spatial hazard zones
    for (let zi = this.activeArchitectZones.length - 1; zi >= 0; zi--) {
      const az = this.activeArchitectZones[zi];
      az.age += dt;
      if (az.age >= az.delay) {
        this.vfx.spawnShockwaveRing(az.x, az.y, az.z, az.radius * 1.1, 0x38e8f2, 0.36, true);
        this.vfx.spawnBurst(az.x, az.y + 0.5, az.z, 14, 0x7ef9ff, 6.2, 0.85, -6);
        this.audio.playMageBoltImpact({ x: az.x, y: az.y + 0.6, z: az.z });
        if (Math.hypot(this.px - az.x, this.pz - az.z) <= az.radius + PLAYER_RADIUS) {
          this.hurtPlayer(Math.round(az.damage * this.corruptionMods.incomingHazardMult), az.x, az.z, {
            category: 'enemy',
            sourceName: az.ownerName,
            abilityName: formatAttackKindLabel('architect_lattice'),
            attackKind: 'architect_lattice',
            variant: 'architect',
            locationName: this.getCurrentLocationName(),
          });
        }
        this.activeArchitectZones.splice(zi, 1);
      }
    }
    this.vfx.syncArchitectZones(
      this.activeArchitectZones.map((az) => ({
        x: az.x,
        y: az.y,
        z: az.z,
        radius: az.radius,
        progress: Math.min(1, az.age / Math.max(0.1, az.delay)),
      })),
      this.elapsed
    );

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const cfg = SENTINEL_VARIANTS[e.variant];

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6.5);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (e.repositionCooldown > 0) e.repositionCooldown = Math.max(0, e.repositionCooldown - dt);
      if (e.specialCooldown > 0) e.specialCooldown = Math.max(0, e.specialCooldown - dt);
      if (e.pulseCooldown > 0) e.pulseCooldown = Math.max(0, e.pulseCooldown - dt);
      if (e.sigilCooldown > 0) e.sigilCooldown = Math.max(0, e.sigilCooldown - dt);
      if (e.staggerImmuneTimer > 0) e.staggerImmuneTimer = Math.max(0, e.staggerImmuneTimer - dt);
      if (e.architectZoneCooldown > 0) e.architectZoneCooldown = Math.max(0, e.architectZoneCooldown - dt);
      if (e.wallSlamCooldown > 0) e.wallSlamCooldown = Math.max(0, e.wallSlamCooldown - dt);
      if (e.knockbackTimer > 0) {
        e.knockbackTimer = Math.max(0, e.knockbackTimer - dt);
        const kbDecay = Math.exp(-7.8 * dt);
        e.vx *= kbDecay;
        e.vz *= kbDecay;
      }
      if (e.hitFlash <= 0 && e.aiState !== 'stagger' && e.poise < cfg.maxPoise) {
        e.poise = Math.min(cfg.maxPoise, e.poise + 7.5 * dt);
      }

      // M9.3 Entropy DoT ticking cleanly on live enemies
      if (e.aiState !== 'dead' && e.aiState !== 'dormant' && e.entropyRemaining > 0) {
        e.entropyRemaining = Math.max(0, e.entropyRemaining - dt);
        e.entropyTickAccum += dt;
        if (e.entropyTickAccum >= 0.5) {
          e.entropyTickAccum -= 0.5;
          this.damageEnemy(e, Math.max(2, Math.round(e.entropyDps * 0.5)), 0, 0, 0, 0x99f6e4, {
            kind: 'entropy_dot',
            hitKey: `entropy_${e.id}_${Math.round(this.elapsed * 4)}`,
            recursionDepth: 1,
          });
          if (e.hp <= 0) {
            continue;
          }
        }
      }

      // M9.2 Boss 3-Phase transition banner & Architect spatial zone casting
      if (e.aiState !== 'dead' && e.aiState !== 'dormant' && isBossVariant(e.variant)) {
        const nextPhase = evaluateBossPhase(e.variant, e.hp, e.maxHp);
        if (nextPhase > e.lastBossPhase) {
          e.lastBossPhase = nextPhase;
          this.vfx.spawnShockwaveRing(e.x, e.y, e.z, 5.4, 0xf43f5e, 0.55, true);
          this.showBanner(`${e.name.toUpperCase()} · PHASE ${nextPhase}`, 'Anomaly Intensity Escalating', 2.4);
        }
        if (
          e.variant === 'architect' &&
          e.architectZoneCooldown <= 0 &&
          e.aiState !== 'stagger' &&
          this.activeArchitectZones.length < 3
        ) {
          e.architectZoneCooldown = nextPhase >= 3 ? 4.4 : nextPhase === 2 ? 5.6 : 6.8;
          const zones = generateArchitectSpatialZones(
            nextPhase,
            this.px,
            this.pz,
            e.x,
            e.z,
            Math.floor(this.elapsed * 100) + this.anomalyRun.seed
          );
          for (const z of zones) {
            const safe = clampPointToWalkableArena(e.x, this.py, e.z, z.x, z.z);
            this.activeArchitectZones.push({
              id: `az_${Math.round(this.elapsed * 1000)}_${this.activeArchitectZones.length}`,
              x: safe.x,
              y: safe.y,
              z: safe.z,
              radius: z.radius,
              age: 0,
              delay: z.delay,
              damage: z.damage,
              ownerName: e.name,
            });
          }
          this.audio.playEnemyTelegraph('cantor', { x: e.x, y: e.y + 1.6, z: e.z });
        }
      }

      e.stateTimer += dt;

      if (e.aiState === 'dead') {
        e.vx *= Math.exp(-7 * dt);
        e.vz *= Math.exp(-7 * dt);
        const moved = resolveHorizontalMovement(e.x, e.y, e.z, e.vx * dt, e.vz * dt, e.radius, true);
        e.x = moved.x;
        e.z = moved.z;
        e.rig.root.position.set(e.x, e.y, e.z);
        e.rig.updateVisuals(
          dt,
          this.elapsed,
          'dead',
          Math.min(1, e.stateTimer / e.stateDuration),
          0,
          false,
          e.hitFlash,
          null
        );
        if (e.stateTimer >= e.stateDuration) {
          this.scene.remove(e.rig.root);
          e.rig.dispose();
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.aiState === 'dormant') {
        e.rig.updateVisuals(
          dt,
          this.elapsed,
          'dormant',
          0,
          0,
          this.combat.markedEnemyId === e.id,
          e.hitFlash,
          null
        );
        continue;
      }

      const enemyPos = { x: e.x, y: e.y, z: e.z };
      const toPx = this.px - e.x;
      const toPz = this.pz - e.z;
      const distPlayer = Math.hypot(toPx, toPz) || 0.001;
      const dirX = toPx / distPlayer;
      const dirZ = toPz / distPlayer;
      const desiredYaw = Math.atan2(-dirX, -dirZ);

      // In Tutorial Lobby, Training Dummies stand calmly, face the player, take knockback/stagger/marks, and never attack!
      if (this.encounterMode === 'tutorial_lobby') {
        e.yaw += shortestAngleDiff(e.yaw, desiredYaw) * (1 - Math.exp(-6 * dt));
        if (e.knockbackTimer > 0) {
          const moved = resolveHorizontalMovement(e.x, e.y, e.z, e.vx * dt, e.vz * dt, e.radius, true);
          e.x = moved.x;
          e.z = moved.z;
        }
        if (e.aiState === 'stagger' && e.stateTimer >= e.stateDuration) {
          e.aiState = 'alert';
          e.stateTimer = 0;
        }
        e.rig.root.position.set(e.x, e.y, e.z);
        e.rig.root.rotation.y = e.yaw;
        e.rig.updateVisuals(
          dt,
          this.elapsed,
          e.aiState === 'stagger' ? 'stagger' : 'alert',
          e.aiState === 'stagger' ? Math.min(1, e.stateTimer / Math.max(0.1, e.stateDuration)) : 0,
          0,
          this.combat.markedEnemyId === e.id,
          e.hitFlash,
          null,
          0,
          false,
          getFractureMarkStacks(this.fractureMarks, e.id),
          false
        );
        if (
          (this.activeReapersMark && this.activeReapersMark.tetheredEnemyIds.includes(e.id)) ||
          this.soulReapTetherIds.includes(e.id)
        ) {
          tetherLinks.push({
            fromX: this.px,
            fromY: this.py + 1.15,
            fromZ: this.pz,
            toX: e.x,
            toY: e.y + 1.2,
            toZ: e.z,
          });
        }
        continue;
      }

      const los = hasLineOfSight(enemyPos, playerPos);

      // Track player retreat velocity & behind-lingering pressure for context-sensitive combat AI
      const playerAwaySpeed = this.vx * dirX + this.vz * dirZ;
      if (
        (playerAwaySpeed >= ENEMY_COMBAT_TUNING.retreatPressure.awaySpeedThreshold && distPlayer > 3.2) ||
        distPlayer > 6.2
      ) {
        e.retreatPressure = Math.min(
          1.5,
          e.retreatPressure + ENEMY_COMBAT_TUNING.retreatPressure.gainPerSecond * dt
        );
      } else {
        e.retreatPressure = Math.max(
          0,
          e.retreatPressure - ENEMY_COMBAT_TUNING.retreatPressure.decayPerSecond * dt
        );
      }

      const fwdX = -Math.sin(e.yaw);
      const fwdZ = -Math.cos(e.yaw);
      const facingDot = dirX * fwdX + dirZ * fwdZ;
      if (
        facingDot < -0.22 &&
        distPlayer < 4.5 &&
        (e.aiState === 'idle' || e.aiState === 'pursue' || e.aiState === 'strafe')
      ) {
        e.behindPressure = Math.min(
          2.0,
          e.behindPressure + ENEMY_COMBAT_TUNING.behindPressure.gainPerSecondBehind * dt
        );
      } else if (facingDot > 0.25) {
        e.behindPressure = Math.max(
          0,
          e.behindPressure - ENEMY_COMBAT_TUNING.behindPressure.decayPerSecondFront * dt
        );
      }

      let moveVx = 0;
      let moveVz = 0;
      let wantsToMove = false;
      let isSprinting = false;

      if (e.aiState === 'patrol') {
        if (distPlayer <= cfg.detectRange && los) {
          e.aiState = 'alert';
          e.stateTimer = 0;
          e.stateDuration = ENEMY_COMBAT_TUNING.alertDuration[e.variant];
          this.audio.playEnemyTelegraph(e.archetype, { x: e.x, y: e.y + 1.5, z: e.z });
        } else if (e.patrolPoints.length > 0) {
          if (e.patrolWaitTimer > 0) {
            e.patrolWaitTimer = Math.max(0, e.patrolWaitTimer - dt);
          } else {
            const wp = e.patrolPoints[e.patrolIndex % e.patrolPoints.length];
            const distWp = Math.hypot(wp.x - e.x, wp.z - e.z);
            if (distWp < 0.75) {
              e.patrolIndex = (e.patrolIndex + 1) % e.patrolPoints.length;
              e.patrolWaitTimer = 0.95;
            } else {
              wantsToMove = true;
              const steer = computeNavigationSteer(
                enemyPos,
                { x: wp.x, y: e.y, z: wp.z },
                e.radius,
                e.steerX,
                e.steerZ,
                e.strafeDir
              );
              e.steerX = steer.x;
              e.steerZ = steer.z;
              moveVx = steer.x * cfg.patrolSpeed;
              moveVz = steer.z * cfg.patrolSpeed;
              if (Math.hypot(steer.x, steer.z) > 0.05) {
                const patrolYaw = Math.atan2(-steer.x, -steer.z);
                e.yaw += shortestAngleDiff(e.yaw, patrolYaw) * (1 - Math.exp(-6.5 * dt));
              }
            }
          }
        }
      } else if (e.aiState === 'alert' || e.aiState === 'awakening') {
        e.yaw += shortestAngleDiff(e.yaw, desiredYaw) * (1 - Math.exp(-15 * dt));
        if (e.stateTimer >= e.stateDuration) {
          e.aiState = 'idle';
          e.stateTimer = 0;
        }
      } else if (e.aiState === 'reposition') {
        moveVx = e.repositionDirX * cfg.repositionSpeed;
        moveVz = e.repositionDirZ * cfg.repositionSpeed;
        e.yaw += shortestAngleDiff(e.yaw, desiredYaw) * (1 - Math.exp(-14 * dt));
        if (e.stateTimer >= e.stateDuration) {
          e.aiState = 'idle';
          e.stateTimer = 0;
          e.attackCooldown = Math.min(e.attackCooldown, isFlankerVariant(e.variant) ? 0.28 : 0.2);
        }
      } else if (e.aiState === 'stagger') {
        e.vx *= Math.exp(-8 * dt);
        e.vz *= Math.exp(-8 * dt);
        moveVx = e.vx;
        moveVz = e.vz;
        if (e.stateTimer >= e.stateDuration) {
          e.aiState = 'idle';
          e.stateTimer = 0;
        }
      } else if (e.aiState === 'telegraph') {
        const spec = getAttackSpec(e.variant, e.activeAttack ?? cfg.availableAttacks[0]);
        const step = spec.steps[e.attackStepIndex] ?? spec.steps[0];
        const progress = e.stateTimer / Math.max(0.01, e.stateDuration);

        // Modest velocity-predicted tracking during early anticipation, then STRICTLY LOCKED past trackingLockRatio!
        if (progress < step.trackingLockRatio) {
          const aim = computePredictedAimPoint(enemyPos, playerPos, this.vx, this.vz, e.variant);
          const ax = aim.x - e.x;
          const az = aim.z - e.z;
          const predYaw = Math.hypot(ax, az) > 0.05 ? Math.atan2(-ax, -az) : desiredYaw;
          const trackRate =
            isBossVariant(e.variant) || isFlankerVariant(e.variant) ? 10.5 : 8.8;
          e.yaw += shortestAngleDiff(e.yaw, predYaw) * (1 - Math.exp(-trackRate * dt));
          e.chargeDirX = -Math.sin(e.yaw);
          e.chargeDirZ = -Math.cos(e.yaw);
        }

        if (e.stateTimer >= e.stateDuration) {
          e.aiState = 'attack';
          e.stateTimer = 0;
          e.stateDuration = step.attackDuration;
          e.attackDealtDamage = false;
          const soundArch =
            isCasterVariant(e.variant)
              ? 'cantor'
              : isFlankerVariant(e.variant) ||
                step.animStyle === 'slam' ||
                step.animStyle === 'gap_closer' ||
                step.animStyle === 'judgment'
              ? 'lancer'
              : 'warden';
          this.audio.playEnemyAttack(soundArch, { x: e.x, y: e.y + 1.35, z: e.z });
        }
      } else if (e.aiState === 'attack') {
        const spec = getAttackSpec(e.variant, e.activeAttack ?? cfg.availableAttacks[0]);
        const step = spec.steps[e.attackStepIndex] ?? spec.steps[0];

        // Front-loaded lunge along locked attack direction (never tracks mid-swing!)
        const lungePhase =
          step.animStyle === 'gap_closer' || step.animStyle === 'stalker_pounce'
            ? e.stateTimer <= step.hitTime + 0.08
              ? 1.0
              : 0.35
            : e.stateTimer <= step.hitTime + 0.07
            ? 1.0
            : 0.22;
        moveVx = e.chargeDirX * step.lungeSpeed * lungePhase;
        moveVz = e.chargeDirZ * step.lungeSpeed * lungePhase;

        if (!e.attackDealtDamage && e.stateTimer >= step.hitTime) {
          e.attackDealtDamage = true;

          if (step.animStyle === 'void_bolt') {
            // Void Acolyte: Fire straight, non-homing Void Bolt only if line-of-sight is clear!
            if (hasLineOfSight(enemyPos, playerPos)) {
              this.spawnEnemyVoidBolt(e, e.chargeDirX, e.chargeDirZ, step.damage);
            }
          } else if (step.animStyle === 'abyssal_sigil') {
            // Void Acolyte: Place delayed Abyssal Sigil ground hazard with clear visible countdown!
            const sigilTarget = computeAbyssalSigilTarget(enemyPos, playerPos, this.vx, this.vz);
            this.spawnAbyssalSigil(e.id, e.name, sigilTarget.x, sigilTarget.y, sigilTarget.z);
            e.sigilCooldown = ENEMY_COMBAT_TUNING.acolyte.sigilCooldown;
          } else if (step.animStyle === 'void_pulse') {
            // Void Acolyte: Emergency short-range defensive knockback pulse (long cooldown!)
            this.vfx.spawnShockwaveRing(e.x, e.y, e.z, step.hitRange, DARK_MYTHIC_INT.voidViolet, 0.38, true);
            this.vfx.spawnBurst(e.x, e.y + 1.0, e.z, 14, DARK_MYTHIC_INT.voidVioletBright, 6.6, 0.85, -4);
            e.pulseCooldown = ENEMY_COMBAT_TUNING.acolyte.pulseCooldown;
            const landed = evaluateEnemyStepHit(
              step,
              enemyPos,
              e.chargeDirX,
              e.chargeDirZ,
              playerPos,
              PLAYER_RADIUS
            );
            if (landed) {
              this.hurtPlayer(step.damage, e.x, e.z, {
                category: 'enemy',
                sourceName: e.name,
                abilityName: formatAttackKindLabel('void_pulse'),
                attackKind: 'void_pulse',
                variant: e.variant,
                locationName: this.getCurrentLocationName(),
              });
              // Strong defensive knockback impulse to push close-range player back slightly
              this.vx = dirX * ENEMY_COMBAT_TUNING.acolyte.pulseKnockback;
              this.vz = dirZ * ENEMY_COMBAT_TUNING.acolyte.pulseKnockback;
            }
          } else {
            // Melee strike VFX & hit evaluation (Sentinel, Exemplar, Ash Stalker)
            const impactX = e.x + e.chargeDirX * (step.impactShockRadius > 0 ? 1.65 : 1.35);
            const impactZ = e.z + e.chargeDirZ * (step.impactShockRadius > 0 ? 1.65 : 1.35);
            if (step.animStyle === 'judgment') {
              this.vfx.spawnShockwaveRing(e.x, e.y, e.z, step.hitRange, DARK_MYTHIC_INT.dangerCoral, 0.5);
              this.vfx.spawnShockwaveRing(e.x, e.y, e.z, step.innerSafeRadius, DARK_MYTHIC_INT.spectralCyan, 0.38);
              this.vfx.spawnBurst(e.x, e.y + 0.6, e.z, 18, DARK_MYTHIC_INT.dangerCoral, 7.6, 1.0, -8);
              this.audio.playLand(1.45);
              this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.32);
            } else if (step.impactShockRadius > 0) {
              this.vfx.spawnShockwaveRing(
                impactX,
                e.y,
                impactZ,
                step.impactShockRadius,
                e.variant === 'exemplar' ? DARK_MYTHIC_INT.dangerCoral : DARK_MYTHIC_INT.emberGold,
                0.42
              );
              this.vfx.spawnBurst(impactX, e.y + 0.25, impactZ, 14, DARK_MYTHIC_INT.emberGold, 6.0, 0.85, -11);
              this.audio.playLand(1.3);
              this.camShakeTrauma = Math.min(1, this.camShakeTrauma + 0.22);
            } else if (
              step.animStyle === 'stalker_slash' ||
              step.animStyle === 'stalker_combo1' ||
              step.animStyle === 'stalker_combo2'
            ) {
              // Dual short-blade ember slash arcs synced to contact frame!
              const arcStep = step.animStyle === 'stalker_combo2' ? 2 : 1;
              this.vfx.spawnSlashArc(e.x, e.y, e.z, e.yaw, arcStep, DARK_MYTHIC_INT.dangerCoral);
              this.vfx.spawnBurst(impactX, e.y + 1.0, impactZ, 8, DARK_MYTHIC_INT.emberGold, 5.2, 0.7, -6);
            } else if (step.animStyle === 'stalker_pounce') {
              this.vfx.spawnSlashArc(e.x, e.y, e.z, e.yaw, 3, DARK_MYTHIC_INT.dangerCoral);
              this.vfx.spawnBurst(impactX, e.y + 0.85, impactZ, 12, DARK_MYTHIC_INT.dangerCoral, 6.2, 0.82, -7);
              this.vfx.spawnShockwaveRing(impactX, e.y, impactZ, 2.0, DARK_MYTHIC_INT.dangerCoral, 0.26);
            } else if (step.animStyle === 'gap_closer') {
              this.vfx.spawnBurst(impactX, e.y + 0.9, impactZ, 10, DARK_MYTHIC_INT.emberGold, 5.8, 0.82, -6);
              this.vfx.spawnShockwaveRing(impactX, e.y, impactZ, 2.2, DARK_MYTHIC_INT.emberGold, 0.26);
            } else if (step.animStyle === 'quick') {
              this.vfx.spawnBurst(impactX, e.y + 1.1, impactZ, 8, DARK_MYTHIC_INT.emberGoldBright, 4.5, 0.72, -5);
            } else {
              this.vfx.spawnShockwaveRing(impactX, e.y, impactZ, 2.4, DARK_MYTHIC_INT.emberGold, 0.28);
            }

            const landed = evaluateEnemyStepHit(
              step,
              enemyPos,
              e.chargeDirX,
              e.chargeDirZ,
              playerPos,
              PLAYER_RADIUS
            );
            if (landed) {
              e.attackLandedThisSequence = true;
              const attackKind = e.activeAttack ?? 'quick_slash';
              this.hurtPlayer(step.damage, e.x, e.z, {
                category: 'enemy',
                sourceName: e.name,
                abilityName: formatAttackKindLabel(attackKind),
                attackKind,
                variant: e.variant,
                locationName: this.getCurrentLocationName(),
              });
            }
          }
        }

        if (e.stateTimer >= e.stateDuration) {
          if (e.attackStepIndex + 1 < spec.steps.length) {
            e.attackStepIndex += 1;
            const nextStep = spec.steps[e.attackStepIndex];
            e.aiState = 'telegraph';
            e.stateTimer = 0;
            e.stateDuration = nextStep.telegraphDuration;
            e.attackDealtDamage = false;
            this.audio.playEnemyTelegraph(
              nextStep.animStyle === 'combo3' || isFlankerVariant(e.variant) ? 'lancer' : 'warden',
              { x: e.x, y: e.y + 1.4, z: e.z }
            );
          } else {
            const finishedKind = spec.kind;
            e.attackCooldown = Math.max(
              ENEMY_COMBAT_TUNING.globalCooldownFloor[e.variant],
              spec.cooldownAfter
            );
            if (finishedKind === 'sanctum_judgment') {
              e.specialCooldown = ENEMY_COMBAT_TUNING.exemplarSpecialCooldown;
            }
            e.activeAttack = null;
            e.attackStepIndex = 0;

            if (!isRangedVariant(e.variant)) {
              this.tokenPool.release(e.id);
              this.attackHandoffTimer = ENEMY_COMBAT_TUNING.multiEnemy.handoffGraceSeconds;
            }

            // Ash Stalker & The Hollow: brief evasive weave-out after certain close slashes
            const stalkerWeaveOut =
              isFlankerVariant(e.variant) &&
              (finishedKind === 'stalker_quick_slash' || finishedKind === 'stalker_dagger_combo') &&
              Math.random() < ENEMY_COMBAT_TUNING.stalker.postAttackRetreatChance;

            if (stalkerWeaveOut) {
              e.aiState = 'reposition';
              e.stateTimer = 0;
              e.stateDuration = ENEMY_COMBAT_TUNING.stalker.evadeDuration;
              const tangX = -dirZ * e.strafeDir;
              const tangZ = dirX * e.strafeDir;
              const outGoal = {
                x: e.x - dirX * 3.4 + tangX * 2.2,
                y: e.y,
                z: e.z - dirZ * 3.4 + tangZ * 2.2,
              };
              const st = computeNavigationSteer(enemyPos, outGoal, e.radius, 0, 0, e.strafeDir);
              e.repositionDirX = st.x;
              e.repositionDirZ = st.z;
              e.strafeDir *= -1;
              this.vfx.spawnBurst(e.x, e.y + 0.35, e.z, 6, DARK_MYTHIC_INT.emberGold, 3.6, 0.65, -6);
            } else {
              e.aiState = 'recover';
              e.stateTimer = 0;
              e.stateDuration =
                finishedKind === 'stalker_pounce' && !e.attackLandedThisSequence
                  ? ENEMY_COMBAT_TUNING.stalker.pounceMissRecovery
                  : spec.recoveryDuration;
            }
          }
        }
      } else if (e.aiState === 'recover') {
        e.yaw += shortestAngleDiff(e.yaw, desiredYaw) * (1 - Math.exp(-1.5 * dt));
        if (e.stateTimer >= e.stateDuration) {
          e.aiState = 'idle';
          e.stateTimer = 0;
        }
      } else if (isCasterVariant(e.variant)) {
        // === VOID ACOLYTE: Ranged Spellcaster & Area-Denial Loop ===
        let startedAction = false;
        const activeOwnSigils = this.hazards.filter((h) => h.ownerId === e.id).length;
        const meleeAllyThreatening = this.enemies.some(
          (other) =>
            other !== e &&
            other.aiState !== 'dead' &&
            !isRangedVariant(other.variant) &&
            (other.aiState === 'telegraph' || other.aiState === 'attack') &&
            Math.hypot(other.x - this.px, other.z - this.pz) <=
              ENEMY_COMBAT_TUNING.acolyte.meleeOverlapSafeDist
        );

        if (e.attackCooldown <= 0 && los) {
          const decision = selectVoidAcolyteAction({
            enemyPos,
            playerPos,
            lastAttack: e.lastAttack,
            consecutiveSame: e.consecutiveSameAttack,
            sigilCooldown: e.sigilCooldown,
            pulseCooldown: e.pulseCooldown,
            activeSigilCount: activeOwnSigils,
            meleeAllyThreateningPlayer: meleeAllyThreatening,
            retreatTimer: e.retreatTimer,
            roll: Math.random(),
          });

          if (decision.type === 'attack') {
            const chosen = decision.spec;
            startedAction = true;
            e.aiState = 'telegraph';
            e.activeAttack = chosen.kind;
            e.attackStepIndex = 0;
            e.attackLandedThisSequence = false;
            e.retreatTimer = Math.max(0, e.retreatTimer - 1.1);
            e.consecutiveSameAttack =
              e.lastAttack === chosen.kind ? e.consecutiveSameAttack + 1 : 1;
            e.lastAttack = chosen.kind;
            e.stateTimer = 0;
            e.stateDuration = chosen.steps[0].telegraphDuration;
            e.chargeDirX = dirX;
            e.chargeDirZ = dirZ;
            this.audio.playEnemyTelegraph('cantor', { x: e.x, y: e.y + 1.5, z: e.z });
          }
        }

        if (!startedAction) {
          wantsToMove = true;
          const antiStuck = updateAntiStuck(e.antiStuck, e.x, e.y, e.z, e.radius, true, dt);
          if (antiStuck.flipped) e.strafeDir *= -1;

          const posPlan = computeAcolytePositionGoal(enemyPos, playerPos, e.strafeDir, los, e.retreatTimer);
          if (posPlan.mode === 'retreat') {
            e.retreatTimer += dt;
          } else {
            e.retreatTimer = Math.max(0, e.retreatTimer - dt * 0.7);
          }

          let steerX = 0;
          let steerZ = 0;
          let speed = cfg.strafeSpeed;

          if (antiStuck.active) {
            e.aiState = 'pursue';
            steerX = antiStuck.dirX;
            steerZ = antiStuck.dirZ;
            speed = cfg.pursueSpeed;
          } else {
            const st = computeNavigationSteer(enemyPos, posPlan.goal, e.radius, e.steerX, e.steerZ, e.strafeDir);
            steerX = st.x;
            steerZ = st.z;
            if (posPlan.mode === 'retreat') {
              e.aiState = 'pursue';
              speed = cfg.pursueSpeed * 1.05;
            } else if (posPlan.mode === 'advance' || posPlan.mode === 'seek_los') {
              e.aiState = 'pursue';
              speed = cfg.pursueSpeed;
            } else {
              e.aiState = 'strafe';
              speed = cfg.strafeSpeed;
            }
          }

          e.steerX = steerX;
          e.steerZ = steerZ;
          moveVx = steerX * speed;
          moveVz = steerZ * speed;
          e.yaw += shortestAngleDiff(e.yaw, desiredYaw) * (1 - Math.exp(-9.5 * dt));
        }
      } else if (isFlankerVariant(e.variant)) {
        // === ASH STALKER: Fast Flanking Hunter Loop ===
        let startedAction = false;
        const playerThreateningClose =
          (this.combat.attackPhase === 'windup' || this.combat.attackPhase === 'active') &&
          distPlayer < 4.0;
        const playerInRecovery =
          this.combat.attackPhase === 'recovery' || this.specialAnimTimer > 0.04;

        // Occasional imperfect reactive evade when player swings at close range
        if (
          tryStalkerReactiveEvade(
            e.aiState,
            distPlayer,
            e.repositionCooldown,
            playerThreateningClose,
            Math.random()
          )
        ) {
          startedAction = true;
          e.aiState = 'reposition';
          e.stateTimer = 0;
          e.stateDuration = ENEMY_COMBAT_TUNING.stalker.evadeDuration;
          e.repositionCooldown = ENEMY_COMBAT_TUNING.stalker.reactiveEvadeCooldown;
          const tangX = -dirZ * e.strafeDir;
          const tangZ = dirX * e.strafeDir;
          const evadeGoal = {
            x: e.x + tangX * 3.4 - dirX * 1.6,
            y: e.y,
            z: e.z + tangZ * 3.4 - dirZ * 1.6,
          };
          const st = computeNavigationSteer(enemyPos, evadeGoal, e.radius, 0, 0, e.strafeDir);
          e.repositionDirX = st.x;
          e.repositionDirZ = st.z;
          e.strafeDir *= -1;
          this.vfx.spawnBurst(e.x, e.y + 0.4, e.z, 8, DARK_MYTHIC_INT.emberGold, 4.2, 0.7, -6);
        } else if (e.attackCooldown <= 0 && los && this.attackHandoffTimer <= 0) {
          const decision = selectAshStalkerAction({
            enemyPos,
            enemyYaw: e.yaw,
            playerPos,
            lastAttack: e.lastAttack,
            consecutiveSame: e.consecutiveSameAttack,
            playerInRecovery,
            orbitTimer: e.orbitTimer,
            repositionCooldown: e.repositionCooldown,
            roll: Math.random(),
          });

          if (decision.type === 'attack') {
            const hasToken = this.tokenPool.acquire(e.id);
            if (hasToken) {
              const chosen = decision.spec;
              startedAction = true;
              e.orbitTimer = 0;
              e.aiState = 'telegraph';
              e.activeAttack = chosen.kind;
              e.attackStepIndex = 0;
              e.attackLandedThisSequence = false;
              e.consecutiveSameAttack =
                e.lastAttack === chosen.kind ? e.consecutiveSameAttack + 1 : 1;
              e.lastAttack = chosen.kind;
              e.stateTimer = 0;
              e.stateDuration = chosen.steps[0].telegraphDuration;
              e.chargeDirX = dirX;
              e.chargeDirZ = dirZ;
              this.audio.playEnemyTelegraph('lancer', { x: e.x, y: e.y + 1.35, z: e.z });
            }
          }
        }

        if (!startedAction) {
          wantsToMove = true;
          e.orbitTimer += dt;
          const waitingOnAlly = !this.tokenPool.has(e.id) && this.tokenPool.activeCount() > 0;
          const antiStuck = updateAntiStuck(e.antiStuck, e.x, e.y, e.z, e.radius, true, dt);
          if (antiStuck.flipped) e.strafeDir *= -1;

          const allyMelee = this.enemies.find(
            (other) => other !== e && other.aiState !== 'dead' && !isRangedVariant(other.variant)
          );
          const pFwdX = -Math.sin(this.playerYaw);
          const pFwdZ = -Math.cos(this.playerYaw);
          const readyToCutIn =
            !waitingOnAlly &&
            (e.orbitTimer >= ENEMY_COMBAT_TUNING.stalker.maxOrbitSeconds * 0.72 || playerInRecovery);

          let steerX = 0;
          let steerZ = 0;
          let speed = cfg.pursueSpeed;

          if (antiStuck.active) {
            e.aiState = 'pursue';
            steerX = antiStuck.dirX;
            steerZ = antiStuck.dirZ;
            speed = cfg.pursueSpeed;
          } else if (!los || distPlayer > 6.4) {
            // Fast flanking sprint burst to close distance at an angle!
            e.aiState = 'pursue';
            isSprinting = distPlayer >= ENEMY_COMBAT_TUNING.sprintPursueThreshold[e.variant];
            const flankGoal = computeStalkerFlankGoal(
              enemyPos,
              playerPos,
              pFwdX,
              pFwdZ,
              allyMelee ? { x: allyMelee.x, y: allyMelee.y, z: allyMelee.z } : null,
              e.strafeDir,
              readyToCutIn
            );
            const st = computeNavigationSteer(enemyPos, flankGoal, e.radius, e.steerX, e.steerZ, e.strafeDir);
            steerX = st.x;
            steerZ = st.z;
            speed = isSprinting ? cfg.sprintPursueSpeed : cfg.pursueSpeed;
          } else {
            // Agile lateral circling / cutting into player's blind flank
            const flankGoal = computeStalkerFlankGoal(
              enemyPos,
              playerPos,
              pFwdX,
              pFwdZ,
              allyMelee ? { x: allyMelee.x, y: allyMelee.y, z: allyMelee.z } : null,
              e.strafeDir,
              readyToCutIn
            );
            const st = computeNavigationSteer(enemyPos, flankGoal, e.radius, e.steerX, e.steerZ, e.strafeDir);
            steerX = st.x;
            steerZ = st.z;
            if (readyToCutIn) {
              e.aiState = 'pursue';
              isSprinting = distPlayer > 4.2;
              speed = isSprinting ? cfg.sprintPursueSpeed * 0.94 : cfg.pursueSpeed;
            } else {
              e.aiState = 'strafe';
              speed = cfg.strafeSpeed;
            }
          }

          e.steerX = steerX;
          e.steerZ = steerZ;
          moveVx = steerX * speed;
          moveVz = steerZ * speed;

          const targetFaceYaw =
            (!los || isSprinting) && Math.hypot(steerX, steerZ) > 0.1
              ? Math.atan2(-steerX, -steerZ)
              : desiredYaw;
          e.yaw += shortestAngleDiff(e.yaw, targetFaceYaw) * (1 - Math.exp(-12.5 * dt));
        }
      } else {
        // === CHAPEL SENTINEL & SANCTUM EXEMPLAR (Preserved M4 combat AI!) ===
        let startedAction = false;

        if (e.attackCooldown <= 0 && los) {
          const decision = selectSentinelCombatAction({
            variant: e.variant,
            enemyPos,
            enemyYaw: e.yaw,
            playerPos,
            lastAttack: e.lastAttack,
            consecutiveSame: e.consecutiveSameAttack,
            behindPressure: e.behindPressure,
            repositionCooldown: e.repositionCooldown,
            retreatPressure: e.retreatPressure,
            specialCooldown: e.specialCooldown,
            roll: Math.random(),
          });

          if (decision.type === 'reposition') {
            startedAction = true;
            e.aiState = 'reposition';
            e.stateTimer = 0;
            e.stateDuration = ENEMY_COMBAT_TUNING.behindPressure.repositionDuration;
            e.behindPressure = 0;
            e.repositionCooldown = ENEMY_COMBAT_TUNING.behindPressure.repositionCooldown;
            const tangX = -dirZ * e.strafeDir;
            const tangZ = dirX * e.strafeDir;
            const repoGoal = {
              x: e.x - dirX * 3.0 + tangX * 1.8,
              y: e.y,
              z: e.z - dirZ * 3.0 + tangZ * 1.8,
            };
            const st = computeNavigationSteer(enemyPos, repoGoal, e.radius, 0, 0, e.strafeDir);
            e.repositionDirX = st.x;
            e.repositionDirZ = st.z;
            e.strafeDir *= -1;
            this.vfx.spawnBurst(e.x, e.y + 0.3, e.z, 8, 0xcbd5e1, 3.8, 0.7, -7);
          } else if (decision.type === 'attack' && this.attackHandoffTimer <= 0) {
            const hasToken = this.tokenPool.acquire(e.id);
            if (hasToken) {
              const chosen = decision.spec;
              startedAction = true;
              e.aiState = 'telegraph';
              e.activeAttack = chosen.kind;
              e.attackStepIndex = 0;
              e.attackLandedThisSequence = false;
              e.consecutiveSameAttack =
                e.lastAttack === chosen.kind ? e.consecutiveSameAttack + 1 : 1;
              e.lastAttack = chosen.kind;
              e.stateTimer = 0;
              e.stateDuration = chosen.steps[0].telegraphDuration;
              e.chargeDirX = dirX;
              e.chargeDirZ = dirZ;
              if (chosen.kind === 'gap_closer') {
                e.retreatPressure *= 0.35;
              }
              this.audio.playEnemyTelegraph(
                chosen.kind === 'overhead_slam' ||
                  chosen.kind === 'gap_closer' ||
                  chosen.kind === 'sanctum_judgment'
                  ? 'lancer'
                  : 'warden',
                { x: e.x, y: e.y + 1.45, z: e.z }
              );
            }
          }
        }

        if (!startedAction) {
          wantsToMove = true;
          const waitingOnAlly = !this.tokenPool.has(e.id) && this.tokenPool.activeCount() > 0;
          const antiStuck = updateAntiStuck(e.antiStuck, e.x, e.y, e.z, e.radius, true, dt);
          if (antiStuck.flipped) {
            e.strafeDir *= -1;
          }

          let steerX = 0;
          let steerZ = 0;
          let speed = cfg.pursueSpeed;

          if (antiStuck.active) {
            e.aiState = 'pursue';
            steerX = antiStuck.dirX;
            steerZ = antiStuck.dirZ;
            speed = cfg.pursueSpeed;
          } else if (waitingOnAlly) {
            const activeAlly = this.enemies.find(
              (other) => other !== e && other.aiState !== 'dead' && this.tokenPool.has(other.id)
            );
            const flankGoal = computeFlankGoal(
              enemyPos,
              playerPos,
              activeAlly ? { x: activeAlly.x, y: activeAlly.y, z: activeAlly.z } : null,
              e.strafeDir
            );
            const distFlank = Math.hypot(flankGoal.x - e.x, flankGoal.z - e.z);
            const st = computeNavigationSteer(enemyPos, flankGoal, e.radius, e.steerX, e.steerZ, e.strafeDir);
            steerX = st.x;
            steerZ = st.z;
            if (distPlayer > ENEMY_COMBAT_TUNING.multiEnemy.flankSprintDistance || distFlank > 4.2) {
              e.aiState = 'pursue';
              isSprinting = true;
              speed = cfg.sprintPursueSpeed * 0.94;
            } else {
              e.aiState = distFlank > 1.8 ? 'pursue' : 'strafe';
              speed = distFlank > 1.8 ? cfg.pursueSpeed * 0.92 : cfg.strafeSpeed * 1.15;
            }
          } else if (!los || distPlayer > cfg.preferredMaxDist) {
            e.aiState = 'pursue';
            const chaseGoal =
              los && distPlayer > 3.6
                ? (() => {
                    const pred = computePredictedAimPoint(enemyPos, playerPos, this.vx, this.vz, e.variant);
                    return { x: pred.x, y: this.py, z: pred.z };
                  })()
                : playerPos;
            const st = computeNavigationSteer(enemyPos, chaseGoal, e.radius, e.steerX, e.steerZ, e.strafeDir);
            steerX = st.x;
            steerZ = st.z;
            isSprinting = distPlayer >= ENEMY_COMBAT_TUNING.sprintPursueThreshold[e.variant];
            speed = isSprinting ? cfg.sprintPursueSpeed : cfg.pursueSpeed;
          } else if (distPlayer < cfg.preferredMinDist - 0.45) {
            e.aiState = 'strafe';
            const tangX = -dirZ * e.strafeDir;
            const tangZ = dirX * e.strafeDir;
            const backGoal = {
              x: e.x - dirX * 1.6 + tangX * 1.5,
              y: e.y,
              z: e.z - dirZ * 1.6 + tangZ * 1.5,
            };
            const st = computeNavigationSteer(enemyPos, backGoal, e.radius, e.steerX, e.steerZ, e.strafeDir);
            steerX = st.x;
            steerZ = st.z;
            speed = cfg.strafeSpeed;
          } else {
            e.aiState = 'strafe';
            const tangX = -dirZ * e.strafeDir;
            const tangZ = dirX * e.strafeDir;
            const orbitGoal = {
              x: e.x + tangX * 2.4 + dirX * 0.45,
              y: e.y,
              z: e.z + tangZ * 2.4 + dirZ * 0.45,
            };
            const st = computeNavigationSteer(enemyPos, orbitGoal, e.radius, e.steerX, e.steerZ, e.strafeDir);
            steerX = st.x;
            steerZ = st.z;
            speed = cfg.strafeSpeed;
          }

          const tetherSlow =
            this.activeReapersMark && this.activeReapersMark.tetheredEnemyIds.includes(e.id)
              ? REAPERS_MARK_CONFIG.enemyMoveSlowMult
              : 1.0;
          e.steerX = steerX;
          e.steerZ = steerZ;
          moveVx = steerX * speed * tetherSlow;
          moveVz = steerZ * speed * tetherSlow;

          const targetFaceYaw =
            (!los || isSprinting) && Math.hypot(steerX, steerZ) > 0.1
              ? Math.atan2(-steerX, -steerZ)
              : desiredYaw;
          e.yaw += shortestAngleDiff(e.yaw, targetFaceYaw) * (1 - Math.exp(-10.5 * dt));
        }
      }

      if (e.aiState === 'patrol' && wantsToMove) {
        const patrolStuck = updateAntiStuck(e.antiStuck, e.x, e.y, e.z, e.radius, true, dt);
        if (patrolStuck.flipped) {
          e.patrolIndex = (e.patrolIndex + 1) % Math.max(1, e.patrolPoints.length);
        }
      } else if (!wantsToMove) {
        updateAntiStuck(e.antiStuck, e.x, e.y, e.z, e.radius, false, dt);
      }

      // Soft separation between Sentinels so they flank cleanly instead of stacking
      for (const other of this.enemies) {
        if (other === e || other.aiState === 'dead') continue;
        const sx = e.x - other.x;
        const sz = e.z - other.z;
        const sd = Math.hypot(sx, sz);
        const minSep = e.radius + other.radius + 0.95;
        if (sd > 0.001 && sd < minSep) {
          const push = (minSep - sd) * 4.2;
          moveVx += (sx / sd) * push;
          moveVz += (sz / sd) * push;
        }
      }

      // Gentle player-body pushback so Sentinel never overlaps inside the player mesh
      const minBodyDist = e.radius + PLAYER_RADIUS + 0.15;
      if (distPlayer < minBodyDist && distPlayer > 0.001 && e.aiState !== 'attack') {
        const pushOut = (minBodyDist - distPlayer) * 4.0;
        moveVx -= dirX * pushOut;
        moveVz -= dirZ * pushOut;
      }

      // M9.2 Check Conduit empowerment link (modest speed boost + visual tether)
      let conduitProtected = false;
      if (e.variant !== 'conduit') {
        const prot = evaluateConduitProtection(
          {
            id: e.id,
            variant: e.variant,
            x: e.x,
            z: e.z,
            alive: true,
            staggered: e.aiState === 'stagger',
          },
          conduitCandidates
        );
        if (prot.linked && prot.sourceConduitId) {
          conduitProtected = true;
          const src = conduitCandidates.find((c) => c.id === prot.sourceConduitId);
          if (src) {
            tetherLinks.push({
              fromX: src.x,
              fromY: src.y + 1.55,
              fromZ: src.z,
              toX: e.x,
              toY: e.y + 1.25,
              toZ: e.z,
            });
          }
          if (e.aiState === 'pursue' || e.aiState === 'strafe') {
            moveVx *= 1 + CONDUIT_SPEED_BONUS;
            moveVz *= 1 + CONDUIT_SPEED_BONUS;
          }
        }
      }

      // Blend active player-induced knockback velocity for crisp Hades shove + Wall Slam physics!
      let knockbackSpeed = 0;
      if (e.knockbackTimer > 0) {
        moveVx += e.vx;
        moveVz += e.vz;
        knockbackSpeed = Math.hypot(e.vx, e.vz);
      }

      const resolved = resolveHorizontalMovement(e.x, e.y, e.z, moveVx * dt, moveVz * dt, e.radius, true);
      e.x = resolved.x;
      e.z = resolved.z;
      const gY = groundHeightAt(e.x, e.z, e.y + 0.45);
      if (gY !== null) e.y = gY;

      // Hades Signature Wall Slam: slamming knocked-back enemies into walls/pillars deals bonus damage + poise!
      if (resolved.collided && e.knockbackTimer > 0) {
        const wallSlam = evaluateWallSlam({
          collided: resolved.collided,
          knockbackActive: e.knockbackTimer > 0,
          impactSpeed: knockbackSpeed,
          wallSlamCooldown: e.wallSlamCooldown,
          isBoss: isBossVariant(e.variant),
        });
        if (wallSlam.triggered) {
          e.wallSlamCooldown = wallSlam.nextCooldownSec;
          e.knockbackTimer = 0;
          e.vx = 0;
          e.vz = 0;
          this.vfx.spawnShockwaveRing(e.x, e.y + 0.2, e.z, 2.2, 0xfbbf24, 0.32);
          this.vfx.spawnBurst(e.x, e.y + 1.1, e.z, 12, 0xf59e0b, 5.8, 0.8, -8);
          this.audio.playHitImpact(true, { x: e.x, y: e.y + 1.1, z: e.z });
          this.damageEnemy(e, wallSlam.bonusDamage, 0, 0.036, 0.22, 0xfbbf24, {
            kind: 'generic',
            hitKey: `wall_slam_${e.id}_${Math.round(this.elapsed * 20)}`,
            recursionDepth: 1,
          });
          if (e.hp > 0) {
            this.spawnDamagePopup(e.x, e.y + 2.35, e.z, wallSlam.bonusDamage, 'stagger', 'WALL SLAM!', false, 0, -1);
            const poiseRes = applyEnemyPoiseDamage(
              e,
              e.variant,
              wallSlam.bonusPoise,
              e.aiState === 'attack'
            );
            if (poiseRes.staggered) {
              e.aiState = 'stagger';
              e.activeAttack = null;
              e.attackStepIndex = 0;
              e.stateTimer = 0;
              e.stateDuration = cfg.staggerDuration;
              this.tokenPool.release(e.id);
            }
          }
        }
      }

      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;
      const progress = Math.min(1, e.stateTimer / Math.max(0.01, e.stateDuration));

      let activeAnimStyle: AttackStepAnimStyle | null = null;
      let lockRatio = 0.56;
      if (e.activeAttack && (e.aiState === 'telegraph' || e.aiState === 'attack')) {
        const spec = getAttackSpec(e.variant, e.activeAttack);
        const step = spec.steps[e.attackStepIndex] ?? spec.steps[0];
        activeAnimStyle = step.animStyle;
        lockRatio = step.trackingLockRatio;

        // Collect crisp Hades ground danger-zone telegraph during enemy windup
        if (e.aiState === 'telegraph') {
          const dangerRadius =
            step.impactShockRadius > 0
              ? step.impactShockRadius
              : Math.max(1.35, step.hitRange * 0.52);
          const isHeavy = isBossVariant(e.variant) || e.variant === 'warden' || dangerRadius >= 2.2;
          const forwardShift =
            step.impactShockRadius > 0 && step.hitArcCos <= -0.5
              ? 0
              : step.lungeSpeed > 4
              ? Math.min(2.6, step.hitRange * 0.55)
              : step.hitRange * 0.35;
          this.enemyTelegraphScratch.push({
            x: e.x + e.chargeDirX * forwardShift,
            y: e.y,
            z: e.z + e.chargeDirZ * forwardShift,
            radius: dangerRadius,
            progress,
            isHeavy,
          });
        }
      }

      e.rig.updateVisuals(
        dt,
        this.elapsed,
        e.aiState,
        progress,
        Math.hypot(moveVx, moveVz),
        this.combat.markedEnemyId === e.id,
        e.hitFlash,
        activeAnimStyle,
        lockRatio,
        isSprinting,
        getFractureMarkStacks(this.fractureMarks, e.id),
        conduitProtected
      );

      // Rift Scythe (F) Reaper's Mark & (E) Soul Tether: live 3D Soul Chain tether beams!
      if (
        (this.activeReapersMark && this.activeReapersMark.tetheredEnemyIds.includes(e.id)) ||
        this.soulReapTetherIds.includes(e.id)
      ) {
        tetherLinks.push({
          fromX: this.px,
          fromY: this.py + 1.15,
          fromZ: this.pz,
          toX: e.x,
          toY: e.y + 1.2,
          toZ: e.z,
        });
      }
    }
    this.vfx.syncConduitTethers(tetherLinks);
    this.vfx.syncEnemyTelegraphs(this.enemyTelegraphScratch, this.elapsed);
    this.enemyTelegraphScratch.length = 0;
  }

  // === VISUAL SYNC, SKELETAL ANIMATION STATE MACHINE & CAMERA ===
  private updatePresentation(dt: number): void {
    // Decay visual juice timers in real dt (even during hitstop!)
    if (this.playerHitFlash > 0) {
      this.playerHitFlash = Math.max(0, this.playerHitFlash - dt * 5.5);
      this.playerRig.setHitFlash(this.playerHitFlash);
    }
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.camShakeTrauma > 0) this.camShakeTrauma = Math.max(0, this.camShakeTrauma - dt * 2.4);
    if (this.lastResidueGain) {
      this.lastResidueGain.timer = Math.max(0, this.lastResidueGain.timer - dt);
      if (this.lastResidueGain.timer <= 0) {
        this.lastResidueGain = null;
      }
    }

    // Delayed trailing damage ghost HP bar
    if (this.ghostHp > this.combat.hp) {
      this.ghostHp = Math.max(this.combat.hp, this.ghostHp - 36 * dt);
    } else {
      this.ghostHp = this.combat.hp;
    }

    // Squash & stretch recovery
    const sqDamp = 1 - Math.exp(-14 * dt);
    this.squashX += (1 - this.squashX) * sqDamp;
    this.squashY += (1 - this.squashY) * sqDamp;

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.scale.set(this.squashX, this.squashY, this.squashX);

    // Contact shadow fades softly with height above ground (slightly stronger grounding in Urban Garage)
    const floorUnder = groundHeightAt(this.px, this.pz, this.py + 0.1) ?? 0;
    const heightAbove = Math.max(0, this.py - floorUnder);
    this.playerRig.contactShadow.position.y = 0.02 - heightAbove;
    const baseShadowOpacity = this.activeWorld === 'urban_garage' ? 0.70 : 0.52;
    (this.playerRig.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.08,
      baseShadowOpacity - heightAbove * 0.16
    );

    // Spin Mage focus rings smoothly
    if (this.combat.form === 'mage' && this.playerRig.mageFocuses.length >= 2) {
      this.playerRig.mageFocuses[0].rotation.z = this.elapsed * 2.6;
      this.playerRig.mageFocuses[1].rotation.z = -this.elapsed * 2.6;
    }

    // Skeletal Animation State Machine (smooth 3-tier locomotion + responsive cancelable special poses)
    if (this.specialAnimTimer > 0) {
      this.specialAnimTimer = Math.max(0, this.specialAnimTimer - dt);
      if (this.specialAnimTimer === 0) this.specialAnimClip = null;
    }

    if (this.phase === 'playing' && this.combat.hp > 0) {
      const horizSpeed = Math.hypot(this.vx, this.vz);
      const isSprintHeld = this.keys.has('ShiftLeft');

      // Allow Land and late MageCast/MageVeil tails to blend immediately into locomotion when moving
      if (this.specialAnimClip === 'Land' && horizSpeed > 1.2) {
        this.specialAnimClip = null;
        this.specialAnimTimer = 0;
      } else if (
        (this.specialAnimClip === 'MageCast' || this.specialAnimClip === 'MageVeil') &&
        this.specialAnimTimer < 0.08 &&
        horizSpeed > 2.0
      ) {
        this.specialAnimClip = null;
        this.specialAnimTimer = 0;
      }

      if (this.combat.attackPhase !== 'none') {
        // Attack clip already triggered on swing start
      } else if (this.combat.specialCharging) {
        if (this.combat.weapon === 'void_reapers') {
          this.playerRig.playClip('VrNullshotCharge', 0.06, 1.0, true);
        } else {
          this.playerRig.playClip('GbRuptureCharge', 0.08, 1.0, true);
        }
      } else if (this.specialAnimClip) {
        // Special one-shot clip active
      } else if (this.combat.dashTimer > 0) {
        this.playerRig.playClip('Dash', 0.045, 1.15, false);
      } else if (!this.grounded) {
        if (this.vy > 1.0) this.playerRig.playClip('Jump', 0.07, 1.0, false);
        else this.playerRig.playClip('Fall', 0.11, 1.0, false);
      } else {
        const nextTier = selectLocomotionTier(horizSpeed, this.locomotionTier, isSprintHeld);
        this.locomotionTier = nextTier;
        const rate = computeLocomotionPlaybackRate(nextTier, horizSpeed);
        const fade = nextTier === 'Idle' ? 0.14 : nextTier === 'Sprint' ? 0.09 : 0.1;
        this.playerRig.playClip(nextTier, fade, rate, false);
      }
    } else if (this.phase === 'title') {
      this.locomotionTier = 'Idle';
      this.playerRig.playClip('Idle', 0.2, 0.85, false);
    }

    // Advance skeletal AnimationMixer (paused during hitstop freeze for crispy impact!)
    const animDt = this.hitstopTimer > 0 ? 0 : dt;
    this.playerRig.update(animDt);

    // Synchronize stone footsteps directly to animated skeletal foot-contact frames
    if (
      this.phase === 'playing' &&
      this.playerRig.isLoaded &&
      this.grounded &&
      this.combat.dashTimer <= 0 &&
      this.combat.attackPhase === 'none' &&
      animDt > 0
    ) {
      const phaseInfo = this.playerRig.getLocomotionPhase();
      if (phaseInfo && phaseInfo.tier !== 'Idle') {
        if (phaseInfo.tier === this.lastLocoTier) {
          const contact = detectFootContact(phaseInfo.tier, this.lastLocoPhase, phaseInfo.phase);
          if (contact.triggered) {
            const cadence =
              phaseInfo.tier === 'Sprint' ? 'sprint' : phaseInfo.tier === 'Run' ? 'run' : 'walk';
            this.audio.playFootstep(cadence, contact.foot ?? 'left');
          }
        }
        this.lastLocoTier = phaseInfo.tier;
        this.lastLocoPhase = phaseInfo.phase;
      } else {
        this.lastLocoTier = 'Idle';
        this.lastLocoPhase = 0;
      }
    }

    // Decay environmental lore caption & story radio comm timers
    if (this.loreTimer > 0) {
      this.loreTimer = Math.max(0, this.loreTimer - dt);
    }
    if (this.storyCommTimer > 0) {
      this.storyCommTimer = Math.max(0, this.storyCommTimer - dt);
      if (this.storyCommTimer <= 0) {
        this.storyComm = null;
      }
    }

    // Smoothly transition atmospheric fog tint/density across regions (preserve authored fog in Hub & Urban Chambers)
    if (this.scene.fog instanceof THREE.FogExp2) {
      if (this.activeWorld === 'chapel') {
        const targetRegion = this.encounterMode === 'main' ? this.adventure.currentRegion : 'cloister';
        const regSpec = ADVENTURE_REGIONS[targetRegion];
        this._fogTargetColor.setHex(regSpec.fogHex);
        const fogBlend = 1 - Math.exp(-1.8 * dt);
        this.scene.fog.color.lerp(this._fogTargetColor, fogBlend);
        this.scene.fog.density += (regSpec.fogDensity - this.scene.fog.density) * fogBlend;
      } else if (this.activeWorld === 'urban_garage') {
        this._fogTargetColor.setHex(0x11151b);
        const fogBlend = 1 - Math.exp(-2.4 * dt);
        this.scene.fog.color.lerp(this._fogTargetColor, fogBlend);
        this.scene.fog.density += (0.017 - this.scene.fog.density) * fogBlend;
      }
    }

    // Advance floating world-space damage popups with ballistic launch & exponential drag
    for (let i = this.damagePopups.length - 1; i >= 0; i--) {
      if (!stepDamagePopup(this.damagePopups[i], dt)) {
        this.damagePopups.splice(i, 1);
      }
    }

    // Update subtle soft-target ground indicator ring beneath current soft-targeted enemy
    const currentSoftTarget =
      this.phase === 'playing' && this.encounterMode !== 'anchor_hub'
        ? this.findNearestEnemyInFront(12.5, 0.25)
        : null;
    if (currentSoftTarget) {
      this.softTargetRing.visible = true;
      this.softTargetRing.position.set(currentSoftTarget.x, currentSoftTarget.y + 0.05, currentSoftTarget.z);
      const baseRadius = currentSoftTarget.radius * 1.42;
      const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.04;
      this.softTargetRing.scale.setScalar(baseRadius * pulse);
      this.softTargetRing.rotation.z = this.elapsed * 0.9;
      this.softTargetRingMat.opacity = this.combat.markedEnemyId === currentSoftTarget.id ? 0.68 : 0.42;
    } else {
      this.softTargetRing.visible = false;
    }

    // Keep playerAccentLight off so no glow emanates from the character's neck/torso
    this.playerAccentLight.intensity = 0;
    this.playerAccentLight.visible = false;
    this.vfx.updatePhaseVeil(this.combat.veilActiveTimer, this.px, this.py, this.pz, this.elapsed);

    // Sync 3D Hades Cast (hero shoulder crystals, enemy Boiling Blood crystals, floor light pillars) & Call Aura
    this._lodgedScratch.length = 0;
    for (const [enemyId, entry] of this.hadesSkills.lodgedByEnemy.entries()) {
      const target = this.enemies.find((en) => en.id === enemyId && en.aiState !== 'dead');
      if (target) {
        this._lodgedScratch.push({
          x: target.x,
          y: target.y,
          z: target.z,
          count: entry.count,
          radius: target.radius,
        });
      }
    }
    this._droppedScratch.length = 0;
    for (let i = 0; i < this.hadesSkills.droppedCrystals.length; i++) {
      const c = this.hadesSkills.droppedCrystals[i];
      this._droppedScratch.push({ x: c.x, y: c.y, z: c.z, age: c.age });
    }
    this.vfx.syncHadesSkillsVisuals({
      showHeroCrystals: false,
      availableCrystals: this.hadesSkills.availableCrystals,
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      playerYaw: this.playerYaw,
      lodged: this._lodgedScratch,
      dropped: this._droppedScratch,
      callActive: this.hadesSkills.callActive,
      callIsGreater: this.hadesSkills.callIsGreater,
      callRemainingRatio:
        this.hadesSkills.callDuration > 0
          ? Math.max(0, Math.min(1, this.hadesSkills.callRemaining / this.hadesSkills.callDuration))
          : 0,
    });

    this.vfx.update(dt, this.px, this.py, this.pz, this.camera.position.x, this.camera.position.z);
    if (this.activeWorld === 'anchor_hub' && this.anchorHub) {
      this.anchorHub.update(dt, this.elapsed);
    } else if (isNewUrbanChamberId(this.activeWorld)) {
      this.newUrbanChambers[this.activeWorld]?.update(dt, this.elapsed);
    } else if (this.activeWorld === 'urban_garage' && this.urbanGarage) {
      this.urbanGarage.update(dt, this.elapsed);
    } else if (this.activeWorld === 'urban_subway' && this.urbanSubway) {
      this.urbanSubway.update(dt, this.elapsed);
    } else if (this.activeWorld === 'urban_rooftop' && this.urbanRooftop) {
      this.urbanRooftop.update(dt, this.elapsed);
    } else {
      this.chapel.update(dt, this.elapsed, this.getChapelVisualState());
    }
    this.chamberDoors?.update(this.elapsed);

    // Update camera
    if (this.phase === 'title') {
      this.vfx.updateAimReticle(false, 0, 0, 0, 0, 0, 0, 0, false, this.elapsed);
      this.positionTitleCamera(this.elapsed);
    } else {
      this.vfx.updateAimReticle(false, 0, 0, 0, 0, 0, 0, 0, false, this.elapsed);
      this.updateGameplayCamera(dt);
    }

    // Sync 3D spatial audio listener to active camera & advance ambient resonance
    this.camera.getWorldDirection(this._v2);
    this.audio.updateListener(
      { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
      { x: this._v2.x, y: this._v2.y, z: this._v2.z },
      { x: this.camera.up.x, y: this.camera.up.y, z: this.camera.up.z }
    );
    this.audio.updateAmbience(dt, { x: this.px, y: this.py, z: this.pz });
  }

  /**
   * Diegetic Concept-Sheet Title Shot: frames the streetwear protagonist in Sector B2
   * with twin glowing cyan Spectral Daggers on the right-center foreground against wet concrete,
   * red/cyan anomaly signage, and the active B2 Rift, leaving calm negative space on the left.
   */
  private positionTitleCamera(elapsed: number): void {
    const swayX = Math.sin(elapsed * 0.3) * 0.24;
    const swayY = Math.cos(elapsed * 0.22) * 0.08;
    if (isUrbanWorld(this.activeWorld)) {
      this.camera.position.set(-1.35 + swayX, 2.05 + swayY, 12.6);
      this.camera.lookAt(1.35, 1.32, 2.2);
      if (Math.abs(this.camera.fov - 52) > 0.1) {
        this.camera.fov = 52;
        this.camera.updateProjectionMatrix();
      }
      return;
    }
    this.camera.position.set(-2.75 + swayX, 2.4 + swayY, PLAYER_SPAWN.z + 3.8);
    this.camera.lookAt(2.45, 2.95, PLAYER_SPAWN.z - 16.5);
    if (Math.abs(this.camera.fov - 56) > 0.1) {
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateGameplayCamera(dt: number): void {
    // Dynamic crowd pullback in 3rd-person when surrounded by enemies
    let nearbyEnemies = 0;
    if (this.encounterMode !== 'anchor_hub') {
      for (const e of this.enemies) {
        if (e.aiState === 'dead' || e.aiState === 'dormant') continue;
        if (Math.hypot(e.x - this.px, e.z - this.pz) < 11) {
          nearbyEnemies += 1;
        }
      }
    }
    const targetCrowd = Math.min(
      THIRD_PERSON_CAMERA_CONFIG.maxCrowdPullback,
      Math.max(0, nearbyEnemies - 1) * 0.38
    );
    this.camCrowdDist += (targetCrowd - this.camCrowdDist) * (1 - Math.exp(-4.5 * dt));

    const isHub = this.encounterMode === 'anchor_hub';
    const rawPose = computeThirdPersonCameraPose({
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      yaw: this.camYaw,
      pitch: this.camPitch,
      isHub,
      crowdPullback: this.camCrowdDist,
      slowMoFocus: this.chamberClearSlowMo.focusWeight,
      isDashing: this.combat.dashTimer > 0,
    });

    // Zero-GC wall/pillar occlusion pull-in so 3rd-person camera never clips behind walls
    const safeHitDist = raycastEnvironmentDistance(
      { x: rawPose.pivotX, y: rawPose.pivotY, z: rawPose.pivotZ },
      { x: rawPose.backDirX, y: rawPose.backDirY, z: rawPose.backDirZ },
      rawPose.desiredDistance,
      0.36
    );
    const distRate = safeHitDist < this.camSmoothedSafeDist ? 24 : 8;
    this.camSmoothedSafeDist +=
      (safeHitDist - this.camSmoothedSafeDist) * (1 - Math.exp(-distRate * dt));

    const pose = computeThirdPersonCameraPose({
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      yaw: this.camYaw,
      pitch: this.camPitch,
      isHub,
      crowdPullback: this.camCrowdDist,
      slowMoFocus: this.chamberClearSlowMo.focusWeight,
      isDashing: this.combat.dashTimer > 0,
      maxUnobstructedDistance: this.camSmoothedSafeDist,
    });

    const posDamp = 1 - Math.exp(-16 * dt);
    this.camCurrentPos.x += (pose.cameraX - this.camCurrentPos.x) * posDamp;
    this.camCurrentPos.y += (pose.cameraY - this.camCurrentPos.y) * posDamp;
    this.camCurrentPos.z += (pose.cameraZ - this.camCurrentPos.z) * posDamp;

    // Exponentially damped directional camera impulse + decaying trauma^2 shake
    const impDecay = Math.exp(-15 * dt);
    this.camImpulseX *= impDecay;
    this.camImpulseY *= impDecay;
    this.camImpulseZ *= impDecay;

    const shakeAmt = this.camShakeTrauma * this.camShakeTrauma * 0.24;
    const shakeX = (Math.random() * 2 - 1) * shakeAmt;
    const shakeY = (Math.random() * 2 - 1) * shakeAmt;

    this.camera.position.set(
      this.camCurrentPos.x + shakeX + this.camImpulseX,
      this.camCurrentPos.y + shakeY + this.camImpulseY,
      this.camCurrentPos.z + this.camImpulseZ
    );

    const lookDamp = 1 - Math.exp(-18 * dt);
    this.camLookTarget.x += (pose.targetX - this.camLookTarget.x) * lookDamp;
    this.camLookTarget.y += (pose.targetY - this.camLookTarget.y) * lookDamp;
    this.camLookTarget.z += (pose.targetZ - this.camLookTarget.z) * lookDamp;
    this.camera.lookAt(this.camLookTarget);

    // Smooth 3rd-person FOV response (dash boost + chamber-clear slow-mo zoom)
    const nextFov = THREE.MathUtils.lerp(this.camera.fov, pose.fov, 1 - Math.exp(-11 * dt));
    if (Math.abs(nextFov - this.camera.fov) > 0.05) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHudSnapshot(): void {
    const markedEnemy = this.enemies.find(
      (e) => e.id === this.combat.markedEnemyId && e.aiState !== 'dead'
    );
    const markedDist = markedEnemy
      ? Math.hypot(markedEnemy.x - this.px, markedEnemy.z - this.pz)
      : Infinity;
    const softLock = this.findNearestEnemyInFront(12.5, 0.25);

    // Project live enemy world positions & floating damage popups onto screen
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    const indicators: ScreenEnemyIndicator[] = [];
    const projectedPopups: ScreenDamagePopup[] = [];
    const doorIndicators: ScreenDoorIndicator[] = [];
    let bossHud: BossHudInfo | null = null;

    if (this.phase === 'playing') {
      this.camera.updateMatrixWorld();
      const conduitNodes = this.enemies
        .filter((other) => other.variant === 'conduit')
        .map((c) => ({
          id: c.id,
          variant: c.variant,
          x: c.x,
          z: c.z,
          alive: c.aiState !== 'dead',
          staggered: c.aiState === 'stagger',
        }));

      for (const e of this.enemies) {
        if (e.aiState === 'dead' || e.aiState === 'dormant') continue;
        if (isBossVariant(e.variant)) {
          bossHud = {
            id: e.id,
            name: e.name,
            subtitle:
              e.variant === 'architect'
                ? 'Spatial Anomaly Construct'
                : e.variant === 'devourer'
                ? 'Apex Relentless Predator'
                : e.variant === 'fractured_boss'
                ? 'Spire 404 Apex Anomaly'
                : 'Sanctum Guardian',
            hp: Math.round(e.hp),
            maxHp: e.maxHp,
            poisePct: (() => {
              const maxP = SENTINEL_VARIANTS[e.variant].maxPoise;
              return maxP > 0 ? Math.max(0, Math.min(1, e.poise / maxP)) : 0;
            })(),
            phase: evaluateBossPhase(e.variant, e.hp, e.maxHp),
            staggered: e.aiState === 'stagger',
          };
        }
        const dist = Math.hypot(e.x - this.px, e.z - this.pz);
        if (e.aiState === 'patrol' && dist > 18) continue;
        this._projVec.set(e.x, e.y + (isBossVariant(e.variant) ? 3.2 : 2.55), e.z);
        this._projVec.project(this.camera);
        // Guard behind-camera projection per game_title_and_hud.md
        const inFront = this._projVec.z >= -1 && this._projVec.z <= 1;
        const sx = (this._projVec.x * 0.5 + 0.5) * w;
        const sy = (-this._projVec.y * 0.5 + 0.5) * h;
        const visible = inFront && sx > 20 && sx < w - 20 && sy > 20 && sy < h - 20;
        const fracEntry = this.fractureMarks.get(e.id);
        const conduitProt =
          e.variant !== 'conduit' &&
          evaluateConduitProtection(
            {
              id: e.id,
              variant: e.variant,
              x: e.x,
              z: e.z,
              alive: true,
              staggered: e.aiState === 'stagger',
            },
            conduitNodes
          ).linked;
        indicators.push({
          id: e.id,
          name: e.name,
          archetype: e.archetype,
          hp: Math.round(e.hp),
          maxHp: e.maxHp,
          screenX: Math.round(sx),
          screenY: Math.round(sy),
          visible,
          marked: this.combat.markedEnemyId === e.id,
          markRemaining: this.combat.markedEnemyId === e.id ? this.combat.markRemaining : 0,
          fractureMarks: fracEntry?.stacks ?? 0,
          fractureMarkRemaining: fracEntry?.remaining ?? 0,
          lodgedCrystals: this.hadesSkills.lodgedByEnemy.get(e.id)?.count ?? 0,
          conduitLinked: conduitProt,
          shieldedFront: e.variant === 'bulwark' && e.aiState !== 'stagger',
          inBlinkRange: dist <= COMBAT_CONSTANTS.blinkMaxRange,
          telegraphing: e.aiState === 'telegraph',
          softTargeted: softLock?.id === e.id,
        });
      }

      // Project unlocked Hades Exit Rift Doors onto screen space
      if (this.encounterMode === 'anomaly_run' && this.anomalyRun.chamberCleared) {
        for (const door of this.anomalyRun.doorOptions) {
          this._projVec.set(door.x, door.y + 3.45, door.z);
          this._projVec.project(this.camera);
          const inFront = this._projVec.z >= -1 && this._projVec.z <= 1;
          const sx = (this._projVec.x * 0.5 + 0.5) * w;
          const sy = (-this._projVec.y * 0.5 + 0.5) * h;
          const dist = Math.hypot(door.x - this.px, door.z - this.pz);
          doorIndicators.push({
            id: door.id,
            rewardLabel: door.rewardLabel,
            rewardSubtext: door.rewardSubtext,
            sceneName: door.sceneName,
            accentHex: door.accentHex,
            chamberCategory: door.chamberCategory,
            riskLevel: door.riskLevel,
            riskLabel: door.riskLabel,
            riskModifiers: door.riskModifiers,
            screenX: Math.round(sx),
            screenY: Math.round(sy),
            visible: inFront && sx > 24 && sx < w - 24 && sy > 24 && sy < h - 24,
            inInteractRange: dist <= 3.8,
          });
        }
      }

      for (const pop of this.damagePopups) {
        this._projVec.set(pop.x, pop.y, pop.z);
        this._projVec.project(this.camera);
        const inFront = this._projVec.z >= -1 && this._projVec.z <= 1;
        if (!inFront) continue;
        const sx = (this._projVec.x * 0.5 + 0.5) * w;
        const sy = (-this._projVec.y * 0.5 + 0.5) * h;
        if (sx < 16 || sx > w - 16 || sy < 16 || sy > h - 16) continue;
        const visual = evaluateDamagePopupVisual(pop);
        projectedPopups.push({
          id: pop.id,
          amount: pop.amount,
          screenX: Math.round(sx),
          screenY: Math.round(sy),
          opacity: visual.opacity,
          scale: visual.scale,
          tiltDeg: visual.tiltDeg,
          kind: pop.kind,
          label: pop.label,
          isLethal: pop.isLethal,
        });
      }
    }

    const aliveEnemies = this.enemies.filter((e) => e.aiState !== 'dead').length;
    const waveTotalEnemies =
      this.encounterMode === 'tutorial_lobby'
        ? TUTORIAL_DUMMY_SPAWNS.length
        : this.encounterMode !== 'main' && this.encounterMode !== 'anchor_hub'
        ? this.challengeTotalEnemies
        : Math.max(1, aliveEnemies);
    const challengeLabel =
      this.encounterMode === 'anchor_hub'
        ? 'THE ANCHOR · SAFEHOUSE'
        : this.encounterMode === 'tutorial_lobby'
        ? 'THE ANCHOR · TUTORIAL LOBBY'
        : this.encounterMode === 'anomaly_run'
        ? `${URBAN_SCENE_META[this.anomalyRun.currentScene]?.sectorCode ?? 'SECTOR'} · Chamber ${this.anomalyRun.chamberNumber}/${this.anomalyRun.chamberTotal}`
        : this.encounterMode !== 'main'
        ? getArenaModeSpec(this.encounterMode).title
        : '';
    const regionSpec = ADVENTURE_REGIONS[this.adventure.currentRegion];
    const objectiveText =
      this.encounterMode === 'anchor_hub'
        ? 'Prepare at The Anchor · Step to the Departure Rift Gate'
        : this.encounterMode === 'tutorial_lobby'
        ? 'Practice LMB · RMB · E · F · Press 1–7 to switch weapons'
        : this.encounterMode === 'anomaly_run'
        ? this.anomalyRun.chamberCleared
          ? 'Room Cleared · Press E at an Exit'
          : `Wave ${this.anomalyRun.subWaveIndex}/${this.anomalyRun.subWaveTotal} · ${aliveEnemies} Foe${aliveEnemies === 1 ? '' : 's'}`
        : this.encounterMode !== 'main'
        ? `${aliveEnemies} Foe${aliveEnemies === 1 ? '' : 's'} Remaining`
        : getAdventureObjectiveText(this.adventure, aliveEnemies);
    const nearbyDoor = this.phase === 'playing' ? this.findNearbyChamberDoor() : null;
    const nearbyInteract =
      nearbyDoor ?? (this.phase === 'playing' ? this.findNearbyInteractable() : null);
    const hubInteractPrompt =
      this.encounterMode === 'anchor_hub' && this.phase === 'playing'
        ? resolveActiveHubStation(
            { x: this.px, y: this.py, z: this.pz },
            this.playerYaw,
            this.hubState
          )
        : null;
    const activeCp = ADVENTURE_CHECKPOINTS[this.adventure.checkpoint];
    const weaponMeta = WEAPON_KITS[this.combat.weapon];
    const weaponDef = getWeaponDefinition(this.combat.weapon);
    const specialMaxCooldown =
      weaponDef.special.kind === 'instant_fan'
        ? COMBAT_CONSTANTS.markCooldown
        : weaponDef.special.cooldown;
    const specialCooldown =
      weaponDef.special.kind === 'instant_fan'
        ? this.combat.markCooldown
        : this.combat.specialCooldown;
    const specialChargeRatio =
      this.combat.specialCharging && weaponDef.special.kind === 'charge_shockwave'
        ? evaluateRuptureCharge(weaponDef.special, this.combat.specialChargeTime).chargeRatio
        : 0;
    const weaponNullshotCharging =
      this.combat.specialCharging && weaponDef.special.kind === 'piercing_nullshot';
    const weaponNullshotChargeRatio =
      weaponNullshotCharging && weaponDef.special.kind === 'piercing_nullshot'
        ? Math.min(1, this.combat.specialChargeTime / Math.max(0.05, weaponDef.special.chargeSec))
        : 0;
    let maxFractureStacksActive = 0;
    for (const entry of this.fractureMarks.values()) {
      if (entry.stacks > maxFractureStacksActive) maxFractureStacksActive = entry.stacks;
    }

    const bannerOpacity =
      this.bannerTimer <= 0
        ? 0
        : this.bannerTimer < 0.6
        ? this.bannerTimer / 0.6
        : Math.min(1, (this.bannerDuration - this.bannerTimer) / 0.35 + 0.25);
    const loreOpacity =
      this.loreTimer <= 0
        ? 0
        : this.loreTimer < 0.7
        ? this.loreTimer / 0.7
        : Math.min(1, (this.loreDuration - this.loreTimer) / 0.35 + 0.25);

    // Build live temporary combat buffs list
    const activeBuffs: ActiveTemporaryBuff[] = [];
    if (this.encounterMode === 'anomaly_run') {
      if (this.chamberShieldActive) {
        activeBuffs.push({
          id: 'chamber_shield',
          label: 'Shield',
          shortValue: '1 HIT',
          remainingSec: 0,
          durationSec: 0,
          accentHex: '#38bdf8',
          isReadyState: true,
        });
      }
      if (this.boonMods.legendaryBarrierCooldownSec > 0) {
        activeBuffs.push({
          id: 'aegis_ward',
          label: this.aegisWardReady ? 'Auto Shield' : 'Shield CD',
          shortValue: this.aegisWardReady ? 'READY' : `${Math.ceil(this.aegisWardCooldown)}s`,
          remainingSec: this.aegisWardReady ? 0 : this.aegisWardCooldown,
          durationSec: this.aegisWardReady ? 0 : this.boonMods.legendaryBarrierCooldownSec,
          accentHex: '#f59e0b',
          isReadyState: this.aegisWardReady,
        });
      }
      if (this.killSurgeTimer > 0 && this.boonMods.killSurgeDamageBonus > 0) {
        activeBuffs.push({
          id: 'adrenaline_surge',
          label: 'Kill Rush',
          shortValue: `+${Math.round(this.boonMods.killSurgeDamageBonus * 100)}%`,
          remainingSec: this.killSurgeTimer,
          durationSec: 4.0,
          accentHex: '#38e8f2',
        });
      }
      if (this.kineticReboundReady && this.boonMods.perfectDashCounterBonus > 0) {
        activeBuffs.push({
          id: 'kinetic_rebound',
          label: 'Dodge Counter',
          shortValue: `+${Math.round(this.boonMods.perfectDashCounterBonus * 100)}%`,
          remainingSec: 0,
          durationSec: 0,
          accentHex: '#fbbf24',
          isReadyState: true,
        });
      }
      if (this.zeroLatencyEmpoweredHits > 0) {
        activeBuffs.push({
          id: 'zero_latency',
          label: 'Dash Boost',
          shortValue: '+45%',
          remainingSec: 0,
          durationSec: 0,
          stacks: this.zeroLatencyEmpoweredHits,
          accentHex: '#f59e0b',
          isReadyState: true,
        });
      }
      if (this.zeroHeatWindowTimer > 0) {
        activeBuffs.push({
          id: 'zero_heat',
          label: 'No Heat',
          shortValue: '0 HEAT',
          remainingSec: this.zeroHeatWindowTimer,
          durationSec: 3.0,
          accentHex: '#f59e0b',
        });
      }
      if (
        this.combat.weapon === 'void_reapers' &&
        this.activeRunLoadout.aspectId === 'aspect_reapers_overclock' &&
        this.weaponHeat.heat / VOID_REAPERS_HEAT_CONFIG.maxHeat >= 0.5 &&
        !this.weaponHeat.overheated
      ) {
        activeBuffs.push({
          id: 'overclock_crit',
          label: 'Overclock',
          shortValue: '+18% CRIT',
          remainingSec: 0,
          durationSec: 0,
          accentHex: '#fb923c',
          isReadyState: true,
        });
      }
      if (this.eventHorizon) {
        activeBuffs.push({
          id: 'event_horizon',
          label: 'Pull Field',
          shortValue: `${this.eventHorizon.remaining.toFixed(1)}s`,
          remainingSec: this.eventHorizon.remaining,
          durationSec: this.eventHorizon.duration,
          accentHex: '#2dd4bf',
        });
      }
    }

    const resolvedBuildStats = resolveEffectiveBuildStats({
      weaponId: this.combat.weapon,
      aspectId: this.activeRunLoadout.aspectId,
      artifactId: this.encounterMode === 'anomaly_run' ? this.activeRunLoadout.artifactId : null,
      chamberNumber: this.anomalyRun.chamberNumber,
      permanentMods: this.permanentMods,
      boonMods: this.boonMods,
      activeCorruptions: this.anomalyRun.activeCorruptions,
      sanctuaryBonusMaxHp: this.sanctuaryMaxHpBonus,
    });
    const synergyProgress = evaluateSynergyProgress(this.anomalyRun.activeBoons);

    this.callbacks.onHudUpdate({
      phase: this.phase,
      form: this.combat.form,
      weaponId: weaponMeta.id,
      weaponName: weaponMeta.name,
      weaponSubtitle: weaponMeta.subtitle,
      weaponBasicName: weaponMeta.basicName,
      weaponSpecialName: weaponMeta.specialName,
      aspectId: this.activeRunLoadout.aspectId,
      aspectName: this.activeRunLoadout.aspectName,
      artifactId: this.activeRunLoadout.artifactId,
      artifactName: this.activeRunLoadout.artifactName,
      weaponSupportsMark: weaponDef.mechanics.usesSpectralMark,
      weaponSupportsBlink: weaponDef.mechanics.usesShadowBlink,
      weaponHeat: Math.round(this.weaponHeat.heat),
      weaponMaxHeat: VOID_REAPERS_HEAT_CONFIG.maxHeat,
      weaponOverheated: this.weaponHeat.overheated,
      weaponOverheatRemaining: this.weaponHeat.overheatTimer,
      weaponOverheatDuration: VOID_REAPERS_HEAT_CONFIG.overheatLockoutSec,
      weaponNullshotCharging,
      weaponNullshotChargeRatio,
      eventHorizonActive: !!this.eventHorizon,
      eventHorizonRemaining: this.eventHorizon?.remaining ?? 0,
      fractureMarkedEnemyCount: this.fractureMarks.size,
      maxFractureStacksActive,
      hp: Math.round(this.combat.hp),
      maxHp: this.combat.maxHp,
      ghostHp: Math.round(this.ghostHp),
      chamberShieldActive: this.chamberShieldActive,
      dashCooldown: this.combat.dashCooldown,
      dashMaxCooldown: computeEffectiveDashCooldown(
        COMBAT_CONSTANTS.dashCooldown,
        this.permanentMods,
        this.boonMods.dashCooldownMult
      ),
      dashCharges: this.dashCharges,
      dashMaxCharges: this.dashMaxCharges,
      specialCooldown,
      specialMaxCooldown,
      specialCharging: this.combat.specialCharging,
      specialChargeRatio,
      markCooldown: this.combat.markCooldown,
      markMaxCooldown: COMBAT_CONSTANTS.markCooldown,
      blinkCooldown: this.combat.blinkCooldown,
      blinkMaxCooldown: COMBAT_CONSTANTS.blinkCooldown * this.boonMods.blinkCooldownMult,
      weaponSkillCooldown:
        this.combat.weapon === 'spectral_daggers'
          ? this.combat.blinkCooldown
          : this.weaponSkillCooldown,
      weaponSkillMaxCooldown:
        getWeaponSkillKit(this.combat.weapon).eSkill.cooldownSec * this.boonMods.blinkCooldownMult,
      novaCooldown: this.combat.novaCooldown,
      novaMaxCooldown: COMBAT_CONSTANTS.mageNovaCooldown,
      veilCooldown: this.combat.veilCooldown,
      veilMaxCooldown: COMBAT_CONSTANTS.mageVeilCooldown,
      veilActiveRemaining: this.combat.veilActiveTimer,
      castAmmo: this.hadesSkills.availableCrystals,
      castMaxAmmo: this.hadesSkills.maxCrystals,
      castCooldown: this.hadesSkills.castCooldown,
      castMaxCooldown: HADES_SKILLS_CONFIG.castCooldownSec,
      castDroppedCount: this.hadesSkills.droppedCrystals.length,
      callGauge: this.hadesSkills.callGauge,
      callSegmentsReady: getFilledCallSegments(this.hadesSkills),
      callActive: this.hadesSkills.callActive,
      callIsGreater: this.hadesSkills.callIsGreater,
      callRemaining: this.hadesSkills.callRemaining,
      callDuration: this.hadesSkills.callDuration,
      comboStep: this.combat.attackStep,
      comboCount: this.combat.comboCount,
      hasMarkedTarget: !!markedEnemy,
      markedTargetInRange: !!markedEnemy && markedDist <= COMBAT_CONSTANTS.blinkMaxRange,
      markedTargetName: markedEnemy ? markedEnemy.name : '',
      markedRemaining: this.combat.markRemaining,
      softLockActive: !!softLock,
      encounterMode: this.encounterMode,
      activeWorld: this.activeWorld,
      challengeLabel,
      regionId: this.adventure.currentRegion,
      regionName: regionSpec.name,
      objectiveText,
      sealsActivated: countActivatedSeals(this.adventure),
      sealsTotal: ANCIENT_SEALS.length,
      discoveriesFound: countDiscoveries(this.adventure),
      discoveriesTotal: ADVENTURE_DISCOVERIES.length,
      hasCheckpoint: this.adventure.checkpoint !== 'cp_entrance',
      checkpointName: activeCp.name,
      interactPrompt: nearbyInteract ? nearbyInteract.label : '',
      loreTitle: this.loreTitle,
      loreText: this.loreText,
      loreOpacity,
      encounterState: this.encounterState,
      enemiesRemaining: aliveEnemies,
      enemiesTotal: waveTotalEnemies,
      waveIndex: this.waveIndex,
      waveTotal: this.waveTotal,
      pointerLocked: this.pointerLocked,
      lowHpIntensity: (() => {
        if (this.encounterMode === 'anchor_hub') return 0;
        const ratio = this.combat.maxHp > 0 ? this.combat.hp / this.combat.maxHp : 0;
        return ratio <= 0.30 ? Math.min(1, (0.34 - ratio) / 0.34) : 0;
      })(),
      hitMarkerTimer: this.hitMarkerTimer,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      bannerOpacity,
      enemyIndicators: indicators,
      damagePopups: projectedPopups,
      doorIndicators,
      playerPos: { x: Math.round(this.px * 10) / 10, y: Math.round(this.py * 10) / 10, z: Math.round(this.pz * 10) / 10 },
      stats: { ...this.stats },
      deathLog: this.deathLog,
      inAnchorHub: this.encounterMode === 'anchor_hub',
      inTutorialLobby: this.encounterMode === 'tutorial_lobby',
      tutorialState: snapshotTutorialLobbyState(this.tutorialState),
      hubInteractPrompt,
      hubTransitioning: this.hubState.departureInProgress,
      hubTransitionProgress: this.hubTransitionProgress,
      isAnomalyRun: this.encounterMode === 'anomaly_run',
      runSeed: this.anomalyRun.seed,
      chamberNumber: this.anomalyRun.chamberNumber,
      chamberTotal: this.anomalyRun.chamberTotal,
      chamberCategory: this.anomalyRun.currentCategory,
      chamberSubWave: this.anomalyRun.subWaveIndex,
      chamberSubWaveTotal: this.anomalyRun.subWaveTotal,
      chamberCleared: this.anomalyRun.chamberCleared,
      shards: this.anomalyRun.shards,
      phaseDefiances: this.anomalyRun.phaseDefiances,
      maxPhaseDefiances: this.anomalyRun.maxPhaseDefiances,
      activeBoons: [...this.anomalyRun.activeBoons],
      boonOffers: [...this.anomalyRun.boonOffers],
      catalystOffers: [...this.anomalyRun.catalystOffers],
      activeCorruptions: [...this.anomalyRun.activeCorruptions],
      activeBuffs,
      resolvedBuildStats,
      synergyProgress,
      synergyToast: this.synergyToast
        ? {
            seq: this.synergyToast.seq,
            kind: this.synergyToast.kind,
            title: this.synergyToast.title,
            subtitle: this.synergyToast.subtitle,
            accentHex: this.synergyToast.accentHex,
            opacity: Math.min(1, Math.max(0, this.synergyToast.timer / 0.45)),
          }
        : null,
      activeChamberEvent: this.activeChamberEvent,
      bossHud,
      playerProfile: this.profileService.getProfile(),
      runResidueEarned:
        this.encounterMode === 'anomaly_run'
          ? this.profileService.getActiveRunLedger()?.totalEarnedResidue ??
            this.lastOfficialRunResults?.ledger.totalEarnedResidue ??
            0
          : 0,
      lastResidueGain:
        this.encounterMode === 'anomaly_run' && this.lastResidueGain
          ? {
              seq: this.lastResidueGain.seq,
              amount: this.lastResidueGain.amount,
              label: this.lastResidueGain.label,
              tier: this.lastResidueGain.tier,
              opacity: Math.min(
                1,
                this.lastResidueGain.timer / Math.max(0.1, this.lastResidueGain.duration * 0.35)
              ),
            }
          : null,
      runResults: this.lastOfficialRunResults,
      storyComm:
        this.storyComm && this.storyCommTimer > 0
          ? {
              ...this.storyComm,
              opacity:
                this.storyCommTimer < 0.7
                  ? this.storyCommTimer / 0.7
                  : Math.min(1, (this.storyCommDuration - this.storyCommTimer) / 0.35 + 0.25),
            }
          : null,
    });
  }

  // === MAIN LOOP WITH SOFTWARE-WEBGL afterDraw() PACING ===
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 80);
      return;
    }
    if (this.pendingGlSync) {
      gl.deleteSync(this.pendingGlSync);
      this.pendingGlSync = null;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.pendingGlSync = sync;
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) {
          if (this.pendingGlSync === sync) this.pendingGlSync = null;
          gl.deleteSync(sync);
        }
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) {
          if (this.pendingGlSync === sync) this.pendingGlSync = null;
          gl.deleteSync(sync);
        }
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.destroyed) return;

    const now = performance.now();
    const rawDt = Math.min(Math.max((now - this.lastTimestamp) / 1000, 0.001), 0.05);
    this.lastTimestamp = now;

    if (this.phase !== 'paused') {
      this.elapsed += rawDt;

      // Step Hades Chamber Clear slow-motion beat in real time
      const slowMoStep = stepChamberClearSlowMo(this.chamberClearSlowMo, rawDt);
      if (slowMoStep.completedTrigger === 'chamber_clear') {
        this.finalizeAnomalyChamberClear();
      } else if (slowMoStep.completedTrigger === 'arena_victory') {
        this.encounterState = 'cleared';
        this.setPhase('victory');
      }

      const scaledDt = rawDt * slowMoStep.timeScale;
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      } else if (this.phase === 'playing') {
        this.simAccumulator = Math.min(this.simAccumulator + scaledDt, FIXED_DT * 4);
        while (this.simAccumulator >= FIXED_DT) {
          this.stepSimulation(FIXED_DT);
          this.simAccumulator -= FIXED_DT;
        }
      }

      this.updatePresentation(scaledDt);
    }

    this.renderer.render(this.scene, this.camera);

    // Throttle React HUD snapshots to ~12 Hz (never 60Hz setState)
    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= 0.085) {
      this.hudSyncTimer = 0;
      this.emitHudSnapshot();
    }

    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.destroyed = true;
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const win = window as unknown as Record<string, unknown>;
      if (win.__shadowstepEngine === this) {
        delete win.__shadowstepEngine;
      }
    }
    if (this.activeOfficialRunId) {
      this.profileService.abandonActiveRun(this.stats.elapsedSeconds);
      this.activeOfficialRunId = null;
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = 0;
    }
    if (this.pendingGlSync) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.deleteSync === 'function') {
        gl.deleteSync(this.pendingGlSync);
      }
      this.pendingGlSync = null;
    }

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pagehide', this.onPageHide);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver.disconnect();

    this.clearEnemies();
    this.clearProjectiles();
    this.clearHazards();
    this.reaperBoltPool = [];
    this.mageBoltGeo.dispose();
    this.mageBoltMat.dispose();
    this.voidBoltGeo.dispose();
    this.voidBoltMat.dispose();
    this.reaperBoltGeo.dispose();
    this.reaperBoltMat.dispose();
    this.crossfireBoltMat.dispose();
    this.sigilOuterGeo.dispose();
    this.sigilFillGeo.dispose();
    this.sigilRuneGeo.dispose();
    this.softTargetRingGeo.dispose();
    this.softTargetRingMat.dispose();

    this.chapel.dispose();
    this.anchorHub?.dispose();
    this.urbanGarage?.dispose();
    this.urbanSubway?.dispose();
    this.urbanRooftop?.dispose();
    for (const key of Object.keys(this.newUrbanChambers) as NewUrbanChamberId[]) {
      this.newUrbanChambers[key]?.dispose();
    }
    this.newUrbanChambers = {};
    this.chamberDoors?.dispose();
    setModernProtagonistUrbanMode(false);
    setActivePhysicsWorld('chapel');
    this.playerRig.dispose();
    this.vfx.dispose();
    this.materials.dispose();
    this.audio.dispose();
    this.scene.environment = null;
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.envMap = null;
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
