# SHADOWSTEP — Audio Assets Attribution & Sound Design Notes

All external audio assets in `/public/audio/` are licensed under **CC0 1.0 Universal (Public Domain Dedication)** and hosted locally inside this repository.

## Sourced CC0-1.0 Audio Assets

### 1. Kenney — RPG Audio Pack (CC0-1.0)
- **Author**: Kenney (https://kenney.nl/assets/rpg-audio)
- **Mirror Source**: `Boyquotes/kenney-rpg-audio-for-godot` (CC0-1.0)
- **Files Used**:
  - `blade_slice_0.ogg` (`knife_slice.ogg`), `blade_slice_1.ogg` (`knife_slice_2.ogg`) — Assassin dagger swing whooshes
  - `blade_draw_0.ogg`..`blade_draw_2.ogg` (`draw_knife_1..3.ogg`) — Spectral blade unsheathe, dagger throw & metallic shimmer accents
  - `blade_chop.ogg` (`chop.ogg`) — Heavy dagger finisher & Warden cleave bite
  - `cloth_0.ogg`..`cloth_3.ogg` (`cloth_1..4.ogg`) — Dash/roll cloak rustle, jump/land cloth weight, Phase Veil & form-shift fabric layers
  - `footstep_grit_0.ogg`..`footstep_grit_2.ogg` (`footstep_0..2.ogg`) — Stone grit & gravel micro-texture layered beneath boots
  - `chapel_creak_0.ogg`, `chapel_creak_1.ogg` (`creak_1..2.ogg`) — Distant ancient chapel stone & timber resonance
  - `ui_click.ogg` (`metal_click.ogg`), `ui_confirm.ogg` (`metal_latch.ogg`) — Minimal dark-fantasy UI metallic clicks & confirmations

### 2. Kenney — Impact Sounds Pack (CC0-1.0)
- **Author**: Kenney (https://kenney.nl/assets/impact-sounds)
- **Mirror Source**: `Boyquotes/kenney-impact-sounds-for-godot` (CC0-1.0)
- **Files Used**:
  - `footstep_stone_0.ogg`..`footstep_stone_4.ogg` (`footstep_concrete_000..004.ogg`) — Primary weathered-limestone footstep impacts synchronized to animated foot-contact frames
  - `impact_metal_light_0.ogg`..`impact_metal_light_2.ogg` (`impact_metal_light_000..002.ogg`) — Light Assassin dagger hit steel transient
  - `impact_metal_heavy_0.ogg`, `impact_metal_heavy_1.ogg` (`impact_metal_heavy_000..001.ogg`) — Heavy combo finisher & Lancer steel thrust impact
  - `impact_plate_med_0.ogg`, `impact_plate_med_1.ogg` (`impact_plate_medium_000..001.ogg`) — Armored Sentinel strike resonance
  - `impact_plate_heavy_0.ogg`, `impact_plate_heavy_1.ogg` (`impact_plate_heavy_000..001.ogg`) — Heavy finisher / Warden slam armor weight
  - `impact_punch_heavy_0.ogg`, `impact_punch_heavy_1.ogg` (`impact_punch_heavy_000..001.ogg`) — Sub-percussive melee thud & player damage impact body
  - `impact_crystal_light_0.ogg`, `impact_crystal_light_1.ogg`, `impact_crystal_med_0.ogg` (`impact_glass_light/medium`) — Spectral Mark lock chime & Arcane Bolt crystalline transient
  - `impact_crystal_heavy_0.ogg`, `impact_crystal_heavy_1.ogg` (`impact_glass_heavy_000..001.ogg`) — Void Nova detonation & Shadow Blink arrival shatter
  - `stone_shatter_0.ogg`, `stone_shatter_1.ogg` (`impact_mining_000..001.ogg`) — Sentinel stone collapse & heavy ground impact
  - `chapel_bell_0.ogg`..`chapel_bell_2.ogg` (`impact_bell_heavy_000..002.ogg`) — Distant abyssal chapel bell toll ambience & encounter/victory resonance

## Procedural Web Audio Synthesis Layers (Clearly Labeled)

To complement the CC0 foley and impact recordings without synthetic harshness, the following continuous atmospheric and supernatural sweetening layers are generated in real time via Web Audio API in `src/game/audio.ts`:

1. **Continuous Chapel Wind & Abyssal Sub-Drone** — Low-passed dual-harmonic F#1/C#2 cathedral drone plus gently modulated band-passed hollow wind rushing through the broken arches (routed to the independent **Ambience** bus).
2. **Supernatural Spectral & Arcane Sweetening** — Subtle pitch-swept sine/triangle sub-thumps and crystalline harmonic overtones layered underneath the CC0 `.ogg` samples for Shadow Blink departure/arrival vacuum snaps, Spectral Mark resonance, Arcane Bolt/Void Nova/Phase Veil energy, Enemy Telegraph warning rises, and Form Shift transitions (routed to the independent **SFX** bus).
3. **Graceful Decode Fallback** — If an `.ogg` sample has not finished decoding yet on first frame, filtered transient fallbacks ensure zero silence or runtime exceptions.
