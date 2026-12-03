import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FRACTURE_TIMELINE,
  LORE_CATALOG,
  LORE_CATEGORY_ORDER,
  LORE_ENTRY_BY_ID,
  VALID_LORE_IDS,
  buildLoreArchiveViewModel,
  getSectorLoreDispatch,
  getWeaponLoreEntry,
  getWeaponLoreExcerpt,
  isLoreEntryUnlocked,
} from './lore';
import { NARRATIVE_FRAGMENTS } from './anomalyEvents';
import { ADVENTURE_DISCOVERIES } from './adventure';
import { WEAPON_IDS } from './weapons';
import {
  InMemoryProfileStorageAdapter,
  PlayerProfileService,
  createDefaultPlayerProfile,
} from './playerProfile';
import type { UrbanSceneId } from './types';

test('Lore catalog has unique IDs/codes, covers all 7 weapons, all anomaly fragments, and all chapel relics', () => {
  const ids = new Set<string>();
  const codes = new Set<string>();
  for (const entry of LORE_CATALOG) {
    assert.ok(!ids.has(entry.id), `Duplicate lore id: ${entry.id}`);
    assert.ok(!codes.has(entry.code), `Duplicate lore code: ${entry.code}`);
    assert.ok(entry.paragraphs.length >= 2, `Lore entry ${entry.id} should have rich narrative body`);
    assert.ok(entry.epigraph.length > 10, `Lore entry ${entry.id} should have epigraph`);
    ids.add(entry.id);
    codes.add(entry.code);
  }

  for (const weaponId of WEAPON_IDS) {
    const entry = getWeaponLoreEntry(weaponId);
    assert.ok(entry, `Missing weapon lore dossier for ${weaponId}`);
    assert.ok(getWeaponLoreExcerpt(weaponId).length > 12, `Missing weapon excerpt for ${weaponId}`);
  }

  for (const frag of NARRATIVE_FRAGMENTS) {
    assert.ok(VALID_LORE_IDS.has(frag.id), `Anomaly narrative fragment ${frag.id} must exist in Lore catalog`);
  }

  for (const disc of ADVENTURE_DISCOVERIES) {
    assert.ok(VALID_LORE_IDS.has(disc.id), `Broken Chapel discovery ${disc.id} must exist in Lore catalog`);
  }

  for (const beat of FRACTURE_TIMELINE) {
    assert.ok(LORE_ENTRY_BY_ID[beat.linkedLoreId], `Timeline beat ${beat.id} links to valid lore entry`);
  }
});

test('Starter lore is unlocked immediately on a fresh profile while progression entries remain locked with clear hints', () => {
  const profile = createDefaultPlayerProfile('2026-12-02T00:00:00.000Z');
  const vm = buildLoreArchiveViewModel(profile);

  assert.equal(vm.totalCount, LORE_CATALOG.length);
  assert.ok(vm.unlockedCount >= 8, `Expected >= 8 starter entries unlocked, got ${vm.unlockedCount}`);
  assert.ok(vm.unlockedCount < vm.totalCount, 'Progression entries should start locked');
  assert.equal(vm.unreadCount, vm.unlockedCount, 'All freshly unlocked starter entries start unread');

  for (const cat of LORE_CATEGORY_ORDER) {
    assert.ok(vm.categoryCounts[cat].total > 0, `Category ${cat} should contain entries`);
  }

  const phaseBladeLore = LORE_ENTRY_BY_ID.weapon_phase_blade;
  assert.equal(isLoreEntryUnlocked(phaseBladeLore, profile), false);
  const lockedView = vm.entries.find((e) => e.entry.id === 'weapon_phase_blade');
  assert.ok(lockedView?.lockHint && lockedView.lockHint.includes('Phase Blade'));
});

test('Unlocking weapons, encountering enemies, completing runs, and discovering field logs unlocks matching lore', () => {
  const profile = createDefaultPlayerProfile('2026-12-02T00:00:00.000Z');
  profile.unlockedWeapons.push('phase_blade', 'resonance_staff');
  profile.discoveredEnemyTypes.push('sentinel', 'void_acolyte');
  profile.runsStarted = 1;
  profile.runsCompleted = 1;
  profile.totalBossesDefeated = 1;
  profile.highestChamberReached = 5;
  profile.discoveredLoreIds.push('frag_substation_memo', 'disc_ossuary');
  profile.readLoreIds.push('world_fracture_0214', 'world_the_anchor');

  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.weapon_phase_blade, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.weapon_resonance_staff, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.weapon_rift_scythe, profile), false);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.entity_wardens_bulwarks, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.entity_acolytes_conduits, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.entity_fractured_sovereign, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.sector_urban_rooftop, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.frag_substation_memo, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.disc_ossuary, profile), true);
  assert.equal(isLoreEntryUnlocked(LORE_ENTRY_BY_ID.log_final_bell, profile), true);

  const vm = buildLoreArchiveViewModel(profile);
  assert.equal(vm.unreadCount, vm.unlockedCount - 2);
});

test('PlayerProfileService persists discoveredLoreIds and readLoreIds cleanly across reloads and rejects unknown IDs', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const svc1 = new PlayerProfileService({ storage });

  assert.equal(svc1.recordLoreDiscovery('not_a_real_lore_id'), false);
  assert.equal(svc1.markLoreRead('not_a_real_lore_id'), false);

  assert.equal(svc1.recordLoreDiscovery('frag_dock_manifest'), true);
  assert.equal(svc1.recordLoreDiscovery('frag_dock_manifest'), false);
  assert.equal(svc1.markLoreRead('world_fracture_0214'), true);
  assert.equal(svc1.markLoreRead('world_fracture_0214'), false);

  const svc2 = new PlayerProfileService({ storage });
  const reloaded = svc2.getProfile();
  assert.deepEqual(reloaded.discoveredLoreIds, ['frag_dock_manifest']);
  assert.deepEqual(reloaded.readLoreIds, ['world_fracture_0214']);
});

test('Every urban sector maps to a valid atmospheric lore dispatch', () => {
  const scenes: UrbanSceneId[] = [
    'urban_garage',
    'urban_subway',
    'urban_rooftop',
    'service_tunnel',
    'shopping_concourse',
    'loading_dock',
    'office_floor',
    'electrical_substation',
    'railway_platform',
  ];
  for (const scene of scenes) {
    const dispatch = getSectorLoreDispatch(scene);
    assert.ok(VALID_LORE_IDS.has(dispatch.loreId), `Dispatch loreId for ${scene} must be valid`);
    assert.ok(dispatch.title.length > 4);
    assert.ok(dispatch.text.length > 20);
  }
});
