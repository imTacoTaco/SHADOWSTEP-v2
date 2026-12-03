/**
 * SHADOWSTEP — World Lore Compendium, Fracture Timeline, & Discovery Progression.
 *
 * Pure, decoupled narrative data and unlock rules grounded directly in the game's
 * playable world: The 02:14 Fracture, Sub-Level 6 Anchor Safehouse, all 7 Resonance
 * Weapons, enemy entities & bosses, urban sectors, The Broken Chapel, and recovered
 * field transmissions.
 */

import type { EnemyVariant, PlayerProfile, UrbanSceneId, WeaponId } from './types';

export type LoreCategory = 'world' | 'weapons' | 'entities' | 'sectors' | 'logs';

export type LoreUnlockRule =
  | { kind: 'starter' }
  | { kind: 'weapon_unlocked'; weaponId: WeaponId; hint: string }
  | { kind: 'enemy_seen'; variants: readonly EnemyVariant[]; hint: string }
  | { kind: 'runs_started'; minRuns: number; hint: string }
  | { kind: 'runs_completed'; minCompletions: number; hint: string }
  | { kind: 'bosses_defeated'; minBosses: number; hint: string }
  | { kind: 'chamber_reached'; minChamber: number; hint: string }
  | { kind: 'discovered_id'; hint: string };

export interface LoreEntry {
  readonly id: string;
  readonly code: string;
  readonly category: LoreCategory;
  readonly title: string;
  readonly subtitle: string;
  readonly originStamp: string;
  readonly accentHex: string;
  readonly epigraph: string;
  readonly paragraphs: readonly string[];
  readonly fieldNote: string;
  readonly unlockRule: LoreUnlockRule;
  readonly relatedWeaponId?: WeaponId;
  readonly relatedSceneId?: UrbanSceneId;
}

export interface FractureTimelineBeat {
  readonly id: string;
  readonly timestamp: string;
  readonly eraLabel: string;
  readonly title: string;
  readonly location: string;
  readonly summary: string;
  readonly accentHex: string;
  readonly linkedLoreId: string;
}

export const LORE_CATEGORY_META: Readonly<
  Record<LoreCategory, { label: string; shortLabel: string; accentHex: string }>
> = Object.freeze({
  world: { label: 'World & Fracture', shortLabel: 'World', accentHex: '#38e8f2' },
  weapons: { label: 'Arsenal Dossiers', shortLabel: 'Weapons', accentHex: '#7cecf4' },
  entities: { label: 'Anomaly Entities', shortLabel: 'Entities', accentHex: '#f43f5e' },
  sectors: { label: 'Fractured Sectors', shortLabel: 'Sectors', accentHex: '#c084fc' },
  logs: { label: 'Field Logs', shortLabel: 'Field Logs', accentHex: '#f59e0b' },
});

export const LORE_CATEGORY_ORDER: readonly LoreCategory[] = Object.freeze([
  'world',
  'weapons',
  'entities',
  'sectors',
  'logs',
]);

export const LORE_CATALOG: readonly LoreEntry[] = Object.freeze([
  // ─── WORLD & FRACTURE ───────────────────────────────────────────────────────
  {
    id: 'world_fracture_0214',
    code: 'ARC-01',
    category: 'world',
    title: 'The 02:14 Fracture',
    subtitle: 'Origin of the Sky Rift & Frozen City',
    originStamp: 'ANCHOR ARCHIVE · INCIDENT ZERO',
    accentHex: '#38e8f2',
    epigraph:
      '“Every clock on Line 04 stopped at 02:14:00. The rain stopped falling seven seconds later.”',
    paragraphs: [
      'At 02:14 local time, a high-altitude spatial seam tore open directly above Spire 404. Within seconds, forty megawatts of municipal current drained downward into the bedrock beneath Grid 09, pulling the city’s transit tunnels, office towers, and parking decks out of linear time.',
      'Where concrete buckled, older architecture bled through—vast vaulted stone, bell-towers, and obsidian ward-seals belonging to an abyssal ruin the containment teams named the Broken Chapel. Two realities now occupy the same footprint, separated only by thin sheets of cyan static.',
      'Outside the Rift perimeter, the city appears abandoned and silent. Inside, every sector loops upon itself, rearranging corridors and spawning echoes of those caught on the midnight shift.',
    ],
    fieldNote:
      'Standard instruments drift by 12 milliseconds per meter inside fractured sectors. Only Anchor basalt holds true time.',
    unlockRule: { kind: 'starter' },
  },
  {
    id: 'world_the_anchor',
    code: 'ARC-02',
    category: 'world',
    title: 'The Anchor · Sub-Level 6',
    subtitle: 'Basalt Containment Vault & Safehouse',
    originStamp: 'SUB-LEVEL 6 · CONTAINMENT WING',
    accentHex: '#38e8f2',
    epigraph:
      '“Twelve meters of volcanic basalt is all that separates memory from static.”',
    paragraphs: [
      'Built forty years before the Incident as a deep-bore transformer bunker, Sub-Level 6 survived the Fracture intact because its walls were poured with dense iron-rich basalt aggregate. The Rift simply slid around it like water around a bridge pier.',
      'Surviving Veil-Walkers converted the vault into the Anchor: a permanent staging hall anchored around a stabilized Resonance Core. Its Upgrade Terminal weaves harvested Residue into lasting neural resilience, while the Armory Rack binds phase-alloy weapons without letting them dissolve.',
      'At the northern threshold stands the Departure Rift Gate—a controlled tear tuned to breach five consecutive fractured chambers up to the Spire rooftop.',
    ],
    fieldNote:
      'Never leave a weapon unbound outside the twelve-meter basalt ring; unanchored steel fractures into ash within minutes.',
    unlockRule: { kind: 'starter' },
  },
  {
    id: 'world_veil_walker',
    code: 'ARC-03',
    category: 'world',
    title: 'Subject Zero-4 · The Veil-Walker',
    subtitle: 'Half a Beat Ahead of Linear Time',
    originStamp: 'PERSONNEL FILE · CLASSIFIED',
    accentHex: '#7cecf4',
    epigraph:
      '“You did not escape the 02:14 express. You stepped sideways while the tunnel closed.”',
    paragraphs: [
      'Most people caught in the initial breach dissolved into Hollow echoes or froze in stairwell reflections. Subject Zero-4—known in Anchor dispatches simply as the Veil-Walker—survived with a split temporal shadow.',
      'That split grants the defining reflex of a Shadowstep operative: short-range phase dashes that slip clean through lethal strikes, and the ability to condense spilled Anomaly Residue without losing identity.',
      'Each defeat inside the Rift snaps the Veil-Walker back to Sub-Level 6’s basalt core. Run-only Boons evaporate on return, but permanent Resonance tuning and forged weapons endure across every descent.',
    ],
    fieldNote:
      'Phase Defiance is not invulnerability—it is a single emergency rewind pulled directly from the Anchor’s core.',
    unlockRule: { kind: 'starter' },
  },
  {
    id: 'world_anomaly_residue',
    code: 'ARC-04',
    category: 'world',
    title: 'Anomaly Residue & Resonance Boons',
    subtitle: 'Crystallized Spacetime & Power Families',
    originStamp: 'LAB MEMO · GRID 09',
    accentHex: '#c084fc',
    epigraph:
      '“The Rift bleeds when you break what it made. Collect the shards before the floor drinks them.”',
    paragraphs: [
      'Whenever a Fracture entity shatters, the displaced spacetime holding it together precipitates into luminous cyan-violet crystals called Anomaly Residue. Unlike temporary Chamber Boons—which dissolve the moment a run ends—Residue stays stable inside the Anchor’s basalt vault.',
      'During a descent, breached chambers also emit raw Resonance Boons across six harmonic families: Fracture, Momentum, Entropy, Bastion, Void, and Resonance. Combining compatible Boons unlocks rare Synergies and Legendary evolutions capable of reshaping a weapon’s entire rhythm.',
    ],
    fieldNote:
      'Corrupted Shrines amplify Boon resonance at the cost of temporary Fracture pressure. Those curses never follow you back to Sub-Level 6.',
    unlockRule: {
      kind: 'runs_started',
      minRuns: 1,
      hint: 'Enter your first Anomaly Run to unlock.',
    },
  },

  // ─── ARSENAL DOSSIERS (ALL 7 WEAPONS) ───────────────────────────────────────
  {
    id: 'weapon_spectral_daggers',
    code: 'WPN-01',
    category: 'weapons',
    title: 'Spectral Daggers',
    subtitle: 'Twin Shards of the Platform 4 Clockface',
    originStamp: 'ARMORY RECORD · DEFAULT BIND',
    accentHex: '#38e8f2',
    epigraph:
      '“Throw first to pin their shadow; step through the cut before they turn around.”',
    paragraphs: [
      'Forged from two fractured glass-steel hands salvaged from the shattered concourse clock on Line 04. Held in a low reverse-grip crouch, the twin blades hum at the exact frequency of the Veil-Walker’s split shadow.',
      'A thrown fan of spectral knives pins a luminous temporal Mark onto distant targets. Triggering Shadow Blink collapses the intervening space, teleporting the wielder directly behind the Marked foe for a lethal three-hit execution combo—and resetting the blink instantaneously if the quarry falls.',
      'At full Resonance, Phantom Waltz chains across the entire room in rapid backstab flashes, leaving every survivor Marked for follow-up slaughter.',
    ],
    fieldNote:
      'The only weapon in the Anchor Armory capable of true Shadow Blink teleportation; every other armament channels its own distinct Rift discipline.',
    unlockRule: { kind: 'starter' },
    relatedWeaponId: 'spectral_daggers',
  },
  {
    id: 'weapon_phase_blade',
    code: 'WPN-02',
    category: 'weapons',
    title: 'Phase Blade',
    subtitle: 'Mono-Molecular Obsidian Iaido Katana',
    originStamp: 'ARMORY RECORD · TOWER C VAULT',
    accentHex: '#c084fc',
    epigraph:
      '“Do not chase the cut. Sheathe the blade, and let space realize it has been severed.”',
    paragraphs: [
      'Recovered from an experimental optics lab on Floor 19 of Tower C, the Phase Blade was originally milled as a containment laser waveguide before the Fracture fused its core with violet void-glass.',
      'Wielded from a composed side-on iaido stance, it neither blinks nor rushes recklessly. Instead, Dimensional Cleave plants the wielder in a deflecting guard while launching three fifteen-meter crescent sword-waves straight through crowded ranks.',
      'Unleashing Chrono Iaido slows surrounding spacetime to a crawl—every strike delivered inside the stillness stacks delayed Spatial Rift Cuts that detonate simultaneously the instant time resumes.',
    ],
    fieldNote:
      'Disciplined spacing rewards the Phase Blade above all else; its crescent waves pierce shields and hallways alike.',
    unlockRule: {
      kind: 'weapon_unlocked',
      weaponId: 'phase_blade',
      hint: 'Unlock Phase Blade in the Armory (100 Residue).',
    },
    relatedWeaponId: 'phase_blade',
  },
  {
    id: 'weapon_void_bow',
    code: 'WPN-03',
    category: 'weapons',
    title: 'Void Bow',
    subtitle: 'Substation Coil & Gravity Prism Longbow',
    originStamp: 'ARMORY RECORD · GRID 09',
    accentHex: '#818cf8',
    epigraph:
      '“String the wire with riftlight; pull until the sky answers.”',
    paragraphs: [
      'Assembled by a stranded Grid 09 linesman from high-tension copper busbars and a cracked skylight prism. Its string does not hold physical arrows—drawing back condenses ambient Rift static into screaming astral bolts.',
      'When cornered, Vault & Starfall kicks the archer four and a half meters backward out of danger while calling down four staggered orbital arrow barrages across the targeted zone.',
      'Astral Barrage channels the full coil into a twenty-eight-meter piercing rail-snipe, followed by an overdrawn flurry where every shot splits into triple homing astral arrows.',
    ],
    fieldNote:
      'Maintain mid-to-long sightlines and use Vault & Starfall to kite armored pursuers into kill zones.',
    unlockRule: {
      kind: 'weapon_unlocked',
      weaponId: 'void_bow',
      hint: 'Unlock Void Bow in the Armory (140 Residue).',
    },
    relatedWeaponId: 'void_bow',
  },
  {
    id: 'weapon_resonance_staff',
    code: 'WPN-04',
    category: 'weapons',
    title: 'Resonance Staff',
    subtitle: 'Recovered Choir Conduit & Gravity Stabilizer',
    originStamp: 'ARMORY RECORD · CHOIR RELIC',
    accentHex: '#c084fc',
    epigraph:
      '“Only fools swing a tuning rod like a club. Lift your heels off the concrete and listen.”',
    paragraphs: [
      'A ceremonial conduit wrested from a fallen Void Acolyte inside the Hollow Sanctum. Crowned with a hovering amethyst stabilizer, the staff lifts its bearer off the ground into a weightless archmage hover.',
      'Every cast weaves pure ranged spellcraft: homing Arcane Bolts, twin Star-Shards, and an explosive Void Comet finisher that shatters gathered Fracture Marks. Aegis Nova blooms a protective five-second barrier while mending vitality and releasing eight homing amethyst missiles.',
      'At peak attunement, Arcane Sanctum conjures orbiting spell familiars that fire autonomously, knit wounds continuously, and accelerate every incantation.',
    ],
    fieldNote:
      'Pair Resonance Pulse’s gravity vortex with the third-cast Void Comet to detonate whole squads from afar.',
    unlockRule: {
      kind: 'weapon_unlocked',
      weaponId: 'resonance_staff',
      hint: 'Unlock Resonance Staff in the Armory (160 Residue).',
    },
    relatedWeaponId: 'resonance_staff',
  },
  {
    id: 'weapon_gravebreaker',
    code: 'WPN-05',
    category: 'weapons',
    title: 'Gravebreaker',
    subtitle: 'Basalt Blast-Door Cleaver of Sub-Level 6',
    originStamp: 'ARMORY RECORD · HEAVY FORGE',
    accentHex: '#f59e0b',
    epigraph:
      '“If a corridor refuses to hold still, nail it to the bedrock.”',
    paragraphs: [
      'Cut directly from a buckled basalt blast door during the third-day lockdown of the Anchor. Weighing more than an unaugmented human can lift, Gravebreaker relies on Rift-assisted inertia to swing through concrete and bone alike.',
      'Holding its Special charges Rupture into a seismic ground fissure, while Titan Leap vaults the wielder across the chamber in an armored meteor arc that craters everything beneath the impact zone.',
      'Invoking Colossus Form swells the wielder with basalt-hard resilience—slashing incoming damage, accelerating heavy swings, and sending forward shockwaves off every single cleaver arc.',
    ],
    fieldNote:
      'Gravebreaker’s massive poise damage breaks Bulwark guards and staggers elites faster than any light weapon.',
    unlockRule: {
      kind: 'weapon_unlocked',
      weaponId: 'gravebreaker',
      hint: 'Unlock Gravebreaker in the Armory (150 Residue).',
    },
    relatedWeaponId: 'gravebreaker',
  },
  {
    id: 'weapon_void_reapers',
    code: 'WPN-06',
    category: 'weapons',
    title: 'Void Reapers',
    subtitle: 'Twin Thermal-Vent Containment Pistols',
    originStamp: 'ARMORY RECORD · SECURITY WING',
    accentHex: '#fb923c',
    epigraph:
      '“Keep the barrels white-hot, spin when the vents shriek, and never let the chamber go quiet.”',
    paragraphs: [
      'Prototyped by Grid 09 security engineers to neutralize rogue static discharges before the collapse. Each pistol draws plasma straight from a micro-rift cell, building dangerous thermal Heat with every trigger pull.',
      'Rather than waiting passively for cooldowns, Bullet Storm vents one hundred percent of accumulated Heat in an instant while spinning through a 720-degree, twelve-shot piercing cyclone.',
      'Gun-Kata Overclock disables thermal lockouts altogether, surging fire rate by eighty-five percent and bending every bullet into automatic ricochets across nearby targets.',
    ],
    fieldNote:
      'Cycle Nullshot beams at high heat, then trigger Bullet Storm right before overheat to keep non-stop pressure.',
    unlockRule: {
      kind: 'weapon_unlocked',
      weaponId: 'void_reapers',
      hint: 'Unlock Void Reapers in the Armory (200 Residue).',
    },
    relatedWeaponId: 'void_reapers',
  },
  {
    id: 'weapon_rift_scythe',
    code: 'WPN-07',
    category: 'weapons',
    title: 'Rift Scythe',
    subtitle: 'Dimensional Harvester of the Abyssal Gate',
    originStamp: 'ARMORY RECORD · SANCTUM EDGE',
    accentHex: '#2dd4bf',
    epigraph:
      '“What the Fracture pulls apart, the crescent binds back together—only to reap it all at once.”',
    paragraphs: [
      'Salvaged from the stone threshold where the Collapsed Railway bleeds into the Hollow Sanctum. Its segmented alloy shaft extends mid-swing along magnetic tracks, allowing sweeping crescents that control entire rooms.',
      'Soul Tether & Reap casts spectral chains across a frontal cone, yanking scattered foes inward, engraving Fracture Marks, and reaping their essence to restore the wielder’s health.',
      'When Reaper’s Mark activates, glowing soul-tethers link up to six anomalies together—draining their life force every second and propagating forty-five percent of all damage dealt to one target across every linked enemy.',
    ],
    fieldNote:
      'Excels in crowded chambers: group enemies with Soul Tether or Event Horizon before activating Reaper’s Mark.',
    unlockRule: {
      kind: 'weapon_unlocked',
      weaponId: 'rift_scythe',
      hint: 'Unlock Rift Scythe in the Armory (250 Residue).',
    },
    relatedWeaponId: 'rift_scythe',
  },

  // ─── ANOMALY ENTITIES & BOSSES ──────────────────────────────────────────────
  {
    id: 'entity_hollow_whisper',
    code: 'ENT-01',
    category: 'entities',
    title: 'The Hollow & Static Whispers',
    subtitle: 'Echoes of the 02:14 Midnight Shift',
    originStamp: 'FIELD BESTIARY · CLASS I',
    accentHex: '#94a3b8',
    epigraph:
      '“They still turn toward the sound of footsteps, waiting for a train that never left the yard.”',
    paragraphs: [
      'Hollows are the most common imprint left behind by the Fracture—pale, faceless silhouettes formed where commuter crowds stood when the clocks stopped. Alone they are fragile, yet they swarm relentlessly toward any living heartbeat.',
      'Whispers drift behind them at mid-range, firing bursts of fractured static from torn radio frequencies. Clearing Whispers early prevents their crossfire from pinning you during heavy melee exchanges.',
    ],
    fieldNote:
      'Hollow packs are prime fuel for Rift Scythe tethers, Phase Blade waves, and Shadow Blink reset chains.',
    unlockRule: { kind: 'starter' },
  },
  {
    id: 'entity_wardens_bulwarks',
    code: 'ENT-02',
    category: 'entities',
    title: 'Sentinels, Wardens & Bulwarks',
    subtitle: 'Warped Containment Guards & Shieldbearers',
    originStamp: 'FIELD BESTIARY · CLASS II',
    accentHex: '#38e8f2',
    epigraph:
      '“Even after the walls fell, the night watch kept locking doors against nobody.”',
    paragraphs: [
      'Formed from the merged memory of municipal riot officers and the Broken Chapel’s stone watchmen, Sentinels and heavy Wardens patrol the center of breached chambers with methodical two-hit combos and shockwave slams.',
      'Bulwarks carry directional phase-plates that absorb frontal assaults. Flanking behind them—via Shadow Blink, a swift dash, or wide crescent arcs—bypasses their guard completely and shatters their poise.',
    ],
    fieldNote:
      'Backstabs and high-poise finishers crack Bulwark shields wide open for bonus damage.',
    unlockRule: {
      kind: 'enemy_seen',
      variants: ['sentinel', 'warden', 'bulwark'],
      hint: 'Defeat a Sentinel, Warden, or Bulwark in an Anomaly Run.',
    },
  },
  {
    id: 'entity_stalkers_revenants',
    code: 'ENT-03',
    category: 'entities',
    title: 'Ash Stalkers & Revenants',
    subtitle: 'Predators of the Blind Spots',
    originStamp: 'FIELD BESTIARY · CLASS II',
    accentHex: '#f59e0b',
    epigraph:
      '“If the overhead fluorescent flickers twice, dash sideways before you look up.”',
    paragraphs: [
      'Ash Stalkers hunt along tunnel pillars and ruined stairwells, lunging across open concrete with razor-fast gap closers. Their silhouettes dissolve into cinders whenever they evade.',
      'Revenants are darker, older manifestations—echoes of fallen Veil-Walkers who lost their tether to Sub-Level 6. They strike in predatory flurries and punish greedy combos without mercy.',
    ],
    fieldNote:
      'Time a Perfect Dash right as a Stalker flashes crimson to trigger Kinetic Rebound and turn the ambush around.',
    unlockRule: {
      kind: 'enemy_seen',
      variants: ['ash_stalker', 'revenant'],
      hint: 'Defeat an Ash Stalker or Revenant in an Anomaly Run.',
    },
  },
  {
    id: 'entity_acolytes_conduits',
    code: 'ENT-04',
    category: 'entities',
    title: 'Void Acolytes & Conduits',
    subtitle: 'Choir Channelers & Resonance Tethers',
    originStamp: 'FIELD BESTIARY · CLASS III',
    accentHex: '#c084fc',
    epigraph:
      '“Sever the singer first, or the chorus will never bleed.”',
    paragraphs: [
      'Void Acolytes wear the tattered geometry of the Broken Chapel’s Choir, projecting sweeping energy volleys and floor-bound Rift sigils from the edges of an encounter.',
      'Conduits act as living relay pylons—projecting shimmering tether beams that fortify nearby allies and accelerate their assault cadence. Destroying Conduits immediately breaks their protective network.',
    ],
    fieldNote:
      'Follow the glowing tether line straight back to the Conduit and focus it down before committing to armored elites.',
    unlockRule: {
      kind: 'enemy_seen',
      variants: ['void_acolyte', 'conduit'],
      hint: 'Defeat a Void Acolyte or Conduit in an Anomaly Run.',
    },
  },
  {
    id: 'entity_fractured_sovereign',
    code: 'ENT-05',
    category: 'entities',
    title: 'The Fractured Sovereign',
    subtitle: 'Apex Anomaly of Spire 404',
    originStamp: 'BOSS DOSSIER · CODE RED',
    accentHex: '#f43f5e',
    epigraph:
      '“Above the clouds, where the sky split in two, something put on the city’s crown.”',
    paragraphs: [
      'Towering over the rain-slicked helipad of Spire 404, the Fractured Sovereign is the focal consciousness keeping the metropolitan Rift open. Its shifting crown channels both municipal lightning and abyssal choir-fire.',
      'As its poise and vitality break across three escalating phases, the Sovereign tears secondary fissures across the rooftop and calls down synchronized strike patterns meant to overwhelm careless footwork.',
      'Even when banished, the Sovereign reforms at the summit of the next 02:14 loop—yet every victory weakens the sky seam and yields a rich surge of pure Anomaly Residue.',
    ],
    fieldNote:
      'Save your F Ultimate or Phase Defiance for Phase 3 when rooftop hazards compress safe footing.',
    unlockRule: {
      kind: 'bosses_defeated',
      minBosses: 1,
      hint: 'Defeat a Spire Boss at Chamber 5 to declassify.',
    },
  },
  {
    id: 'entity_abyssal_lords',
    code: 'ENT-06',
    category: 'entities',
    title: 'The Architect, Devourer & Exemplar',
    subtitle: 'Sovereigns of the Deeper Seam',
    originStamp: 'BOSS DOSSIER · OMEGA',
    accentHex: '#f43f5e',
    epigraph:
      '“One redraws the rooms, one drinks the power grid, and one keeps the final chapel gate.”',
    paragraphs: [
      'Anchor telemetry identifies three deeper apex manifestations linked to the Fracture’s core. The Architect folds corridors and deploys geometric kill-zones; the Devourer is the ravenous void beneath Grid 09 that drained forty megawatts from the city feeders.',
      'Deep within the classic Broken Chapel stands the Sanctum Exemplar—the last sworn guardian of the Abyssal Gate, bound behind three ancient choir seals long before the modern city was ever paved above it.',
    ],
    fieldNote:
      'Breaking all three seals in the Broken Chapel or surviving to Chamber 5 brings you face to face with these apex wardens.',
    unlockRule: {
      kind: 'enemy_seen',
      variants: ['architect', 'devourer', 'exemplar', 'fractured_boss'],
      hint: 'Confront an Apex Boss (Fractured Sovereign, Architect, Devourer, or Exemplar).',
    },
  },

  // ─── FRACTURED SECTORS ──────────────────────────────────────────────────────
  {
    id: 'sector_urban_garage',
    code: 'SEC-B2',
    category: 'sectors',
    title: 'Sector B2 · Underground Parking',
    subtitle: 'First Breach Below the Spire',
    originStamp: 'SECTOR BRIEFING · LEVEL B2',
    accentHex: '#38e8f2',
    epigraph:
      '“Headlights still idle in empty bays while cyan rifts chew through the support columns.”',
    paragraphs: [
      'Every run from Sub-Level 6 surfaces first into the concrete sprawl of Sector B2. Yellow hazard striping and stalled commuter sedans frame an active vertical cyan fissure humming at the deck’s center.',
      'Because its sightlines are wide and its pillars predictable, Anchor veterans treat Sector B2 as the proving ground to establish early Boon momentum before descending deeper into the transit ring.',
    ],
    fieldNote:
      'Use concrete columns to break Void Acolyte fire while circling around the central Rift fissure.',
    unlockRule: { kind: 'starter' },
    relatedSceneId: 'urban_garage',
  },
  {
    id: 'sector_urban_subway',
    code: 'SEC-L4',
    category: 'sectors',
    title: 'Line 04 · Anomaly Subway Platform',
    subtitle: 'Where the 02:14 Express Vanished',
    originStamp: 'SECTOR BRIEFING · TRANSIT LINE 04',
    accentHex: '#f43f5e',
    epigraph:
      '“Lockdown strobes still sweep red across the tiled walls; the departure board flashes 02:14 forever.”',
    paragraphs: [
      'Line 04 was ground zero for the subterranean wave of the Fracture. Derailed cars sit half-fused into blackened masonry, bathing the platform in crimson emergency lighting.',
      'Tight flanks along the track bed make Line 04 a lethal ambush zone for Ash Stalkers and sweeping AoE casters, rewarding aggressive dashes and crowd-control Specials.',
    ],
    fieldNote:
      'Watch the glowing rift seam along the central platform—stepping across it during an enemy surge invites heavy chip damage.',
    unlockRule: { kind: 'starter' },
    relatedSceneId: 'urban_subway',
  },
  {
    id: 'sector_urban_rooftop',
    code: 'SEC-404',
    category: 'sectors',
    title: 'Spire 404 · Rooftop Overlook',
    subtitle: 'Helipad Beneath the Sky Rift',
    originStamp: 'SECTOR BRIEFING · SUMMIT',
    accentHex: '#c084fc',
    epigraph:
      '“Up here the rain hangs suspended like shattered glass, lit from above by a wound in the night.”',
    paragraphs: [
      'Crowning the highest commercial tower in the quarantine zone, Spire 404’s helipad sits directly beneath the primary Sky Rift. Every five-chamber descent culminates on this windswept deck.',
      'There are no blind hallways to hide behind at the summit—only open wet tarmac, perimeter railings, and the full weight of an apex Anomaly awaiting your final build.',
    ],
    fieldNote:
      'Reaching Spire 404 requires clearing four prior sectors; inspect your Build Overview (Tab) before stepping through the final boss door.',
    unlockRule: {
      kind: 'chamber_reached',
      minChamber: 4,
      hint: 'Reach Chamber 4 in an Anomaly Run to declassify.',
    },
    relatedSceneId: 'urban_rooftop',
  },
  {
    id: 'sector_subcity_grid',
    code: 'SEC-G9',
    category: 'sectors',
    title: 'The Sub-City Grid',
    subtitle: 'Substation, Docks, Concourse & Tower C',
    originStamp: 'SECTOR BRIEFING · INTERMEDIATE RING',
    accentHex: '#38bdf8',
    epigraph:
      '“Six districts folded together like torn pages—walk out of a loading bay and step straight into an office floor.”',
    paragraphs: [
      'Between Sector B2 and Spire 404 lies a shifting labyrinth of six urban chambers: the Flooded Service Tunnel, the Abandoned Shopping Concourse, Port Spur Loading Dock, Tower C’s Ruined Office Floor, Grid 09 Electrical Substation, and the Collapsed Railway Platform.',
      'Each run weaves a new seeded path through these districts, inserting high-risk Fracture Trials, Corrupted Shrines, Sanctuaries, and Anomaly Caches along the two exit doors of every cleared room.',
    ],
    fieldNote:
      'Pay close attention to door icons after clearing a chamber—choosing between a Sanctuary heal and a Corrupted Shrine surge often defines a winning run.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Visit any mid-run sector (Substation, Office, Docks, Concourse, Tunnel, or Railway).',
    },
  },
  {
    id: 'sector_broken_chapel',
    code: 'SEC-00',
    category: 'sectors',
    title: 'The Broken Chapel',
    subtitle: 'The Ancient Ruin Beneath the Concrete',
    originStamp: 'ARCHAEOLOGICAL RECORD · DEEP LAYER',
    accentHex: '#a855f7',
    epigraph:
      '“We did not build the city on solid earth. We paved over a locked door.”',
    paragraphs: [
      'Long before steel girders or transit tunnels existed, an order known only as the Vigil raised a vast stone chapel over an abyssal fissure: the Forsaken Entrance, the Shattered Cloister, the Hollow Sanctum, and the Abyssal Gate.',
      'Their Choir sealed the rift behind three luminous wardstones, swearing never to look into what answered back. When Grid 09 bored too deeply into the bedrock, those ancient wards finally cracked—and the Chapel rose into the city’s foundations.',
    ],
    fieldNote:
      'Enter the Classic Chapel from Practice Maps to explore its four regions, shatter the three Ancient Seals, and recover its carved testaments.',
    unlockRule: { kind: 'starter' },
  },

  // ─── RECOVERED FIELD LOGS (INTEGRATES ANOMALY FRAGMENTS + CHAPEL RELICS) ────
  {
    id: 'log_anchor_zero',
    code: 'LOG-00',
    category: 'logs',
    title: 'Anchor Directive 001',
    subtitle: 'Standing Orders for Veil-Walkers',
    originStamp: 'THE ANCHOR · SUB-LEVEL 6',
    accentHex: '#38e8f2',
    epigraph:
      '“If you can read this terminal, the basalt held.”',
    paragraphs: [
      'To whichever operative wakes beside the Core next: the municipal relay went dark fourteen hours ago. The containment blast doors are sealed from the outside, and the Departure Gate is our only working breach vector back toward Spire 404.',
      'Use the Training Lobby to attune your stance whenever you bind a new weapon. Every armament in the Rack fights on its own rules—forcing dagger habits onto a heavy cleaver or an arcane staff will get you folded before Chamber 2.',
      'Bring back every shard of Residue you can carry. We do not need to survive forever; we only need to break the Sovereign long enough to close the sky.',
    ],
    fieldNote:
      'Found pinned beside the Anchor Core console on initial activation.',
    unlockRule: { kind: 'starter' },
  },
  {
    id: 'frag_transit_log',
    code: 'LOG-01',
    category: 'logs',
    title: 'Line 04 Emergency Dispatch',
    subtitle: 'Recovered Transit Black-Box Recording',
    originStamp: 'SECTOR L4 · TRANSIT LOG',
    accentHex: '#f43f5e',
    epigraph:
      '“Dispatch to Train 404—confirm platform clearance, over. Train 404, respond.”',
    paragraphs: [
      'The 02:14 express never cleared the junction. Every watch on the platform stopped at the same second the ceiling tore open.',
      'Platform cameras recorded seventeen seconds of violet lightning arcing down the third rail before the feed looped back to an empty station. Maintenance crews sent down the stairwell at 02:30 found the turnstiles still spinning in dry air.',
    ],
    fieldNote:
      'Recovered from Special Chamber transmissions across Line 04 and adjacent transit hubs.',
    unlockRule: { kind: 'starter' },
  },
  {
    id: 'frag_substation_memo',
    code: 'LOG-02',
    category: 'logs',
    title: 'Substation Load Report',
    subtitle: 'Grid 09 Telemetry Anomaly',
    originStamp: 'GRID 09 · SUBSTATION',
    accentHex: '#38bdf8',
    epigraph:
      '“Breaker banks are open, mains are dead, and the needle is still pinned past red.”',
    paragraphs: [
      'Turbines kept drawing forty megawatts three days after the city cut the feeders. Something underneath was drinking the grid.',
      'Copper busbars along Bay 3 began humming in a three-note chord audible through ear protection. Two engineers tried cutting the ground straps; their tools came away glowing cyan and cold as winter glass.',
    ],
    fieldNote:
      'Discover this log inside Special Chamber Events during an Anomaly Run.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Discover in a Special Chamber Event (Sanctuary, Cache, or Shrine).',
    },
  },
  {
    id: 'frag_anchor_charter',
    code: 'LOG-03',
    category: 'logs',
    title: 'Anchor Containment Note',
    subtitle: 'Structural Metallurgy Assessment',
    originStamp: 'THE ANCHOR · SUB-LEVEL 6',
    accentHex: '#38e8f2',
    epigraph:
      '“Twelve meters of stone is a shelter. Thirteen meters is already gone.”',
    paragraphs: [
      'Basalt shielding holds the fracture back for twelve meters. Beyond the blast doors, concrete remembers shapes that never existed.',
      'Survey teams chalked distance markers along the access corridor every evening. By morning, the chalk beyond twelve meters had rearranged itself into Gothic arches and choir notations nobody on staff knew how to draw.',
    ],
    fieldNote:
      'Discover this log inside Special Chamber Events during an Anomaly Run.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Discover in a Special Chamber Event during an Anomaly Run.',
    },
  },
  {
    id: 'frag_office_voicemail',
    code: 'LOG-04',
    category: 'logs',
    title: 'Floor 19 Unsent Draft',
    subtitle: 'Recovered Workstation Audio',
    originStamp: 'TOWER C · OFFICE FLOOR',
    accentHex: '#c084fc',
    epigraph:
      '“If you’re still in the stairwell, turn off your phone screen.”',
    paragraphs: [
      'Do not look at the reflection in the stairwell glass. It moves half a beat before you do.',
      'We barricaded the conference room after the elevators started opening onto stone pillars instead of the lobby. Someone keeps knocking from the side that faces forty stories of open air.',
    ],
    fieldNote:
      'Discover this log inside Special Chamber Events during an Anomaly Run.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Discover in a Special Chamber Event during an Anomaly Run.',
    },
  },
  {
    id: 'frag_dock_manifest',
    code: 'LOG-05',
    category: 'logs',
    title: 'Bay 7 Manifest Stamp',
    subtitle: 'Port Spur Freight Ledger',
    originStamp: 'PORT SPUR · LOADING DOCK',
    accentHex: '#f59e0b',
    epigraph:
      '“Bill of lading signed in triplicate; sender column left blank.”',
    paragraphs: [
      'Fourteen sealed containers marked OBSIDIAN BALLAST. Thirteen arrived empty; the fourteenth is still humming.',
      'Forklift operators refused to pull the pins after frost formed across the steel doors in midsummer. When the Fracture hit two nights later, Bay 7’s floor split cleanly around the fourteenth crate without scratching its paint.',
    ],
    fieldNote:
      'Discover this log inside Special Chamber Events during an Anomaly Run.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Discover in a Special Chamber Event during an Anomaly Run.',
    },
  },
  {
    id: 'frag_concourse_pa',
    code: 'LOG-06',
    category: 'logs',
    title: 'Atrium Loop Tape',
    subtitle: 'Concourse PA Archive',
    originStamp: 'CONCOURSE · NORTH WING',
    accentHex: '#7cecf4',
    epigraph:
      '“Attention shoppers: the north exit is temporarily—” [STATIC]',
    paragraphs: [
      'The escalators still turn in the dark. Whatever gathers at the top floor does not use the stairs.',
      'Security mics along the mezzanine captured footsteps pacing in unison around the fountain court long after evacuation. Thermal sensors showed the room at four degrees below freezing.',
    ],
    fieldNote:
      'Discover this log inside Special Chamber Events during an Anomaly Run.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Discover in a Special Chamber Event during an Anomaly Run.',
    },
  },
  {
    id: 'disc_ossuary',
    code: 'REL-01',
    category: 'logs',
    title: 'Vow of the Vigil',
    subtitle: 'Inscribed Tablet · Forsaken Entrance',
    originStamp: 'BROKEN CHAPEL · OSSUARY',
    accentHex: '#f59e0b',
    epigraph:
      '“Hold the nave, keep the cold flame, and never answer the abyss.”',
    paragraphs: [
      'Before the Choir peered into the abyss, they swore to guard the nave from what answered back. Their blades shattered first; their oaths soon followed.',
      'Even now, cyan resonance gathers where their vigil braziers burned, mending the vitality of any wanderer who pauses to read their final pledge.',
    ],
    fieldNote:
      'Inspect the Ossuary relic in the Forsaken Entrance of The Broken Chapel to unlock.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Inspect the Ossuary relic in The Broken Chapel (Practice Maps → Chapel).',
    },
  },
  {
    id: 'disc_reliquary',
    code: 'REL-02',
    category: 'logs',
    title: "Bell-Keeper's Testament",
    subtitle: 'Inscribed Tablet · Shattered Cloister',
    originStamp: 'BROKEN CHAPEL · RELIQUARY',
    accentHex: '#f59e0b',
    epigraph:
      '“Strike the iron once for the living, twice for the stone that stays behind.”',
    paragraphs: [
      'When the cloister cracked above the void, the stone wardens refused to yield their watch. Even carved limestone remembers duty long after grace departs.',
      'The Bell-Keeper’s log ends mid-sentence—the exact moment the bell rope severed and the first Choir seal flickered crimson.',
    ],
    fieldNote:
      'Inspect the Reliquary relic in the Shattered Cloister of The Broken Chapel to unlock.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Inspect the Reliquary relic in The Broken Chapel.',
    },
  },
  {
    id: 'disc_scriptorium',
    code: 'REL-03',
    category: 'logs',
    title: 'Canticle of Three Seals',
    subtitle: 'Inscribed Tablet · Hollow Sanctum',
    originStamp: 'BROKEN CHAPEL · SCRIPTORIUM',
    accentHex: '#a855f7',
    epigraph:
      '“West for iron, East for voice, North for the threshold that must never open.”',
    paragraphs: [
      'Three wardstones bind the northern threshold against the Exemplar beyond the rift. Strike or attune each seal to break the Choir’s final ward.',
      'Scribes warned that shattering the seals would not kill the Exemplar—only force it out from behind its veil so a blade touched by shadow might finally reach it.',
    ],
    fieldNote:
      'Inspect the Scriptorium relic in the Hollow Sanctum of The Broken Chapel to unlock.',
    unlockRule: {
      kind: 'discovered_id',
      hint: 'Inspect the Scriptorium relic in The Broken Chapel.',
    },
  },
  {
    id: 'log_final_bell',
    code: 'LOG-07',
    category: 'logs',
    title: 'Spire 404 After-Action Report',
    subtitle: 'Declassified Upon First Sovereign Victory',
    originStamp: 'THE ANCHOR · CLEARANCE OMEGA',
    accentHex: '#34d399',
    epigraph:
      '“For eleven seconds after the Sovereign fell, the clocks ticked forward to 02:15.”',
    paragraphs: [
      'When the Fractured Sovereign shattered atop Spire 404, barometric sensors inside Sub-Level 6 registered a clean breath of rain-cooled outside air—the first since the Incident began.',
      'The Sky Rift did not close permanently, but its pulse slowed by half. With every completed descent, the Anchor reclaims another meter of bedrock, proving the city is not lost—only waiting for the veil to be cut clean away.',
    ],
    fieldNote:
      'Unlocked permanently upon completing a full 5-Chamber Anomaly Run.',
    unlockRule: {
      kind: 'runs_completed',
      minCompletions: 1,
      hint: 'Complete a full 5-Chamber Anomaly Run to declassify.',
    },
  },
]);

export const LORE_ENTRY_BY_ID: Readonly<Record<string, LoreEntry>> = Object.freeze(
  Object.fromEntries(LORE_CATALOG.map((entry) => [entry.id, entry]))
);

export const ALL_LORE_IDS: readonly string[] = Object.freeze(LORE_CATALOG.map((e) => e.id));
export const VALID_LORE_IDS: ReadonlySet<string> = new Set(ALL_LORE_IDS);

export const FRACTURE_TIMELINE: readonly FractureTimelineBeat[] = Object.freeze([
  {
    id: 'tl_chapel',
    timestamp: 'BEFORE THE CITY',
    eraLabel: 'ERA 00',
    title: 'The Three Seals of the Vigil',
    location: 'The Broken Chapel',
    summary:
      'An ancient order binds an abyssal fissure beneath bedrock behind three luminous Choir wardstones, sealing the Sanctum Exemplar below.',
    accentHex: '#a855f7',
    linkedLoreId: 'sector_broken_chapel',
  },
  {
    id: 'tl_ballast',
    timestamp: 'T − 48 HOURS',
    eraLabel: 'PRE-INCIDENT',
    title: 'Fourteen Crates of Obsidian Ballast',
    location: 'Port Spur · Bay 7 & Grid 09',
    summary:
      'Deep-bore excavations under Grid 09 crack the buried sanctum crust. Thirteen sealed freight containers arrive empty; the fourteenth hums through midsummer frost.',
    accentHex: '#f59e0b',
    linkedLoreId: 'frag_dock_manifest',
  },
  {
    id: 'tl_0214',
    timestamp: '02:14:00',
    eraLabel: 'INCIDENT ZERO',
    title: 'The Sky Rift Tears Open',
    location: 'Spire 404 & Line 04 Subway',
    summary:
      'Forty megawatts drain downward into the bedrock. Every watch stops at 02:14 as the midnight express vanishes and the city fuses with the Broken Chapel.',
    accentHex: '#f43f5e',
    linkedLoreId: 'world_fracture_0214',
  },
  {
    id: 'tl_anchor',
    timestamp: 'DAY 03',
    eraLabel: 'CONTAINMENT',
    title: 'Sub-Level 6 Holds the Line',
    location: 'The Anchor · Basalt Vault',
    summary:
      'Twelve-meter volcanic basalt walls repel the Fracture. Subject Zero-4—the Veil-Walker—wakes half a beat out of linear time and stabilizes the Anchor Core.',
    accentHex: '#38e8f2',
    linkedLoreId: 'world_the_anchor',
  },
  {
    id: 'tl_descent',
    timestamp: 'PRESENT LOOP',
    eraLabel: 'OPERATION SHADOWSTEP',
    title: 'Breaching Toward Spire 404',
    location: 'Sector B2 → Spire 404 Summit',
    summary:
      'Armed with seven forged Resonance Weapons, the Veil-Walker steps through the Departure Rift Gate again and again to harvest Residue and shatter the Fractured Sovereign.',
    accentHex: '#34d399',
    linkedLoreId: 'log_final_bell',
  },
]);

export interface SectorLoreDispatch {
  readonly loreId: string;
  readonly title: string;
  readonly text: string;
}

const SECTOR_LORE_DISPATCHES: Readonly<Record<UrbanSceneId, SectorLoreDispatch>> = Object.freeze({
  urban_garage: {
    loreId: 'sector_urban_garage',
    title: 'SECTOR B2 · ENTRY DISPATCH',
    text: 'Sub-level concrete holds steady for now. Headlights still idle beside the cyan rift—clear the breach and push deeper.',
  },
  urban_subway: {
    loreId: 'sector_urban_subway',
    title: 'LINE 04 · TRANSIT ECHO',
    text: 'The departure board reads 02:14 forever. Lockdown strobes mark where the midnight express slipped between worlds.',
  },
  urban_rooftop: {
    loreId: 'sector_urban_rooftop',
    title: 'SPIRE 404 · SKY RIFT SUMMIT',
    text: 'Rain hangs motionless beneath the torn sky. The Fractured Sovereign awaits at the center of the helipad.',
  },
  service_tunnel: {
    loreId: 'sector_subcity_grid',
    title: 'SERVICE TUNNEL · FLOODED RING',
    text: 'Black water reflects vaulted stone arches that never existed on municipal blueprints.',
  },
  shopping_concourse: {
    loreId: 'sector_subcity_grid',
    title: 'NORTH CONCOURSE · DEAD ATRIUM',
    text: 'Escalators still turn in the dark while static whispers circle the upper mezzanine.',
  },
  loading_dock: {
    loreId: 'sector_subcity_grid',
    title: 'PORT SPUR · BAY 7',
    text: 'Frost clings to the obsidian freight containers. Something heavy moved through here after lockdown.',
  },
  office_floor: {
    loreId: 'sector_subcity_grid',
    title: 'TOWER C · FLOOR 19',
    text: 'Do not trust the stairwell glass—reflections here move half a beat before you do.',
  },
  electrical_substation: {
    loreId: 'sector_subcity_grid',
    title: 'GRID 09 · SUBSTATION',
    text: 'Dead turbines still hum with forty megawatts pulled downward into the fracture core.',
  },
  railway_platform: {
    loreId: 'sector_subcity_grid',
    title: 'COLLAPSED RAILWAY · DEEP SPUR',
    text: 'Steel rails terminate directly into ancient limestone pillars from the Broken Chapel.',
  },
});

export function getSectorLoreDispatch(sceneId: UrbanSceneId): SectorLoreDispatch {
  return SECTOR_LORE_DISPATCHES[sceneId];
}

export function getWeaponLoreEntry(weaponId: WeaponId): LoreEntry | null {
  return LORE_CATALOG.find((e) => e.relatedWeaponId === weaponId) ?? null;
}

export function getWeaponLoreExcerpt(weaponId: WeaponId): string {
  const entry = getWeaponLoreEntry(weaponId);
  if (!entry) return '';
  return entry.epigraph;
}

export function isLoreEntryUnlocked(entry: LoreEntry, profile: PlayerProfile): boolean {
  const discoveredIds = profile.discoveredLoreIds ?? [];
  if (discoveredIds.includes(entry.id)) {
    return true;
  }

  const rule = entry.unlockRule;
  switch (rule.kind) {
    case 'starter':
      return true;
    case 'weapon_unlocked':
      return profile.unlockedWeapons.includes(rule.weaponId);
    case 'enemy_seen':
      return rule.variants.some((v) => profile.discoveredEnemyTypes.includes(v));
    case 'runs_started':
      return profile.runsStarted >= rule.minRuns;
    case 'runs_completed':
      return profile.runsCompleted >= rule.minCompletions;
    case 'bosses_defeated':
      return profile.totalBossesDefeated >= rule.minBosses;
    case 'chamber_reached':
      return profile.highestChamberReached >= rule.minChamber;
    case 'discovered_id':
      return false;
  }
}

export interface LoreEntryView {
  readonly entry: LoreEntry;
  readonly unlocked: boolean;
  readonly unread: boolean;
  readonly lockHint: string | null;
}

export interface LoreArchiveViewModel {
  readonly entries: readonly LoreEntryView[];
  readonly totalCount: number;
  readonly unlockedCount: number;
  readonly unreadCount: number;
  readonly categoryCounts: Readonly<
    Record<LoreCategory, { unlocked: number; total: number; unread: number }>
  >;
}

export function buildLoreArchiveViewModel(profile: PlayerProfile): LoreArchiveViewModel {
  const readSet = new Set(profile.readLoreIds ?? []);
  const categoryCounts: Record<LoreCategory, { unlocked: number; total: number; unread: number }> = {
    world: { unlocked: 0, total: 0, unread: 0 },
    weapons: { unlocked: 0, total: 0, unread: 0 },
    entities: { unlocked: 0, total: 0, unread: 0 },
    sectors: { unlocked: 0, total: 0, unread: 0 },
    logs: { unlocked: 0, total: 0, unread: 0 },
  };

  let unlockedCount = 0;
  let unreadCount = 0;

  const entries: LoreEntryView[] = LORE_CATALOG.map((entry) => {
    const unlocked = isLoreEntryUnlocked(entry, profile);
    const unread = unlocked && !readSet.has(entry.id);
    const cat = categoryCounts[entry.category];
    cat.total += 1;
    if (unlocked) {
      unlockedCount += 1;
      cat.unlocked += 1;
    }
    if (unread) {
      unreadCount += 1;
      cat.unread += 1;
    }
    const lockHint =
      unlocked || entry.unlockRule.kind === 'starter' ? null : entry.unlockRule.hint;
    return { entry, unlocked, unread, lockHint };
  });

  return {
    entries,
    totalCount: LORE_CATALOG.length,
    unlockedCount,
    unreadCount,
    categoryCounts,
  };
}
