import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORY_EPISODES,
  VALID_STORY_EPISODE_IDS,
  buildFullStoryPlaylist,
  buildStoryCampaignViewModel,
  buildStoryCutscenePayload,
  getStoryEpisode,
  selectInRunStoryComm,
} from './story';
import {
  InMemoryProfileStorageAdapter,
  PlayerProfileService,
  createDefaultPlayerProfile,
} from './playerProfile';

describe('Story Campaign & Animated Cutscene System', () => {
  it('defines 5 coherent episodes with valid keyframes, timings, and non-empty scripts', () => {
    assert.equal(STORY_EPISODES.length, 5);
    assert.equal(VALID_STORY_EPISODE_IDS.size, 5);

    const seenSceneIds = new Set<string>();
    for (const ep of STORY_EPISODES) {
      assert.ok(ep.title.trim().length > 0);
      assert.ok(ep.synopsis.trim().length > 20);
      assert.ok(ep.scenes.length >= 2, `${ep.id} should have at least 2 animated scenes`);
      for (const scene of ep.scenes) {
        assert.ok(!seenSceneIds.has(scene.id), `duplicate scene id ${scene.id}`);
        seenSceneIds.add(scene.id);
        assert.ok(scene.durationSec >= 5 && scene.durationSec <= 12);
        assert.ok(scene.dialogue.trim().length > 20);
        assert.ok(scene.speaker.trim().length > 0);
      }
    }
  });

  it('unlocks Prologue and Act I initially, then progressively unlocks Acts II, III, and Epilogue', () => {
    const fresh = createDefaultPlayerProfile();
    const vmFresh = buildStoryCampaignViewModel(fresh);
    assert.equal(vmFresh.totalCount, 5);
    assert.equal(vmFresh.unlockedCount, 2);
    assert.equal(vmFresh.watchedCount, 0);
    assert.equal(vmFresh.nextRecommendedEpisodeId, 'ep_prologue_0214');

    const midRun = createDefaultPlayerProfile();
    midRun.runsStarted = 1;
    midRun.highestChamberReached = 3;
    midRun.watchedCutsceneIds = ['ep_prologue_0214'];
    const vmMid = buildStoryCampaignViewModel(midRun);
    assert.equal(vmMid.unlockedCount, 3);
    assert.equal(vmMid.watchedCount, 1);
    assert.equal(vmMid.nextRecommendedEpisodeId, 'ep_act1_anchor');
    assert.equal(
      vmMid.episodes.find((e) => e.id === 'ep_act2_chapel')?.unlocked,
      true
    );
    assert.equal(
      vmMid.episodes.find((e) => e.id === 'ep_act3_sovereign')?.unlocked,
      false
    );

    const cleared = createDefaultPlayerProfile();
    cleared.runsStarted = 2;
    cleared.runsCompleted = 1;
    cleared.highestChamberReached = 5;
    cleared.totalBossesDefeated = 1;
    const vmCleared = buildStoryCampaignViewModel(cleared);
    assert.equal(vmCleared.unlockedCount, 5);
    assert.equal(
      vmCleared.episodes.every((e) => e.unlocked),
      true
    );
  });

  it('builds a full continuous story reel stitching all 5 episodes in order', () => {
    const reel = buildFullStoryPlaylist();
    assert.equal(reel.isFullReel, true);
    const totalExpectedScenes = STORY_EPISODES.reduce(
      (sum, ep) => sum + ep.scenes.length,
      0
    );
    assert.equal(reel.scenes.length, totalExpectedScenes);
    assert.equal(reel.scenes[0].id, STORY_EPISODES[0].scenes[0].id);
    assert.equal(
      reel.scenes[reel.scenes.length - 1].id,
      STORY_EPISODES[4].scenes[STORY_EPISODES[4].scenes.length - 1].id
    );

    const prologue = getStoryEpisode('ep_prologue_0214');
    assert.ok(prologue);
    const payload = buildStoryCutscenePayload(prologue);
    assert.equal(payload.episodeId, 'ep_prologue_0214');
    assert.equal(payload.scenes.length, 3);
  });

  it('selects distinct in-run VERA & Zero-4 radio comms across chambers 1-5', () => {
    const ch1First = selectInRunStoryComm(1, 'combat', 1);
    const ch1Return = selectInRunStoryComm(1, 'combat', 3);
    const ch3 = selectInRunStoryComm(3, 'combat', 1);
    const ch5Boss = selectInRunStoryComm(5, 'boss', 1);

    assert.ok(ch1First && ch1Return && ch3 && ch5Boss);
    assert.notEqual(ch1First.id, ch1Return.id);
    assert.equal(ch5Boss.id, 'comm_ch5_boss');
    assert.ok(ch5Boss.text.includes('Sovereign'));
  });

  it('persists watchedCutsceneIds cleanly across reloads and drops invalid episode IDs', () => {
    const storage = new InMemoryProfileStorageAdapter();
    const svc1 = new PlayerProfileService({ storage });

    assert.equal(svc1.recordCutsceneWatched('not_a_real_episode'), false);
    assert.equal(svc1.recordCutsceneWatched('ep_prologue_0214'), true);
    assert.equal(svc1.recordCutsceneWatched('ep_prologue_0214'), false);
    assert.equal(svc1.recordCutsceneWatched('ep_act3_sovereign'), true);

    const svc2 = new PlayerProfileService({ storage });
    const loaded = svc2.getProfile();
    assert.deepEqual(loaded.watchedCutsceneIds, [
      'ep_prologue_0214',
      'ep_act3_sovereign',
    ]);
  });
});
