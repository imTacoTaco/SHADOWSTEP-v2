/**
 * SHADOWSTEP — Pure Story Campaign, Animated Cutscene Script & In-Run Story Comms.
 *
 * Completely decoupled from React, DOM, Three.js, and binary image imports so it
 * can be deterministically unit-tested under Node (`tsx --test`).
 */

import type { PlayerProfile, SpecialChamberCategory } from './types';

export type StoryEpisodeId =
  | 'ep_prologue_0214'
  | 'ep_act1_anchor'
  | 'ep_act2_chapel'
  | 'ep_act3_sovereign'
  | 'ep_epilogue_0215';

export type StoryFrameKey =
  | 'fracture_sky'
  | 'subway_echo'
  | 'anchor_vault'
  | 'broken_chapel'
  | 'sovereign_summit'
  | 'dawn_0215';

export type StoryCameraMotion =
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'drift_up';

export type StoryParticleMood = 'rain' | 'embers' | 'ash' | 'static' | 'dawn';

export type StoryAudioMood = 'rift' | 'tension' | 'sanctuary' | 'boss' | 'dawn';

export type StorySpeakerRole = 'vera' | 'walker' | 'dispatch' | 'sovereign';

export interface StoryScene {
  id: string;
  frameKey: StoryFrameKey;
  timestampLabel: string;
  speaker: string;
  speakerRole: StorySpeakerRole;
  speakerAccent: string;
  headline: string;
  dialogue: string;
  durationSec: number;
  cameraMotion: StoryCameraMotion;
  particleMood: StoryParticleMood;
  audioMood: StoryAudioMood;
}

export interface StoryEpisode {
  id: StoryEpisodeId;
  actLabel: string;
  title: string;
  subtitle: string;
  synopsis: string;
  coverFrameKey: StoryFrameKey;
  accentHex: string;
  unlockHint: string;
  isUnlocked: (profile: PlayerProfile) => boolean;
  scenes: ReadonlyArray<StoryScene>;
}

export interface StoryEpisodeView {
  id: StoryEpisodeId;
  actLabel: string;
  title: string;
  subtitle: string;
  synopsis: string;
  coverFrameKey: StoryFrameKey;
  accentHex: string;
  unlockHint: string;
  unlocked: boolean;
  watched: boolean;
  totalDurationSec: number;
  sceneCount: number;
  scenes: ReadonlyArray<StoryScene>;
}

export interface StoryCampaignViewModel {
  episodes: StoryEpisodeView[];
  watchedCount: number;
  unlockedCount: number;
  totalCount: number;
  nextRecommendedEpisodeId: StoryEpisodeId;
}

export interface StoryCutscenePayload {
  id: string;
  episodeId?: StoryEpisodeId;
  actLabel: string;
  title: string;
  subtitle: string;
  accentHex: string;
  scenes: ReadonlyArray<StoryScene>;
  isFullReel?: boolean;
}

export interface InRunStoryComm {
  id: string;
  speaker: string;
  callsign: string;
  accentHex: string;
  text: string;
}

export const STORY_EPISODES: ReadonlyArray<StoryEpisode> = [
  {
    id: 'ep_prologue_0214',
    actLabel: 'PROLOGUE',
    title: '02:14:00 — The Night the Sky Split',
    subtitle: 'First Resonance Event · Spire 404',
    synopsis:
      'At 02:14 every clock in Sector Four stopped mid-second. Rain froze in the neon air as a violet tear opened above Spire 404—and only one operative stepped out of the static.',
    coverFrameKey: 'fracture_sky',
    accentHex: '#38e8f2',
    unlockHint: 'Available immediately',
    isUnlocked: () => true,
    scenes: [
      {
        id: 'pro_1_sky_split',
        frameKey: 'fracture_sky',
        timestampLabel: '02:14:00 · SPIRE 404 SKYLINE',
        speaker: 'VERA · ANCHOR AI',
        speakerRole: 'vera',
        speakerAccent: '#38e8f2',
        headline: '02:14:00 — THE FRACTURE',
        dialogue:
          'At 02:14, Spire 404 tore open the upper atmosphere. Every clock froze mid-beat, and the rain refused to touch the asphalt.',
        durationSec: 7.2,
        cameraMotion: 'zoom_in',
        particleMood: 'rain',
        audioMood: 'rift',
      },
      {
        id: 'pro_2_line_04',
        frameKey: 'subway_echo',
        timestampLabel: '02:14:00 · FLOODED LINE 04',
        speaker: 'DISPATCH · LINE 04',
        speakerRole: 'dispatch',
        speakerAccent: '#f43f5e',
        headline: 'ECHOES IN THE TUNNELS',
        dialogue:
          'Emergency broadcast—Sublevel Four is folding inward! Shadows are taking shape out of the derailment. If anyone can hear this—do not look at the Rift!',
        durationSec: 7.4,
        cameraMotion: 'pan_right',
        particleMood: 'static',
        audioMood: 'tension',
      },
      {
        id: 'pro_3_veil_walker',
        frameKey: 'anchor_vault',
        timestampLabel: '02:14:00 · THE ANCHOR VAULT',
        speaker: 'SUBJECT ZERO-4 · VEIL-WALKER',
        speakerRole: 'walker',
        speakerAccent: '#38e8f2',
        headline: 'STEP INTO THE VEIL',
        dialogue:
          'Twelve meters of volcanic basalt kept The Anchor intact. If the Sovereign wants this city trapped at 02:14 forever, I will climb Spire 404 and cut the loop myself.',
        durationSec: 7.6,
        cameraMotion: 'zoom_out',
        particleMood: 'embers',
        audioMood: 'sanctuary',
      },
    ],
  },
  {
    id: 'ep_act1_anchor',
    actLabel: 'ACT I',
    title: 'Twelve Meters of Basalt',
    subtitle: 'The Anchor Safehouse · Armory Briefing',
    synopsis:
      'Inside the shielded volcanic vault beneath Sector Four, Anchor AI VERA calibrates the Resonance Core and unlocks seven prototype Veil-weapons forged from stolen Rift shards.',
    coverFrameKey: 'anchor_vault',
    accentHex: '#38e8f2',
    unlockHint: 'Available immediately',
    isUnlocked: () => true,
    scenes: [
      {
        id: 'act1_1_core_sync',
        frameKey: 'anchor_vault',
        timestampLabel: 'THE ANCHOR · RESONANCE CORE',
        speaker: 'VERA · ANCHOR AI',
        speakerRole: 'vera',
        speakerAccent: '#38e8f2',
        headline: 'THE ANCHOR HOLDS',
        dialogue:
          'Every time you fall inside the Anomaly, the Core pulls your tether back to this vault—along with whatever Anomaly Residue clings to your blades.',
        durationSec: 7.2,
        cameraMotion: 'zoom_in',
        particleMood: 'embers',
        audioMood: 'sanctuary',
      },
      {
        id: 'act1_2_arsenal',
        frameKey: 'subway_echo',
        timestampLabel: 'SECTOR B2 · TRANSIT BREACH',
        speaker: 'SUBJECT ZERO-4 · VEIL-WALKER',
        speakerRole: 'walker',
        speakerAccent: '#a855f7',
        headline: 'SEVEN WAYS TO BREAK A LOOP',
        dialogue:
          'Daggers, Phase Blade, Void Bow, Resonance Staff, Gravebreaker, Reapers, Scythe—each weapon bends the Rift differently. Open the Departure Gate, VERA. I am going back in.',
        durationSec: 7.4,
        cameraMotion: 'pan_left',
        particleMood: 'rain',
        audioMood: 'tension',
      },
    ],
  },
  {
    id: 'ep_act2_chapel',
    actLabel: 'ACT II',
    title: 'Beneath the Concrete',
    subtitle: 'The Buried Chapel · Ancient Seals',
    synopsis:
      'Spire 404 did not invent the Rift. Deep beneath the flooded subway tunnels lies a forgotten stone cathedral—built centuries ago around three humming Resonance Seals.',
    coverFrameKey: 'broken_chapel',
    accentHex: '#a855f7',
    unlockHint: 'Start an Anomaly Run or reach Chamber 2',
    isUnlocked: (profile) =>
      profile.runsStarted >= 1 || profile.highestChamberReached >= 2,
    scenes: [
      {
        id: 'act2_1_buried_stone',
        frameKey: 'broken_chapel',
        timestampLabel: 'SUBLEVEL 07 · THE BROKEN CHAPEL',
        speaker: 'VERA · ANCHOR AI',
        speakerRole: 'vera',
        speakerAccent: '#a855f7',
        headline: 'OLDER THAN THE CITY',
        dialogue:
          'Structural scans just fractured—behind the subway concrete is gothic limestone older than Sector Four itself. Someone built a cathedral down here to cage the first Breach.',
        durationSec: 7.6,
        cameraMotion: 'drift_up',
        particleMood: 'ash',
        audioMood: 'rift',
      },
      {
        id: 'act2_2_three_seals',
        frameKey: 'subway_echo',
        timestampLabel: 'LINE 04 · SIGNAL INTERCEPT',
        speaker: 'SUBJECT ZERO-4 · VEIL-WALKER',
        speakerRole: 'walker',
        speakerAccent: '#38e8f2',
        headline: 'THE CHOIR NEVER STOPPED',
        dialogue:
          'Spire 404 drilled straight through the Chapel seals to harvest free power. Now the wardens of that cage are marching up through the transit tunnels.',
        durationSec: 7.4,
        cameraMotion: 'zoom_in',
        particleMood: 'static',
        audioMood: 'tension',
      },
    ],
  },
  {
    id: 'ep_act3_sovereign',
    actLabel: 'ACT III',
    title: 'Crown of Spire 404',
    subtitle: 'Boss Encounter · The Fractured Sovereign',
    synopsis:
      'At the rain-slicked summit helipad of Spire 404 waits the entity that wore the Breach like a crown—a towering storm of crimson glass and stolen memories.',
    coverFrameKey: 'sovereign_summit',
    accentHex: '#f43f5e',
    unlockHint: 'Reach Chamber 5 Boss Arena',
    isUnlocked: (profile) =>
      profile.highestChamberReached >= 5 || profile.totalBossesDefeated >= 1,
    scenes: [
      {
        id: 'act3_1_summit_standoff',
        frameKey: 'sovereign_summit',
        timestampLabel: 'CHAMBER 05 · SPIRE 404 HELIPAD',
        speaker: 'THE FRACTURED SOVEREIGN',
        speakerRole: 'sovereign',
        speakerAccent: '#f43f5e',
        headline: 'THE SOVEREIGN AWAKENS',
        dialogue:
          'You climb with borrowed steel, little echo. Every second outside this rooftop is ash and forgetting. Kneel inside 02:14—and become permanent.',
        durationSec: 7.6,
        cameraMotion: 'zoom_in',
        particleMood: 'embers',
        audioMood: 'boss',
      },
      {
        id: 'act3_2_defiance',
        frameKey: 'fracture_sky',
        timestampLabel: 'CHAMBER 05 · FINAL BREACH',
        speaker: 'SUBJECT ZERO-4 · VEIL-WALKER',
        speakerRole: 'walker',
        speakerAccent: '#38e8f2',
        headline: 'BREAK THE CROWN',
        dialogue:
          'VERA, lock the Anchor tether and cut the safety limiters. One more blink—and this frozen night ends here.',
        durationSec: 6.8,
        cameraMotion: 'zoom_out',
        particleMood: 'rain',
        audioMood: 'boss',
      },
    ],
  },
  {
    id: 'ep_epilogue_0215',
    actLabel: 'EPILOGUE',
    title: '02:15:00 — When the Rain Falls Again',
    subtitle: 'Anomaly Cleared · Dawn Over Sector Four',
    synopsis:
      'With the Sovereign shattered atop Spire 404, the violet seam stitches shut. Suspended raindrops finally strike the neon roof, and every clock ticks forward to 02:15.',
    coverFrameKey: 'dawn_0215',
    accentHex: '#fbbf24',
    unlockHint: 'Defeat the Fractured Sovereign to complete an Anomaly Run',
    isUnlocked: (profile) =>
      profile.runsCompleted >= 1 || profile.totalBossesDefeated >= 1,
    scenes: [
      {
        id: 'epi_1_rain_falls',
        frameKey: 'dawn_0215',
        timestampLabel: '02:15:00 · SPIRE 404 OVERLOOK',
        speaker: 'VERA · ANCHOR AI',
        speakerRole: 'vera',
        speakerAccent: '#fbbf24',
        headline: '02:15:00 — TIME RESUMES',
        dialogue:
          'Atmospheric shear collapsing... rain velocity restored. Across Sector Four, three million clocks just ticked past 02:14. You did it, Zero-4.',
        durationSec: 7.8,
        cameraMotion: 'zoom_out',
        particleMood: 'dawn',
        audioMood: 'dawn',
      },
      {
        id: 'epi_2_echoes_remain',
        frameKey: 'anchor_vault',
        timestampLabel: 'THE ANCHOR · NEW SIGNAL',
        speaker: 'SUBJECT ZERO-4 · VEIL-WALKER',
        speakerRole: 'walker',
        speakerAccent: '#38e8f2',
        headline: 'THE VEIL REMEMBERS',
        dialogue:
          'The sky closed, VERA—but the Buried Chapel below us is still humming. Keep the Armory lit. When the next Spire fractures, we will be waiting.',
        durationSec: 7.4,
        cameraMotion: 'pan_right',
        particleMood: 'embers',
        audioMood: 'sanctuary',
      },
    ],
  },
];

export const VALID_STORY_EPISODE_IDS: ReadonlySet<string> = new Set<string>(
  STORY_EPISODES.map((ep) => ep.id)
);

export function getStoryEpisode(id: StoryEpisodeId): StoryEpisode | undefined {
  return STORY_EPISODES.find((ep) => ep.id === id);
}

export function buildStoryCutscenePayload(
  episode: StoryEpisode
): StoryCutscenePayload {
  return {
    id: episode.id,
    episodeId: episode.id,
    actLabel: episode.actLabel,
    title: episode.title,
    subtitle: episode.subtitle,
    accentHex: episode.accentHex,
    scenes: episode.scenes,
    isFullReel: false,
  };
}

export function buildFullStoryPlaylist(): StoryCutscenePayload {
  const allScenes: StoryScene[] = [];
  for (const ep of STORY_EPISODES) {
    for (const scene of ep.scenes) {
      allScenes.push(scene);
    }
  }
  return {
    id: 'full_story_reel',
    actLabel: 'COMPLETE CAMPAIGN',
    title: 'SHADOWSTEP — Complete Story Reel',
    subtitle: 'Prologue through Epilogue · 5 Chapters',
    accentHex: '#38e8f2',
    scenes: allScenes,
    isFullReel: true,
  };
}

export function buildStoryCampaignViewModel(
  profile: PlayerProfile
): StoryCampaignViewModel {
  const watchedSet = new Set(profile.watchedCutsceneIds ?? []);
  const episodes: StoryEpisodeView[] = STORY_EPISODES.map((ep) => {
    const unlocked = ep.isUnlocked(profile);
    const watched = watchedSet.has(ep.id);
    const totalDurationSec = ep.scenes.reduce((acc, s) => acc + s.durationSec, 0);
    return {
      id: ep.id,
      actLabel: ep.actLabel,
      title: ep.title,
      subtitle: ep.subtitle,
      synopsis: ep.synopsis,
      coverFrameKey: ep.coverFrameKey,
      accentHex: ep.accentHex,
      unlockHint: ep.unlockHint,
      unlocked,
      watched,
      totalDurationSec: Math.round(totalDurationSec),
      sceneCount: ep.scenes.length,
      scenes: ep.scenes,
    };
  });

  const watchedCount = episodes.filter((e) => e.watched).length;
  const unlockedCount = episodes.filter((e) => e.unlocked).length;
  const firstUnwatchedUnlocked = episodes.find((e) => e.unlocked && !e.watched);
  const nextRecommendedEpisodeId =
    firstUnwatchedUnlocked?.id ?? episodes[0].id;

  return {
    episodes,
    watchedCount,
    unlockedCount,
    totalCount: episodes.length,
    nextRecommendedEpisodeId,
  };
}

/**
 * Selects a short, atmospheric in-run radio exchange from VERA (Anchor AI)
 * or Subject Zero-4 when breaching key chambers so the story unfolds during combat.
 */
export function selectInRunStoryComm(
  chamberNumber: number,
  category: SpecialChamberCategory,
  runsStarted: number
): InRunStoryComm | null {
  if (category === 'boss' || chamberNumber === 5) {
    return {
      id: 'comm_ch5_boss',
      speaker: 'VERA · ANCHOR AI',
      callsign: 'PRIORITY COMMS · SUMMIT',
      accentHex: '#f43f5e',
      text: 'Zero-4, rooftop breach confirmed. The Fractured Sovereign is holding the 02:14 lock—shatter its crown and pull the city out of the Rift.',
    };
  }
  if (chamberNumber === 1) {
    if (runsStarted <= 1) {
      return {
        id: 'comm_ch1_first',
        speaker: 'VERA · ANCHOR AI',
        callsign: 'ANCHOR LINK · CH 01',
        accentHex: '#38e8f2',
        text: 'Tether stable at Sector B2. Clear the Rift echoes ahead and ascend toward Spire 404—I will route Boons whenever a chamber stabilizes.',
      };
    }
    return {
      id: 'comm_ch1_return',
      speaker: 'SUBJECT ZERO-4 · VEIL-WALKER',
      callsign: 'FIELD LINK · CH 01',
      accentHex: '#38e8f2',
      text: 'Clock is still frozen at 02:14. Same neon rain, sharper blades—marking targets now, VERA.',
    };
  }
  if (chamberNumber === 2) {
    return {
      id: 'comm_ch2_transit',
      speaker: 'VERA · ANCHOR AI',
      callsign: 'ANCHOR LINK · CH 02',
      accentHex: '#a855f7',
      text: 'Detecting ancient stone resonances beneath Line 04. Something older than Spire 404 is bleeding upward through these tunnels.',
    };
  }
  if (chamberNumber === 3) {
    return {
      id: 'comm_ch3_mid',
      speaker: 'VERA · ANCHOR AI',
      callsign: 'ANCHOR LINK · CH 03',
      accentHex: '#a855f7',
      text: 'Halfway to the summit. The Sovereign knows you bypassed the sublevel seals—expect heavier Veil-wardens from here.',
    };
  }
  if (chamberNumber === 4) {
    return {
      id: 'comm_ch4_ascent',
      speaker: 'SUBJECT ZERO-4 · VEIL-WALKER',
      callsign: 'FIELD LINK · CH 04',
      accentHex: '#fbbf24',
      text: 'I can see the rooftop lightning through the cracked skylights. One more chamber, then we finish the Sovereign.',
    };
  }
  return null;
}
