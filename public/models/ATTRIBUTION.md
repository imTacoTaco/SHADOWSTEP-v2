# 3D Character & Weapon Asset Attribution

All external 3D character and weapon assets used in **SHADOWSTEP** are locally hosted under `/public/models/` and verified under **CC0 1.0 Universal (Public Domain)** licensing.

## 1. Base Humanoid Rig & Skeletal Animation Library
- **Local File**: `public/models/ual_humanoid.glb`
- **Original Pack**: Quaternius — *Universal Animation Library (Standard)*
- **Author**: Quaternius (https://quaternius.com)
- **Source Repository**: `https://github.com/J-Ponzo/gltf-universal-animation-library` (`glTF/AnimationLibrary_Godot_Standard.gltf` + `.bin`, repacked into a single self-contained `.glb` container)
- **License**: **CC0 1.0 Universal (Public Domain)**
- **Technical Specs**: 8,547 vertices, 13,743 triangles, 53-bone Rigify humanoid skeleton (`DEF-hips` through full finger joints), 46 motion-crafted skeletal animation clips (`Sword_Idle`, `Walk_Loop`, `Walk_Formal_Loop`, `Sprint_Loop`, `Jog_Fwd_Loop`, `Jump_Start`, `Jump_Loop`, `Roll`, `Sword_Attack`, `Punch_Jab`, `Punch_Cross`, `Spell_Simple_Idle_Loop`, `Spell_Simple_Shoot`, `Spell_Simple_Enter`, `Hit_Chest`, `Death01`, etc.).

## 2. Assassin Spectral Daggers Base Mesh
- **Local File**: `public/models/quaternius_dagger.glb`
- **Original Pack**: Quaternius — *Medieval Weapons Pack* (`Dagger_2.glb`)
- **Author**: Quaternius (https://quaternius.com)
- **Source Repository**: `https://github.com/trebeljahr/quaternius-showcase` (`public/glb/medieval_weapons_pack/Dagger_2.glb`)
- **License**: **CC0 1.0 Universal (Public Domain)**
- **Technical Specs**: 1,252 vertices, 736 triangles, 5 material slots remapped to dark forged graphite steel, wrapped dark leather, and spectral cyan emissive fuller/edge highlights.

## 3. Custom Dark-Fantasy Character Layers & PBR Surface Textures
- **Skinned Garments & Armor**: Custom vertex-weighted `THREE.SkinnedMesh` garments (Assassin asymmetric cowl-scarf and split swallowtail coattails; Battlemage layered gothic shoulder mantle, high arcane collar, and full-length pleated armored battle-coat) bound directly to the UAL 53-bone skeleton, plus bone-fitted sculpted dark-fantasy hoods, masks, pauldrons, vambraces, belts, scabbards, and arcane focus wrist-rings.
- **PBR Surface Textures**: Locally generated seamless dark-fantasy PBR albedo textures (`assassin_graphite_armor`, `dark_weathered_leather`, `battlemage_runic_cloth`) paired with runtime Sobel-derived tangent-space normal maps and calibrated roughness/metalness contrast.
