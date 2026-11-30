/**
 * Canonical DARK MYTHIC Art Direction Design Tokens for SHADOWSTEP.
 * Shared across 3D PBR materials, atmospheric lighting, combat VFX, enemy telegraphs, and HUD overlays.
 */

export const DARK_MYTHIC_HEX = {
  // Core dark neutral foundation
  obsidian: '#14151D',
  obsidianDeep: '#0D0E14',
  ironSlate: '#383D4C',
  ironSlateLight: '#52586B',
  ancientBone: '#A8A39A',
  ancientBoneBright: '#D8D3C8',

  // Restrained mythic magic & combat accents
  spectralCyan: '#52D9E2',
  spectralCyanBright: '#9AF0F5',
  voidViolet: '#A06AE0',
  voidVioletBright: '#C9A7F2',
  emberGold: '#D39A56',
  emberGoldBright: '#ECC38A',
  dangerCoral: '#E66D62',
  dangerCoralBright: '#F59F97',

  // Future form muted identities
  rangerSage: '#6DA689',
  wardenBronze: '#C59A5B',
} as const;

export const DARK_MYTHIC_INT = {
  // Core dark neutrals
  obsidian: 0x14151d,
  obsidianDeep: 0x0d0e14,
  obsidianFog: 0x12141e,
  ironSlate: 0x383d4c,
  ironSlateMid: 0x4b5163,
  ironSlateLight: 0x62697d,
  ancientBone: 0xa8a39a,
  ancientBoneWarm: 0xc2bcb0,

  // Restrained mythic accents
  spectralCyan: 0x52d9e2,
  spectralCyanDeep: 0x269ea8,
  spectralCyanBright: 0x9ef0f5,

  voidViolet: 0xa06ae0,
  voidVioletDeep: 0x63389e,
  voidVioletBright: 0xcab0f0,

  emberGold: 0xd39a56,
  emberGoldDeep: 0x96642b,
  emberGoldBright: 0xedc68e,

  dangerCoral: 0xe66d62,
  dangerCoralDeep: 0xa33f36,
  dangerCoralBright: 0xf5a39b,

  // Future forms
  rangerSage: 0x6da689,
  wardenBronze: 0xc59a5b,
} as const;
