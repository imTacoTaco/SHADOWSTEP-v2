/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnchorModal } from './components/AnchorModal';
import { ArmoryModal } from './components/ArmoryModal';
import { BoonSelectModal } from './components/BoonSelectModal';
import { BuildOverviewModal } from './components/BuildOverviewModal';
import { ChamberEventModal } from './components/ChamberEventModal';
import { ControlsModal } from './components/ControlsModal';
import { CutscenePlayer } from './components/CutscenePlayer';
import { GameHud } from './components/GameHud';
import { RecordsModal } from './components/RecordsModal';
import { RunResultsModal } from './components/RunResultsModal';
import { StatusModal } from './components/StatusModal';
import { StoryModal } from './components/StoryModal';
import { TitleOverlay } from './components/TitleOverlay';
import { ADVENTURE_REGIONS } from './game/adventure';
import { DEFAULT_ARTIFACT_ID, getArtifactDefinition } from './game/artifacts';
import { computeBoonModifiers, resolveEffectiveBuildStats } from './game/boonCatalog';
import { COMBAT_CONSTANTS, WEAPON_KITS } from './game/combat';
import { isArenaModeId } from './game/enemyAi';
import { ShadowstepEngine } from './game/engine';
import { buildLoreArchiveViewModel } from './game/lore';
import {
  STORY_EPISODES,
  buildStoryCampaignViewModel,
  buildStoryCutscenePayload,
  getStoryEpisode,
  type StoryCutscenePayload,
} from './game/story';
import { NEUTRAL_PERMANENT_MODIFIERS, type PermanentUpgradeId } from './game/permanentUpgrades';
import { PLAYER_SPAWN } from './game/physics';
import {
  createDefaultPlayerProfile,
  type ArtifactSelectResult,
  type ArtifactUnlockResult,
  type AspectSelectResult,
  type AspectUnlockResult,
  type UpgradePurchaseResult,
  type WeaponSelectResult,
  type WeaponUnlockResult,
} from './game/playerProfile';
import { ANOMALY_RUN_TOTAL_CHAMBERS } from './game/rogueliteRun';
import type {
  ArenaModeId,
  ArtifactId,
  BoonId,
  CombatForm,
  HubStationId,
  HudSnapshot,
  RegionId,
  WeaponAspectId,
  WeaponId,
} from './game/types';
import {
  DEFAULT_ASPECT_BY_WEAPON,
  getDefaultAspectForWeapon,
  getWeaponAspectDefinition,
} from './game/weaponAspects';
import { WEAPON_CATALOG, isValidWeaponId } from './game/weapons';

const DEFAULT_PROFILE = createDefaultPlayerProfile();
const DEFAULT_ASPECT_DEF = getWeaponAspectDefinition(DEFAULT_ASPECT_BY_WEAPON.spectral_daggers);
const DEFAULT_ARTIFACT_DEF = getArtifactDefinition(DEFAULT_ARTIFACT_ID);

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  form: 'assassin',
  weaponId: 'spectral_daggers',
  weaponName: WEAPON_KITS.spectral_daggers.name,
  weaponSubtitle: WEAPON_KITS.spectral_daggers.subtitle,
  aspectId: DEFAULT_ASPECT_DEF.id,
  aspectName: DEFAULT_ASPECT_DEF.name,
  artifactId: DEFAULT_ARTIFACT_DEF?.id ?? null,
  artifactName: DEFAULT_ARTIFACT_DEF?.name ?? '',
  weaponBasicName: WEAPON_CATALOG.spectral_daggers.mechanics.basicName,
  weaponSpecialName: WEAPON_CATALOG.spectral_daggers.mechanics.specialName,
  weaponSupportsMark: WEAPON_CATALOG.spectral_daggers.mechanics.usesSpectralMark,
  weaponSupportsBlink: WEAPON_CATALOG.spectral_daggers.mechanics.usesShadowBlink,
  specialCooldown: 0,
  specialMaxCooldown: WEAPON_CATALOG.spectral_daggers.special.cooldown,
  specialCharging: false,
  specialChargeRatio: 0,
  weaponHeat: 0,
  weaponMaxHeat: 100,
  weaponOverheated: false,
  weaponOverheatRemaining: 0,
  weaponOverheatDuration: 1.5,
  weaponNullshotCharging: false,
  weaponNullshotChargeRatio: 0,
  eventHorizonActive: false,
  eventHorizonRemaining: 0,
  fractureMarkedEnemyCount: 0,
  maxFractureStacksActive: 0,
  hp: COMBAT_CONSTANTS.playerMaxHp,
  maxHp: COMBAT_CONSTANTS.playerMaxHp,
  ghostHp: COMBAT_CONSTANTS.playerMaxHp,
  dashCooldown: 0,
  dashMaxCooldown: COMBAT_CONSTANTS.dashCooldown,
  dashCharges: 2,
  dashMaxCharges: 2,
  markCooldown: 0,
  markMaxCooldown: COMBAT_CONSTANTS.markCooldown,
  blinkCooldown: 0,
  blinkMaxCooldown: COMBAT_CONSTANTS.blinkCooldown,
  weaponSkillCooldown: 0,
  weaponSkillMaxCooldown: COMBAT_CONSTANTS.blinkCooldown,
  novaCooldown: 0,
  novaMaxCooldown: COMBAT_CONSTANTS.mageNovaCooldown,
  veilCooldown: 0,
  veilMaxCooldown: COMBAT_CONSTANTS.mageVeilCooldown,
  veilActiveRemaining: 0,
  castAmmo: 3,
  castMaxAmmo: 3,
  castCooldown: 0,
  castMaxCooldown: 0.24,
  castDroppedCount: 0,
  callGauge: 0,
  callSegmentsReady: 0,
  callActive: false,
  callIsGreater: false,
  callRemaining: 0,
  callDuration: 0,
  comboStep: 0,
  comboCount: 0,
  hasMarkedTarget: false,
  markedTargetInRange: false,
  markedTargetName: '',
  markedRemaining: 0,
  softLockActive: false,
  encounterMode: 'anomaly_run',
  activeWorld: 'urban_garage',
  challengeLabel: '',
  regionId: 'entrance',
  regionName: ADVENTURE_REGIONS.entrance.name,
  objectiveText: 'Breach Sector B2',
  sealsActivated: 0,
  sealsTotal: 3,
  discoveriesFound: 0,
  discoveriesTotal: 3,
  hasCheckpoint: false,
  checkpointName: 'Forsaken Portico',
  interactPrompt: '',
  loreTitle: '',
  loreText: '',
  loreOpacity: 0,
  encounterState: 'explore',
  enemiesRemaining: 1,
  enemiesTotal: 1,
  waveIndex: 0,
  waveTotal: 4,
  pointerLocked: false,
  lowHpIntensity: 0,
  hitMarkerTimer: 0,
  bannerText: '',
  bannerSubtext: '',
  bannerOpacity: 0,
  enemyIndicators: [],
  damagePopups: [],
  doorIndicators: [],
  playerPos: { ...PLAYER_SPAWN },
  stats: {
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
  },
  deathLog: null,
  inAnchorHub: false,
  inTutorialLobby: false,
  tutorialState: null,
  hubInteractPrompt: null,
  hubTransitioning: false,
  hubTransitionProgress: 0,
  isAnomalyRun: true,
  chamberNumber: 1,
  chamberTotal: ANOMALY_RUN_TOTAL_CHAMBERS,
  chamberSubWave: 1,
  chamberSubWaveTotal: 2,
  chamberCleared: false,
  shards: 0,
  phaseDefiances: 1,
  maxPhaseDefiances: 1,
  activeBoons: [],
  boonOffers: [],
  catalystOffers: [],
  chamberShieldActive: false,
  activeBuffs: [],
  resolvedBuildStats: resolveEffectiveBuildStats({
    weaponId: 'spectral_daggers',
    aspectId: DEFAULT_ASPECT_DEF.id,
    artifactId: DEFAULT_ARTIFACT_DEF?.id ?? null,
    chamberNumber: 1,
    permanentMods: NEUTRAL_PERMANENT_MODIFIERS,
    boonMods: computeBoonModifiers([]),
    activeCorruptions: [],
  }),
  synergyProgress: [],
  synergyToast: null,
  bossHud: null,
  playerProfile: DEFAULT_PROFILE,
  runResidueEarned: 0,
  lastResidueGain: null,
  runResults: null,
  runSeed: 40401,
  chamberCategory: 'combat',
  activeCorruptions: [],
  activeChamberEvent: null,
  storyComm: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShadowstepEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showControls, setShowControls] = useState(false);
  const [showAnchor, setShowAnchor] = useState(false);
  const [showArmory, setShowArmory] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [showStory, setShowStory] = useState(false);
  const [activeCutscene, setActiveCutscene] = useState<{
    payload: StoryCutscenePayload;
    finishLabel: string;
    onAfterComplete?: () => void;
  } | null>(null);
  const [recordsInitialTab, setRecordsInitialTab] = useState<'archive' | 'codex' | 'lore'>('archive');
  const [showBuildOverview, setShowBuildOverview] = useState(false);
  const pausedByBuildRef = useRef(false);
  const bossCutsceneTriggeredRef = useRef(false);
  const epilogueTriggeredRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [masterVolume, setMasterVolume] = useState(0.85);
  const [sfxVolume, setSfxVolume] = useState(0.9);
  const [ambienceVolume, setAmbienceVolume] = useState(0.65);
  const [sensitivity, setSensitivity] = useState(1.0);

  const toggleControlsRef = useRef(() => {
    setShowControls((prev) => !prev);
  });

  const openHubStationRef = useRef((stationId: HubStationId) => {
    setShowControls(false);
    if (stationId === 'anchor_terminal') {
      setShowArmory(false);
      setShowRecords(false);
      setShowAnchor(true);
    } else if (stationId === 'armory_rack') {
      setShowAnchor(false);
      setShowRecords(false);
      setShowArmory(true);
    } else if (stationId === 'records_terminal') {
      setShowAnchor(false);
      setShowArmory(false);
      setShowRecords(true);
    }
  });

  // Mount Three.js engine exactly once inside isolated sibling ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';
    const rawChallenge = params.get('challenge');
    const initialChallenge: ArenaModeId | null =
      rawChallenge && isArenaModeId(rawChallenge)
        ? rawChallenge
        : null;
    const rawRegion = params.get('region');
    const initialRegion: RegionId | null =
      rawRegion && rawRegion in ADVENTURE_REGIONS
        ? (rawRegion as RegionId)
        : null;
    const rawWeapon = params.get('weapon');
    const devWeaponOverride: WeaponId | null =
      rawWeapon && isValidWeaponId(rawWeapon) ? rawWeapon : null;

    const engine = new ShadowstepEngine(
      container,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onToggleControls: () => {
          toggleControlsRef.current();
        },
        onOpenHubStation: (stationId) => {
          openHubStationRef.current(stationId);
        },
      },
      autoStart,
      initialChallenge,
      initialRegion,
      devWeaponOverride
    );
    engineRef.current = engine;

    if (params.get('hub') === '1') {
      engine.enterAnchorHub(false);
    } else if (params.get('tutorial') === '1') {
      engine.startTutorialLobby(false);
    } else if (params.get('story') === '1') {
      setShowStory(true);
    }

    const previewUi = params.get('preview_ui');
    if (
      previewUi === 'boon' ||
      previewUi === 'catalyst' ||
      previewUi === 'build' ||
      previewUi === 'results'
    ) {
      engine.applyPreviewUiMode(previewUi);
      if (previewUi === 'build') {
        setShowBuildOverview(true);
      }
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const openBuildOverview = useCallback(() => {
    if (!hud.isAnomalyRun || hud.inAnchorHub) return;
    if (hud.phase === 'playing') {
      pausedByBuildRef.current = true;
      engineRef.current?.pauseGame();
    } else {
      pausedByBuildRef.current = false;
    }
    engineRef.current?.playUiSound('click');
    setShowBuildOverview(true);
  }, [hud.isAnomalyRun, hud.inAnchorHub, hud.phase]);

  const closeBuildOverview = useCallback(() => {
    setShowBuildOverview(false);
    engineRef.current?.playUiSound('click');
    if (pausedByBuildRef.current) {
      pausedByBuildRef.current = false;
      engineRef.current?.resumeGame();
    }
  }, []);

  // Global Tab / B shortcut to open/close Active Build Overview during Anomaly Runs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Tab' && e.code !== 'KeyB') return;
      if (!hud.isAnomalyRun || hud.inAnchorHub) return;
      if (
        hud.phase !== 'playing' &&
        hud.phase !== 'paused' &&
        hud.phase !== 'boon_select' &&
        hud.phase !== 'catalyst_select'
      ) {
        return;
      }
      e.preventDefault();
      if (showBuildOverview) {
        closeBuildOverview();
      } else {
        openBuildOverview();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.isAnomalyRun, hud.inAnchorHub, hud.phase, showBuildOverview, openBuildOverview, closeBuildOverview]);

  const closeAllHubModals = useCallback(() => {
    setShowControls(false);
    setShowAnchor(false);
    setShowArmory(false);
    setShowRecords(false);
    setShowStory(false);
    setShowBuildOverview(false);
    pausedByBuildRef.current = false;
    engineRef.current?.setHubModalOpen(null);
  }, []);

  const handleEnterAnchorHub = useCallback(() => {
    closeAllHubModals();
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.enterAnchorHub(true);
  }, [closeAllHubModals]);

  const handleEnterTutorialLobby = useCallback(() => {
    closeAllHubModals();
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.startTutorialLobby(true);
  }, [closeAllHubModals]);

  const handleTutorialSelectWeapon = useCallback((weaponId: WeaponId) => {
    engineRef.current?.equipTutorialWeapon(weaponId);
  }, []);

  const handleTutorialRefillSkills = useCallback(() => {
    engineRef.current?.refillTutorialSkills();
  }, []);

  const handleStart = useCallback(() => {
    closeAllHubModals();
    engineRef.current?.playUiSound('confirm');
    bossCutsceneTriggeredRef.current = false;
    epilogueTriggeredRef.current = false;

    const watched = hud.playerProfile.watchedCutsceneIds ?? [];
    const prologue = getStoryEpisode('ep_prologue_0214');
    if (prologue && !watched.includes('ep_prologue_0214') && hud.phase === 'title') {
      setActiveCutscene({
        payload: buildStoryCutscenePayload(prologue),
        finishLabel: 'Enter Sector B2',
        onAfterComplete: () => {
          engineRef.current?.startAnomalyRun(true);
        },
      });
      return;
    }

    engineRef.current?.startAnomalyRun(true);
  }, [closeAllHubModals, hud.phase, hud.playerProfile.watchedCutsceneIds]);

  const handleStartChallenge = useCallback(
    (challengeId: ArenaModeId) => {
      closeAllHubModals();
      engineRef.current?.playUiSound('confirm');
      engineRef.current?.startMixedChallenge(challengeId, true);
    },
    [closeAllHubModals]
  );

  const handleStartMainChapel = useCallback(() => {
    closeAllHubModals();
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.startGame(true);
  }, [closeAllHubModals]);

  const handleInteractHubStation = useCallback((stationId: HubStationId) => {
    if (!engineRef.current) return;
    if (stationId === 'departure_gate') {
      engineRef.current.playUiSound('confirm');
      engineRef.current.startAnomalyRun(true);
      return;
    }
    engineRef.current.releasePointerLock();
    engineRef.current.setHubModalOpen(stationId);
    engineRef.current.playUiSound('click');
    openHubStationRef.current(stationId);
  }, []);

  const handlePurchaseUpgrade = useCallback(
    (upgradeId: PermanentUpgradeId, expectedCurrentRank: number): UpgradePurchaseResult => {
      if (!engineRef.current) {
        return {
          ok: false,
          errorCode: 'active_run_in_progress',
          errorMessage: 'The Anchor is unavailable right now.',
          upgradeId,
          previousRank: expectedCurrentRank,
          newRank: expectedCurrentRank,
          costPaid: 0,
          previousBalance: hud.playerProfile.anomalyResidue,
          newBalance: hud.playerProfile.anomalyResidue,
          profile: hud.playerProfile,
        };
      }
      const result = engineRef.current.purchasePermanentUpgrade(upgradeId, expectedCurrentRank);
      engineRef.current.playUiSound(result.ok ? 'confirm' : 'click');
      if (result.ok) {
        engineRef.current.notifyHubUpgradePurchased();
      }
      return result;
    },
    [hud.playerProfile]
  );

  const handleUnlockWeapon = useCallback(
    (weaponId: WeaponId): WeaponUnlockResult => {
      if (!engineRef.current) {
        return {
          ok: false,
          errorCode: 'active_run_in_progress',
          errorMessage: 'The Armory is unavailable right now.',
          weaponId,
          costPaid: 0,
          previousBalance: hud.playerProfile.anomalyResidue,
          newBalance: hud.playerProfile.anomalyResidue,
          profile: hud.playerProfile,
        };
      }
      const result = engineRef.current.unlockWeapon(weaponId);
      engineRef.current.playUiSound(result.ok ? 'confirm' : 'click');
      return result;
    },
    [hud.playerProfile]
  );

  const handleSelectWeapon = useCallback(
    (weaponId: WeaponId): WeaponSelectResult => {
      if (!engineRef.current) {
        return {
          ok: false,
          errorCode: 'active_run_in_progress',
          errorMessage: 'The Armory is unavailable right now.',
          weaponId,
          previousWeaponId: hud.playerProfile.selectedWeapon,
          profile: hud.playerProfile,
        };
      }
      const result = engineRef.current.selectWeapon(weaponId);
      engineRef.current.playUiSound(result.ok ? 'confirm' : 'click');
      return result;
    },
    [hud.playerProfile]
  );

  const handleUnlockAspect = useCallback(
    (aspectId: WeaponAspectId): AspectUnlockResult => {
      if (!engineRef.current) {
        return {
          ok: false,
          errorCode: 'active_run_in_progress',
          errorMessage: 'The Armory is unavailable right now.',
          aspectId,
          costPaid: 0,
          previousBalance: hud.playerProfile.anomalyResidue,
          newBalance: hud.playerProfile.anomalyResidue,
          profile: hud.playerProfile,
        };
      }
      const result = engineRef.current.unlockWeaponAspect(aspectId);
      engineRef.current.playUiSound(result.ok ? 'confirm' : 'click');
      return result;
    },
    [hud.playerProfile]
  );

  const handleSelectAspect = useCallback(
    (weaponId: WeaponId, aspectId: WeaponAspectId): AspectSelectResult => {
      if (!engineRef.current) {
        return {
          ok: false,
          errorCode: 'active_run_in_progress',
          errorMessage: 'The Armory is unavailable right now.',
          weaponId,
          aspectId,
          profile: hud.playerProfile,
        };
      }
      const result = engineRef.current.selectWeaponAspect(weaponId, aspectId);
      engineRef.current.playUiSound(result.ok ? 'confirm' : 'click');
      return result;
    },
    [hud.playerProfile]
  );

  const handleUnlockArtifact = useCallback(
    (artifactId: ArtifactId): ArtifactUnlockResult => {
      if (!engineRef.current) {
        return {
          ok: false,
          errorCode: 'active_run_in_progress',
          errorMessage: 'The Armory is unavailable right now.',
          artifactId,
          costPaid: 0,
          previousBalance: hud.playerProfile.anomalyResidue,
          newBalance: hud.playerProfile.anomalyResidue,
          profile: hud.playerProfile,
        };
      }
      const result = engineRef.current.unlockArtifact(artifactId);
      engineRef.current.playUiSound(result.ok ? 'confirm' : 'click');
      return result;
    },
    [hud.playerProfile]
  );

  const handleSelectArtifact = useCallback(
    (artifactId: ArtifactId | null): ArtifactSelectResult => {
      if (!engineRef.current) {
        return {
          ok: false,
          errorCode: 'active_run_in_progress',
          errorMessage: 'The Armory is unavailable right now.',
          artifactId,
          profile: hud.playerProfile,
        };
      }
      const result = engineRef.current.selectArtifact(artifactId);
      engineRef.current.playUiSound(result.ok ? 'confirm' : 'click');
      return result;
    },
    [hud.playerProfile]
  );

  const handleSelectBoon = useCallback((boonId: BoonId) => {
    setShowBuildOverview(false);
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.selectBoon(boonId);
  }, []);

  const handleSelectCatalyst = useCallback((boonId: BoonId) => {
    setShowBuildOverview(false);
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.selectCatalystBoon(boonId);
  }, []);

  const handleResolveChamberEvent = useCallback((optionId: string) => {
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.resolveChamberEventOption(optionId);
  }, []);

  const handleEnterDoor = useCallback((doorId: 'left' | 'right') => {
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.enterChamberDoor(doorId);
  }, []);

  const handleResume = useCallback(() => {
    setShowControls(false);
    engineRef.current?.playUiSound('click');
    engineRef.current?.resumeGame();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.playUiSound('click');
    engineRef.current?.pauseGame();
  }, []);

  const handleRestart = useCallback(() => {
    closeAllHubModals();
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.restartRun();
  }, [closeAllHubModals]);

  const handleRespawnCheckpoint = useCallback(() => {
    setShowControls(false);
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.respawnFromCheckpoint(true);
  }, []);

  const handleReturnTitle = useCallback(() => {
    closeAllHubModals();
    engineRef.current?.playUiSound('click');
    engineRef.current?.returnToTitle();
  }, [closeAllHubModals]);

  const handleResetProfile = useCallback(() => {
    engineRef.current?.playUiSound('confirm');
    engineRef.current?.resetPlayerProfile();
  }, []);

  const handleMarkLoreRead = useCallback((loreId: string) => {
    engineRef.current?.markLoreRead(loreId);
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  }, []);

  const handleMasterVolumeChange = useCallback((val: number) => {
    setMasterVolume(val);
    engineRef.current?.setMasterVolume(val);
  }, []);

  const handleSfxVolumeChange = useCallback((val: number) => {
    setSfxVolume(val);
    engineRef.current?.setSfxVolume(val);
  }, []);

  const handleAmbienceVolumeChange = useCallback((val: number) => {
    setAmbienceVolume(val);
    engineRef.current?.setAmbienceVolume(val);
  }, []);

  const handleSensitivityChange = useCallback((val: number) => {
    setSensitivity(val);
    engineRef.current?.setSensitivity(val);
  }, []);

  const handleSwitchForm = useCallback((form: CombatForm) => {
    engineRef.current?.switchForm(form);
  }, []);

  const handleOpenStory = useCallback(() => {
    setShowControls(false);
    setShowAnchor(false);
    setShowArmory(false);
    setShowRecords(false);
    engineRef.current?.releasePointerLock();
    engineRef.current?.playUiSound('click');
    setShowStory(true);
  }, []);

  const handlePlayCutsceneFromTheater = useCallback((payload: StoryCutscenePayload) => {
    engineRef.current?.playUiSound('confirm');
    setActiveCutscene({
      payload,
      finishLabel: 'Back to Story Cinema',
    });
  }, []);

  const handleCutsceneComplete = useCallback(
    (completedNormally: boolean) => {
      const current = activeCutscene;
      setActiveCutscene(null);
      if (current) {
        if (current.payload.episodeId) {
          engineRef.current?.markCutsceneWatched(current.payload.episodeId);
        } else if (current.payload.isFullReel && completedNormally) {
          for (const ep of STORY_EPISODES) {
            engineRef.current?.markCutsceneWatched(ep.id);
          }
        }
        current.onAfterComplete?.();
      }
    },
    [activeCutscene]
  );

  // Auto-trigger Act III Boss Intro cutscene on first Chamber 5 Sovereign arrival
  useEffect(() => {
    if (activeCutscene) return;
    if (!hud.isAnomalyRun || hud.phase !== 'playing') return;
    if (hud.chamberNumber < 5 || !hud.bossHud) return;
    if (bossCutsceneTriggeredRef.current) return;
    const watched = hud.playerProfile.watchedCutsceneIds ?? [];
    if (watched.includes('ep_act3_sovereign')) return;
    const bossEp = getStoryEpisode('ep_act3_sovereign');
    if (!bossEp) return;
    bossCutsceneTriggeredRef.current = true;
    engineRef.current?.pauseGame();
    setActiveCutscene({
      payload: buildStoryCutscenePayload(bossEp),
      finishLabel: 'Confront The Sovereign',
      onAfterComplete: () => {
        engineRef.current?.resumeGame();
      },
    });
  }, [
    activeCutscene,
    hud.isAnomalyRun,
    hud.phase,
    hud.chamberNumber,
    hud.bossHud,
    hud.playerProfile.watchedCutsceneIds,
  ]);

  // Auto-trigger Epilogue cutscene on first Anomaly Run victory
  useEffect(() => {
    if (activeCutscene) return;
    if (!hud.isAnomalyRun || hud.phase !== 'victory') return;
    if (epilogueTriggeredRef.current) return;
    const watched = hud.playerProfile.watchedCutsceneIds ?? [];
    if (watched.includes('ep_epilogue_0215')) return;
    const epilogue = getStoryEpisode('ep_epilogue_0215');
    if (!epilogue) return;
    epilogueTriggeredRef.current = true;
    setActiveCutscene({
      payload: buildStoryCutscenePayload(epilogue),
      finishLabel: 'View Run Results',
    });
  }, [activeCutscene, hud.isAnomalyRun, hud.phase, hud.playerProfile.watchedCutsceneIds]);

  const anyModalOpen =
    showArmory ||
    showAnchor ||
    showRecords ||
    showStory ||
    activeCutscene !== null ||
    showControls ||
    showBuildOverview ||
    hud.phase !== 'playing';

  // Always exit pointer lock and restore OS mouse cursor whenever Armory/Weapons or any modal opens
  useEffect(() => {
    if (!anyModalOpen) return;
    engineRef.current?.releasePointerLock();
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore if pointer lock exit is unavailable
    }
  }, [anyModalOpen]);

  const canOpenPreparationModals = hud.phase === 'title' || hud.inAnchorHub;
  const preparationCloseLabel = hud.inAnchorHub ? 'Return to The Anchor' : 'Return to Title';
  const titleAspectDef = getWeaponAspectDefinition(
    hud.playerProfile.selectedAspectsByWeapon[hud.playerProfile.selectedWeapon] ??
      getDefaultAspectForWeapon(hud.playerProfile.selectedWeapon)
  );
  const titleArtifactDef = getArtifactDefinition(hud.playerProfile.selectedArtifact);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#07090f]">
      {/* Dedicated isolated WebGL canvas mount (never re-mounted on HUD updates) */}
      <div
        ref={canvasMountRef}
        data-testid="shadowstep-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          spendableResidue={hud.playerProfile.anomalyResidue}
          selectedWeaponId={hud.playerProfile.selectedWeapon}
          selectedAspectName={titleAspectDef.name}
          selectedArtifactName={titleArtifactDef?.name ?? null}
          onEnterAnchorHub={handleEnterAnchorHub}
          onEnterTutorial={handleEnterTutorialLobby}
          onStartDirectRun={handleStart}
          onOpenArmory={() => {
            setShowControls(false);
            setShowAnchor(false);
            setShowRecords(false);
            engineRef.current?.playUiSound('click');
            setShowArmory(true);
          }}
          onOpenAnchor={() => {
            setShowControls(false);
            setShowArmory(false);
            setShowRecords(false);
            engineRef.current?.playUiSound('click');
            setShowAnchor(true);
          }}
          onOpenCodex={() => {
            setShowControls(false);
            setShowArmory(false);
            setShowAnchor(false);
            setShowStory(false);
            setRecordsInitialTab('codex');
            engineRef.current?.playUiSound('click');
            setShowRecords(true);
          }}
          onOpenStory={handleOpenStory}
          watchedStoryCount={buildStoryCampaignViewModel(hud.playerProfile).watchedCount}
          totalStoryCount={STORY_EPISODES.length}
          onOpenLore={() => {
            setShowControls(false);
            setShowArmory(false);
            setShowAnchor(false);
            setShowStory(false);
            setRecordsInitialTab('lore');
            engineRef.current?.playUiSound('click');
            setShowRecords(true);
          }}
          unreadLoreCount={buildLoreArchiveViewModel(hud.playerProfile).unreadCount}
          onStartChallenge={handleStartChallenge}
          onStartChapel={handleStartMainChapel}
          onOpenControls={() => {
            setShowAnchor(false);
            setShowArmory(false);
            setShowRecords(false);
            setShowStory(false);
            engineRef.current?.playUiSound('click');
            setShowControls(true);
          }}
        />
      )}

      {canOpenPreparationModals && showArmory && (
        <ArmoryModal
          profile={hud.playerProfile}
          onUnlockWeapon={handleUnlockWeapon}
          onSelectWeapon={handleSelectWeapon}
          onUnlockAspect={handleUnlockAspect}
          onSelectAspect={handleSelectAspect}
          onUnlockArtifact={handleUnlockArtifact}
          onSelectArtifact={handleSelectArtifact}
          closeLabel={preparationCloseLabel}
          onClose={() => {
            engineRef.current?.playUiSound('click');
            setShowArmory(false);
            if (hud.inAnchorHub) engineRef.current?.setHubModalOpen(null);
          }}
        />
      )}

      {canOpenPreparationModals && showAnchor && (
        <AnchorModal
          profile={hud.playerProfile}
          onPurchaseUpgrade={handlePurchaseUpgrade}
          closeLabel={preparationCloseLabel}
          onClose={() => {
            engineRef.current?.playUiSound('click');
            setShowAnchor(false);
            if (hud.inAnchorHub) engineRef.current?.setHubModalOpen(null);
          }}
        />
      )}

      {canOpenPreparationModals && showRecords && (
        <RecordsModal
          profile={hud.playerProfile}
          initialTab={recordsInitialTab}
          closeLabel={preparationCloseLabel}
          onMarkLoreRead={handleMarkLoreRead}
          onClose={() => {
            engineRef.current?.playUiSound('click');
            setShowRecords(false);
            setRecordsInitialTab('archive');
            if (hud.inAnchorHub) engineRef.current?.setHubModalOpen(null);
          }}
        />
      )}

      {canOpenPreparationModals && showStory && !activeCutscene && (
        <StoryModal
          profile={hud.playerProfile}
          closeLabel={preparationCloseLabel}
          onPlayCutscene={handlePlayCutsceneFromTheater}
          onClose={() => {
            engineRef.current?.playUiSound('click');
            setShowStory(false);
            if (hud.inAnchorHub) engineRef.current?.setHubModalOpen(null);
          }}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handleRestart}
          onToggleControls={() => {
            engineRef.current?.playUiSound('click');
            setShowControls((prev) => !prev);
          }}
          onSwitchForm={handleSwitchForm}
          onEnterDoor={handleEnterDoor}
          onInteractHubStation={handleInteractHubStation}
          onOpenBuildOverview={openBuildOverview}
          onOpenStory={handleOpenStory}
          onEnterTutorial={handleEnterTutorialLobby}
          onTutorialSelectWeapon={handleTutorialSelectWeapon}
          onTutorialRefillSkills={handleTutorialRefillSkills}
          onTutorialStartRun={handleStart}
        />
      )}

      {hud.phase === 'boon_select' && (
        <BoonSelectModal
          mode="boon"
          chamberNumber={hud.chamberNumber}
          chamberTotal={hud.chamberTotal}
          shards={hud.shards}
          activeBoonsCount={hud.activeBoons.length}
          offers={hud.boonOffers}
          onSelect={handleSelectBoon}
          onInspectBuild={openBuildOverview}
          onPreviewSelect={() => engineRef.current?.playUiSound('click')}
        />
      )}

      {hud.phase === 'catalyst_select' && (
        <BoonSelectModal
          mode="catalyst"
          chamberNumber={hud.chamberNumber}
          chamberTotal={hud.chamberTotal}
          shards={hud.shards}
          activeBoonsCount={hud.activeBoons.length}
          offers={[]}
          catalystOffers={hud.catalystOffers}
          onSelect={handleSelectCatalyst}
          onInspectBuild={openBuildOverview}
          onPreviewSelect={() => engineRef.current?.playUiSound('click')}
        />
      )}

      {hud.phase === 'chamber_event' && hud.activeChamberEvent && (
        <ChamberEventModal
          event={hud.activeChamberEvent}
          chamberTotal={hud.chamberTotal}
          runSeed={hud.runSeed}
          onResolveOption={handleResolveChamberEvent}
        />
      )}

      {(hud.phase === 'victory' || hud.phase === 'defeat') &&
      hud.isAnomalyRun &&
      hud.runResults ? (
        <RunResultsModal
          results={hud.runResults}
          onReturnAnchorHub={handleEnterAnchorHub}
          onStartNewRun={handleStart}
          onReturnTitle={handleReturnTitle}
        />
      ) : (
        (hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'defeat') &&
        !showBuildOverview && (
          <StatusModal
            phase={hud.phase}
            encounterMode={hud.encounterMode}
            inAnchorHub={hud.inAnchorHub}
            weaponId={hud.weaponId}
            runSeed={hud.runSeed}
            challengeLabel={hud.challengeLabel}
            chamberNumber={hud.chamberNumber}
            chamberTotal={hud.chamberTotal}
            activeBoons={hud.activeBoons}
            activeCorruptions={hud.activeCorruptions}
            shards={hud.shards}
            hasCheckpoint={hud.hasCheckpoint}
            checkpointName={hud.checkpointName}
            sealsTotal={hud.sealsTotal}
            discoveriesTotal={hud.discoveriesTotal}
            stats={hud.stats}
            deathLog={hud.deathLog}
            playerProfile={hud.playerProfile}
            sensitivity={sensitivity}
            onSensitivityChange={handleSensitivityChange}
            masterVolume={masterVolume}
            sfxVolume={sfxVolume}
            ambienceVolume={ambienceVolume}
            onMasterVolumeChange={handleMasterVolumeChange}
            onSfxVolumeChange={handleSfxVolumeChange}
            onAmbienceVolumeChange={handleAmbienceVolumeChange}
            onResume={handleResume}
            onRespawnCheckpoint={handleRespawnCheckpoint}
            onRestart={handleRestart}
            onEnterAnchorHub={handleEnterAnchorHub}
            onStartChallenge={handleStartChallenge}
            onStartMainChapel={handleStartMainChapel}
            onReturnTitle={handleReturnTitle}
            onResetProfile={handleResetProfile}
            onOpenBuildOverview={openBuildOverview}
          />
        )
      )}

      {showBuildOverview && hud.isAnomalyRun && !hud.inAnchorHub && (
        <BuildOverviewModal
          weaponId={hud.weaponId}
          aspectId={hud.aspectId}
          artifactId={hud.artifactId}
          runSeed={hud.runSeed}
          chamberNumber={hud.chamberNumber}
          chamberTotal={hud.chamberTotal}
          shards={hud.shards}
          activeBoons={hud.activeBoons}
          activeCorruptions={hud.activeCorruptions}
          resolvedBuildStats={hud.resolvedBuildStats}
          synergyProgress={hud.synergyProgress}
          onClose={closeBuildOverview}
        />
      )}

      {showControls && (
        <ControlsModal
          weaponId={hud.phase === 'title' ? hud.playerProfile.selectedWeapon : hud.weaponId}
          masterVolume={masterVolume}
          sfxVolume={sfxVolume}
          ambienceVolume={ambienceVolume}
          onMasterVolumeChange={handleMasterVolumeChange}
          onSfxVolumeChange={handleSfxVolumeChange}
          onAmbienceVolumeChange={handleAmbienceVolumeChange}
          onClose={() => {
            engineRef.current?.playUiSound('click');
            setShowControls(false);
          }}
        />
      )}

      {activeCutscene && (
        <CutscenePlayer
          cutscene={activeCutscene.payload}
          muted={muted}
          masterVolume={masterVolume}
          finishLabel={activeCutscene.finishLabel}
          onComplete={handleCutsceneComplete}
        />
      )}
    </main>
  );
}
