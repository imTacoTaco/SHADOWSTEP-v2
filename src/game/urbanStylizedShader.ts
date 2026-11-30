import * as THREE from 'three';
import { URBAN_GARAGE_BOUNDS, URBAN_GARAGE_LANDMARKS } from './urbanGaragePhysics';

/**
 * Cohesive Stylized Urban Supernatural Action color & lighting specification (M7.5C).
 * Inspired by Zenless Zone Zero's graphic contrast:
 * - Deep charcoal & cool navy-slate shadows
 * - Clean cool off-white fluorescent pools & highlights
 * - Industrial amber-yellow environmental markings
 * - Restrained crimson emergency accents
 * - Spectral cyan supernatural anomaly illumination
 */
export const URBAN_RENDER_PALETTE = {
  backgroundHex: 0x070a11,
  fogHex: 0x0b101a,
  fogDensity: 0.0205,
  exposure: 1.16,
  envIntensity: 0.26,
  keyLightHex: 0xd8ecff,
  keyLightIntensity: 0.72,
  hemiSkyHex: 0x354863,
  hemiGroundHex: 0x090d15,
  hemiIntensity: 0.36,
  rimLightHex: 0xb2d4f0,
  rimLightIntensity: 0.48,
  shadowTintRgb: [0.05, 0.075, 0.135] as readonly [number, number, number],
  fluorescentPoolRgb: [0.90, 0.96, 1.0] as readonly [number, number, number],
  emergencyRedRgb: [0.96, 0.14, 0.24] as readonly [number, number, number],
  riftCyanRgb: [0.20, 0.90, 0.98] as readonly [number, number, number],
} as const;

export interface UrbanFixturePoolSpec {
  x: number;
  z: number;
  intensity: number;
  radius: number;
}

/**
 * Exact ceiling fluorescent pool positions aligned 1:1 with the existing garage fixtures.
 * Evaluated analytically inside the stylized fragment shader so 8 overhead fixtures cast
 * crisp pools of cool-white light & dark bay contrast with ZERO extra dynamic PointLights.
 */
export const URBAN_FLUORESCENT_POOLS: readonly UrbanFixturePoolSpec[] = [
  { x: -4.4, z: 11.2, intensity: 0.94, radius: 6.4 },
  { x: 4.4, z: 11.2, intensity: 0.94, radius: 6.4 },
  { x: -4.4, z: 4.7, intensity: 1.18, radius: 6.6 },
  { x: 4.4, z: 4.7, intensity: 1.08, radius: 6.5 },
  { x: -4.4, z: -3.7, intensity: 1.12, radius: 6.5 },
  { x: 4.4, z: -3.7, intensity: 1.05, radius: 6.4 },
  { x: -4.4, z: -11.6, intensity: 0.84, radius: 6.1 },
  { x: 4.4, z: -11.6, intensity: 0.56, radius: 5.6 },
];

export interface UrbanStylizedMaterialOptions {
  /** Blend factor [0..1] for controlled graphic cel light-shadow step */
  celBlend: number;
  /** Subtle grazing edge highlight strength [0..0.5] (never heavy outlines) */
  rimStrength: number;
  /** RGB edge highlight tint in linear-friendly [0..1] */
  rimColor: readonly [number, number, number];
  /** Specular graphic crispness boost [0..0.6] */
  specularBoost?: number;
  /** Enable analytic fluorescent light pools, crimson emergency wash, and cyan rift spill */
  enableLightPools?: boolean;
  /** Enable lightweight world-space floor/wall/ceiling corner AO approximation */
  enableArchAO?: boolean;
  /** Strength multiplier for light pools on this surface (defaults to 1.0) */
  poolReceive?: number;
  /** Enable subtle single-pass graphic color grading curve */
  enableColorGrade?: boolean;
  /** Optional shared uniform for animated rift pulse [0.75..1.15] */
  riftPulseUniform?: { value: number };
}

/**
 * Builds the GLSL analytic light-pool + architectural AO snippet evaluated in world space.
 * Pure string helper so it can be unit-tested cleanly without a WebGL context.
 */
export function buildUrbanPoolAndAoGlsl(
  enableLightPools: boolean,
  enableArchAO: boolean,
  poolReceive: number
): string {
  const ceilingY = URBAN_GARAGE_BOUNDS.ceilingY.toFixed(2);
  const minX = URBAN_GARAGE_BOUNDS.minX.toFixed(2);
  const maxX = URBAN_GARAGE_BOUNDS.maxX.toFixed(2);
  const minZ = URBAN_GARAGE_BOUNDS.minZ.toFixed(2);
  const maxZ = URBAN_GARAGE_BOUNDS.maxZ.toFixed(2);
  const riftX = URBAN_GARAGE_LANDMARKS.riftPos.x.toFixed(2);
  const riftZ = URBAN_GARAGE_LANDMARKS.riftPos.z.toFixed(2);

  const poolLines = URBAN_FLUORESCENT_POOLS.map((p) => {
    const invR2 = (1 / (p.radius * p.radius)).toFixed(5);
    return `
      {
        vec3 toL = vec3(${p.x.toFixed(2)}, ${(URBAN_GARAGE_BOUNDS.ceilingY - 0.5).toFixed(2)}, ${p.z.toFixed(2)}) - vUrbanWorldPos;
        float horiz2 = toL.x * toL.x + toL.z * toL.z;
        float radial = clamp(1.0 - horiz2 * ${invR2}, 0.0, 1.0);
        float poolCone = radial * radial * (3.0 - 2.0 * radial);
        float ndl = max(dot(uWorldN, normalize(toL)), 0.0);
        float downMask = smoothstep(0.08, 0.70, toL.y / max(length(toL), 0.1));
        poolAccum += ${p.intensity.toFixed(3)} * poolCone * (0.20 + 0.80 * ndl) * downMask;
      }`;
  }).join('\n');

  const poolsBlock = enableLightPools
    ? `
      float poolAccum = 0.0;
      ${poolLines}
      // Crisp graphic pool contrast: distinct bright pools under fixtures vs deep cool-slate bays
      float poolSculpt = smoothstep(0.14, 0.88, poolAccum) * 0.88 + poolAccum * 0.22;
      vec3 fluorColor = vec3(0.88, 0.95, 1.0) * poolSculpt * ${poolReceive.toFixed(3)};

      // Subtle shadow-bay contrast carving outside the fluorescent pools
      float bayShade = mix(0.68, 1.08, smoothstep(0.05, 0.72, poolAccum));
      reflectedLight.directDiffuse *= bayShade;

      // Restrained crimson emergency accents (east emergency zone & upper-mid crimson reflection)
      vec3 toRedA = vec3(11.0, 3.1, -6.0) - vUrbanWorldPos;
      float redDistA = length(toRedA);
      float redAttA = clamp(1.0 - redDistA / 15.2, 0.0, 1.0);
      float redNdlA = 0.35 + 0.65 * max(dot(uWorldN, normalize(toRedA)), 0.0);

      vec3 toRedB = vec3(-11.4, 3.2, -9.8) - vUrbanWorldPos;
      float redDistB = length(toRedB);
      float redAttB = clamp(1.0 - redDistB / 11.5, 0.0, 1.0);
      float redNdlB = 0.35 + 0.65 * max(dot(uWorldN, normalize(toRedB)), 0.0);

      vec3 redWash = vec3(0.96, 0.11, 0.22) * (redAttA * redAttA * redNdlA * 0.56 + redAttB * redAttB * redNdlB * 0.24) * ${poolReceive.toFixed(3)};

      // Spectral cyan supernatural rift spill focused around B2 Rift Fracture
      vec3 toRift = vec3(${riftX}, 1.9, ${riftZ}) - vUrbanWorldPos;
      float riftDist = length(toRift);
      float riftAtt = clamp(1.0 - riftDist / 14.5, 0.0, 1.0);
      float riftNdl = 0.38 + 0.62 * max(dot(uWorldN, normalize(toRift)), 0.0);
      vec3 cyanWash = vec3(0.16, 0.88, 0.98) * (riftAtt * riftAtt * riftNdl * 0.86 * uUrbanRiftPulse) * ${poolReceive.toFixed(3)};

      reflectedLight.directDiffuse += diffuseColor.rgb * (fluorColor + redWash + cyanWash) * 0.58;
      // Crisp grazing specular sheen on damp concrete tracks & metallic surfaces inside light pools
      float viewUpSpec = pow(saturate(dot(normalize(uWorldN + vec3(0.0, 0.72, 0.0)), normalize(cameraPosition - vUrbanWorldPos))), 12.0);
      float glossFactor = clamp(1.0 - roughnessFactor, 0.0, 1.0);
      reflectedLight.directSpecular += (fluorColor * 0.11 + cyanWash * 0.12 + redWash * 0.09) * glossFactor * (0.35 + 0.65 * viewUpSpec);
    `
    : '';

  const aoBlock = enableArchAO
    ? `
      // Lightweight architectural ambient occlusion (wall-floor crevice, ceiling soffit, perimeter corners)
      float verticalFace = 1.0 - abs(uWorldN.y);
      float floorCreviceAO = mix(1.0, smoothstep(0.0, 0.68, vUrbanWorldPos.y), verticalFace * 0.52);
      float ceilCreviceAO = mix(1.0, smoothstep(0.0, 0.88, ${ceilingY} - vUrbanWorldPos.y), verticalFace * 0.46);

      float floorFace = smoothstep(0.65, 0.98, uWorldN.y);
      float edgeDistX = min(abs(vUrbanWorldPos.x - (${minX})), abs((${maxX}) - vUrbanWorldPos.x));
      float edgeDistZ = min(abs(vUrbanWorldPos.z - (${minZ})), abs((${maxZ}) - vUrbanWorldPos.z));
      float wallJunctionAO = mix(1.0, smoothstep(0.0, 2.2, min(edgeDistX, edgeDistZ)), floorFace * 0.54);

      // Subtle ceiling darkening away from fluorescent tubes
      float ceilFace = smoothstep(0.65, 0.98, -uWorldN.y);
      float ceilShadowAO = mix(1.0, 0.62, ceilFace);

      float archAO = floorCreviceAO * ceilCreviceAO * wallJunctionAO * ceilShadowAO;
      reflectedLight.indirectDiffuse *= archAO;
      reflectedLight.directDiffuse *= mix(1.0, archAO, 0.42);
    `
    : '';

  return `${poolsBlock}\n${aoBlock}`;
}

/**
 * Pure single-pass graphic color grading GLSL chunk injected after ACES Filmic tonemapping.
 * Establishes deep cool-slate shadows, crisp off-white highlights, and clean graphic separation
 * without global oversaturation or expensive multi-pass post-processing.
 */
export const URBAN_COLOR_GRADE_GLSL = `
  {
    vec3 gCol = gl_FragColor.rgb;
    float gLuma = dot(gCol, vec3(0.2126, 0.7152, 0.0722));

    // Gentle graphic S-curve for cleaner light-to-shadow punch (preserves readable darks)
    vec3 sCurve = gCol * gCol * (3.0 - 2.0 * gCol);
    gCol = mix(gCol, sCurve, 0.16);

    // Cohesive split-tone palette lock: cool deep charcoal-slate shadows + clean crisp highlights
    float shadowMask = pow(clamp(1.0 - gLuma * 1.48, 0.0, 1.0), 1.75);
    float highlightMask = smoothstep(0.54, 0.95, gLuma);
    gCol = mix(gCol, gCol * vec3(0.82, 0.91, 1.14) + vec3(0.007, 0.012, 0.025), shadowMask * 0.48);
    gCol += vec3(0.014, 0.016, 0.020) * highlightMask;

    // Subtle selective chroma polish (keeps industrial yellow, crimson & spectral cyan crisp without neon blowout)
    float chroma = max(max(gCol.r, gCol.g), gCol.b) - min(min(gCol.r, gCol.g), gCol.b);
    vec3 lumaVec = vec3(dot(gCol, vec3(0.2126, 0.7152, 0.0722)));
    gCol = mix(lumaVec, gCol, 1.0 + smoothstep(0.06, 0.35, chroma) * 0.12);

    gl_FragColor.rgb = max(gCol, vec3(0.0));
  }
`;

/**
 * Applies the M7.5C stylized Urban Supernatural Action surface response onto a
 * MeshStandardMaterial or MeshPhysicalMaterial via onBeforeCompile.
 * Zero extra render passes, zero per-frame allocations, deterministic shader cache keys.
 */
export function applyUrbanStylizedShader(
  mat: THREE.MeshStandardMaterial,
  opts: UrbanStylizedMaterialOptions,
  cacheTag: string
): void {
  const enableLightPools = opts.enableLightPools ?? false;
  const enableArchAO = opts.enableArchAO ?? false;
  const enableColorGrade = opts.enableColorGrade ?? true;
  const poolReceive = opts.poolReceive ?? 1.0;
  const specularBoost = opts.specularBoost ?? 0.18;

  mat.customProgramCacheKey = () =>
    `shadowstep_m75c_urban_${cacheTag}_${enableLightPools ? 1 : 0}_${enableArchAO ? 1 : 0}_${enableColorGrade ? 1 : 0}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uUrbanCelBlend = { value: opts.celBlend };
    shader.uniforms.uUrbanRimStrength = { value: opts.rimStrength };
    shader.uniforms.uUrbanRimColor = { value: new THREE.Vector3(...opts.rimColor) };
    shader.uniforms.uUrbanSpecBoost = { value: specularBoost };
    shader.uniforms.uUrbanRiftPulse = opts.riftPulseUniform ?? { value: 1.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vUrbanWorldPos;
        varying vec3 vUrbanWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 uWp = modelMatrix * vec4(transformed, 1.0);
        vUrbanWorldPos = uWp.xyz;
        vUrbanWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    const poolAndAoGlsl = buildUrbanPoolAndAoGlsl(enableLightPools, enableArchAO, poolReceive);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uUrbanCelBlend;
        uniform float uUrbanRimStrength;
        uniform vec3 uUrbanRimColor;
        uniform float uUrbanSpecBoost;
        uniform float uUrbanRiftPulse;
        varying vec3 vUrbanWorldPos;
        varying vec3 vUrbanWorldNormal;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 uWorldN = normalize(vUrbanWorldNormal);
          ${poolAndAoGlsl}

          // Controlled stylized cel light-shadow ramp (crisp graphic terminator, rich cool-slate shadows)
          float directLuma = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
          float celStep = mix(0.20, 1.14, smoothstep(0.03, 0.34, directLuma));
          float celScale = directLuma > 0.0005 ? clamp(celStep / max(directLuma, 0.055), 0.62, 1.34) : 1.0;
          reflectedLight.directDiffuse = mix(
            reflectedLight.directDiffuse,
            reflectedLight.directDiffuse * celScale,
            uUrbanCelBlend
          );

          // Shift deep indirect shadows slightly toward cool slate rather than flat gray
          float shadowDepth = 1.0 - smoothstep(0.02, 0.28, directLuma);
          reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.82, 0.90, 1.08), shadowDepth * uUrbanCelBlend * 0.58);

          // Crisp stylized specular shaping (clean graphic highlight without wet plastic sheen)
          float specLuma = dot(reflectedLight.directSpecular, vec3(0.299, 0.587, 0.114));
          float specPunch = smoothstep(0.02, 0.22, specLuma);
          reflectedLight.directSpecular *= (1.0 + specPunch * uUrbanSpecBoost);

          // Selective grazing edge highlight for crisp silhouette separation
          float ndotv = saturate(dot(normalize(geometryNormal), normalize(geometryViewDir)));
          float upWeight = smoothstep(-0.25, 0.65, uWorldN.y);
          float rim = pow(1.0 - ndotv, 2.85) * uUrbanRimStrength * (0.45 + 0.55 * upWeight);
          reflectedLight.indirectDiffuse += uUrbanRimColor * rim;
        }`
      );

    if (enableColorGrade) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `#include <tonemapping_fragment>
        ${URBAN_COLOR_GRADE_GLSL}`
      );
    }
  };
}

/**
 * Enhances the damp/wet parking garage puddles with real camera-reactive analytic reflections
 * of the overhead cool-white fluorescent tubes, restrained crimson emergency glow, and glowing
 * spectral cyan rift — zero extra render passes and works identically on GPU & software WebGL.
 */
export function applyWetFloorReflectionShader(
  mat: THREE.MeshPhysicalMaterial,
  riftPulseUniform: { value: number }
): void {
  const ceilY = (URBAN_GARAGE_BOUNDS.ceilingY - 0.46).toFixed(2);
  const riftX = URBAN_GARAGE_LANDMARKS.riftPos.x.toFixed(2);
  const riftZ = URBAN_GARAGE_LANDMARKS.riftPos.z.toFixed(2);

  const tubeReflChecks = URBAN_FLUORESCENT_POOLS.map((p) => {
    return `
      {
        vec2 d = hitCeil.xz - vec2(${p.x.toFixed(2)}, ${p.z.toFixed(2)});
        // Crisp elongated fluorescent tube reflection ribbon (narrow X, long Z)
        float distTube = length(vec2(d.x * 0.92, max(abs(d.y) - 1.55, 0.0) * 0.42));
        float streak = exp(-distTube * distTube * 0.34) * ${p.intensity.toFixed(2)};
        tubeRefl += streak;
      }`;
  }).join('\n');

  mat.customProgramCacheKey = () => 'shadowstep_m75c_wet_floor_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRiftPulse = riftPulseUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWetWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRiftPulse;
        varying vec3 vWetWorldPos;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          // Subtle concrete micro-ripple normal perturbation so wet reflections shimmer organically
          float rippleA = sin(vWetWorldPos.x * 5.2 + vWetWorldPos.z * 2.4) * 0.022;
          float rippleB = cos(vWetWorldPos.z * 5.8 - vWetWorldPos.x * 2.9) * 0.022;
          vec3 wetN = normalize(vec3(rippleA, 1.0, rippleB));
          vec3 viewDirW = normalize(cameraPosition - vWetWorldPos);
          vec3 reflDir = reflect(-viewDirW, wetN);
          float fresnel = mix(0.38, 0.98, pow(1.0 - saturate(dot(wetN, viewDirW)), 2.5));

          // Intersect reflected ray with ceiling fixture plane
          float tCeil = (${ceilY} - vWetWorldPos.y) / max(reflDir.y, 0.08);
          vec3 hitCeil = vWetWorldPos + reflDir * clamp(tCeil, 0.0, 44.0);

          float tubeRefl = 0.0;
          ${tubeReflChecks}
          // Cool watery garage ceiling reflection base + bright fluorescent tube ribbons
          vec3 coolCeilingRefl = vec3(0.24, 0.34, 0.48) * 0.45 + vec3(0.86, 0.95, 1.0) * min(tubeRefl, 1.8) * 0.88;

          // Reflected spectral cyan B2 Rift column streak across damp concrete
          vec2 toRift2 = vec2(${riftX}, ${riftZ}) - vWetWorldPos.xz;
          float riftDist2 = length(toRift2);
          vec2 reflHoriz = normalize(reflDir.xz + vec2(0.0001));
          float riftAlign = pow(max(dot(reflHoriz, normalize(toRift2 + vec2(0.0001))), 0.0), 8.0);
          float riftProx = clamp(1.0 - riftDist2 / 19.5, 0.0, 1.0);
          vec3 cyanRefl = vec3(0.16, 0.90, 1.0) * (riftAlign * riftProx * 1.45 + riftProx * riftProx * 0.38) * uRiftPulse;

          // Crisp restrained crimson emergency streak on right/mid wet concrete (zero muddy brown!)
          vec2 toRed1 = vec2(10.8, -6.0) - vWetWorldPos.xz;
          float redAlign1 = pow(max(dot(reflHoriz, normalize(toRed1 + vec2(0.0001))), 0.0), 7.0);
          float redProx1 = clamp(1.0 - length(toRed1) / 18.0, 0.0, 1.0);
          vec3 crimsonRefl = vec3(1.0, 0.14, 0.28) * (redAlign1 * redProx1 * 1.25);

          // Cool wet concrete glaze + bright crisp specular reflections
          reflectedLight.directDiffuse *= 0.64;
          reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * 0.72 + vec3(0.05, 0.08, 0.13);
          reflectedLight.directSpecular += (coolCeilingRefl + cyanRefl + crimsonRefl) * fresnel;
        }`
      )
      .replace(
        '#include <tonemapping_fragment>',
        `#include <tonemapping_fragment>
        ${URBAN_COLOR_GRADE_GLSL}`
      );
  };
}
