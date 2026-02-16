import * as THREE from 'three';
import { evaluateCPPN, paletteColor } from '../cppn/network.js';
import { buildCPPNInputs, polygonRadius, recursiveFold } from '../cppn/symmetry.js';
import { subdivideCylindricalMesh, computeVertexNormals } from './subdivision.js';

// ─── PROFILE CURVES ──────────────────────────────────────────────────────────
// Each returns a radius multiplier at normalized height t [0=bottom, 1=top]

const profileCurves = {
  bell: (t) => 0.55 + Math.pow(t, 0.55) * 0.85,
  cushion: (t) => 0.6 + Math.sin(t * Math.PI) * 0.55,
  flare: (t) => 0.45 + Math.pow(t, 0.35) * 1.0,
  invertedBell: (t) => 1.0 - Math.sin(t * Math.PI * 0.7) * 0.35 + t * 0.35,
  gothic: (t) => {
    if (t < 0.3) return 0.55 + t * 0.25;
    const gt = (t - 0.3) / 0.7;
    return 0.625 + Math.pow(gt, 0.4) * 0.8;
  },
  moorish: (t) => {
    const bulge = Math.sin(t * Math.PI * 0.6 + 0.3);
    return 0.7 + bulge * 0.5 - t * 0.08;
  },
  perpendicular: (t) => {
    if (t < 0.55) return 0.55 + t * 0.12;
    const ft = (t - 0.55) / 0.45;
    return 0.616 + Math.pow(ft, 0.35) * 0.8;
  },
  artNouveau: (t) => {
    const s = Math.sin(t * Math.PI * 1.2) * 0.3;
    const rise = Math.pow(t, 0.7) * 0.5;
    return 0.55 + s + rise;
  },
  chalice: (t) => t < 0.4 ? 0.52 : 0.52 + Math.pow((t - 0.4) / 0.6, 0.6) * 0.75,
  cylinder: (t) => 0.85 + t * 0.18,
};

const blendProfiles = (capitalProfile) => {
  const profiles = Object.values(profileCurves);
  const n = profiles.length;
  const scaled = capitalProfile * (n - 1);
  const i1 = Math.floor(scaled);
  const i2 = Math.min(i1 + 1, n - 1);
  const blend = scaled - i1;
  return (t) => profiles[i1](t) * (1 - blend) + profiles[i2](t) * blend;
};

// ─── ARCHITECTURAL PRIORS ────────────────────────────────────────────────────

const acanthusLeaf = (theta, t, symmetryOrder, protrusionCount, sharpness) => {
  const sectorAngle = (Math.PI * 2) / symmetryOrder;
  const withinSector = (((theta % sectorAngle) + sectorAngle) % sectorAngle) / sectorAngle;
  let maxProtrusion = 0;
  for (let p = 0; p < protrusionCount; p++) {
    const center = (p + 0.5) / protrusionCount;
    const dist = Math.abs(withinSector - center);
    const halfWidth = 0.35 / protrusionCount;
    if (dist < halfWidth) {
      const normalized = 1 - dist / halfWidth;
      const widthFactor = 1 - t * 0.4;
      const shaped = Math.pow(normalized * widthFactor, sharpness);
      const growth = Math.pow(Math.sin(t * Math.PI * 0.85), 0.8);
      maxProtrusion = Math.max(maxProtrusion, shaped * growth);
    }
  }
  return maxProtrusion;
};

const voluteScroll = (theta, t, symmetryOrder) => {
  const sectorAngle = (Math.PI * 2) / symmetryOrder;
  const withinSector = (((theta % sectorAngle) + sectorAngle) % sectorAngle) / sectorAngle;
  const edgeDist = Math.min(withinSector, 1 - withinSector);
  const bulge = Math.exp(-edgeDist * edgeDist * 80);
  const rise = Math.pow(Math.max(0, t - 0.3) / 0.7, 0.6);
  const fade = Math.sqrt(Math.max(0, 1 - Math.max(0, t - 0.85) / 0.15));
  return bulge * rise * fade;
};

const dentilPattern = (theta, symmetryOrder, multiplier, dutyRatio = 0.45) => {
  const totalTeeth = symmetryOrder * multiplier;
  const period = (Math.PI * 2) / totalTeeth;
  const withinPeriod = (((theta % period) + period) % period) / period;
  const edge = 0.05;
  if (withinPeriod < dutyRatio - edge) return 1;
  if (withinPeriod < dutyRatio + edge) return 1 - (withinPeriod - (dutyRatio - edge)) / (2 * edge);
  return 0;
};

const flutingChannel = (theta, symmetryOrder) => {
  const fluteCount = Math.max(8, symmetryOrder * 2);
  const period = (Math.PI * 2) / fluteCount;
  const withinFlute = (((theta % period) + period) % period) / period;
  return (Math.cos(withinFlute * Math.PI * 2) * 0.5 + 0.5);
};

const eggAndDart = (theta, symmetryOrder) => {
  const freq = symmetryOrder * 2;
  const period = (Math.PI * 2) / freq;
  const within = (((theta % period) + period) % period) / period;
  if (within < 0.55) {
    const n = within / 0.55;
    return Math.sqrt(Math.max(0, 1 - Math.pow(n * 2 - 1, 2)));
  }
  const n = (within - 0.55) / 0.45;
  return Math.max(0, 1 - Math.abs(n * 2 - 1) * 2.5) * 0.6;
};

const rosetteMedallion = (theta, bellT, symmetryOrder, centerHeight = 0.5) => {
  const sectorAngle = (Math.PI * 2) / symmetryOrder;
  const withinSector = (((theta % sectorAngle) + sectorAngle) % sectorAngle) / sectorAngle;
  const angDist = Math.abs(withinSector - 0.5) * 2;
  const hDist = Math.abs(bellT - centerHeight) / 0.25;
  const dist = Math.sqrt(angDist * angDist + hDist * hDist);
  if (dist > 1) return 0;
  const petalAngle = Math.atan2(bellT - centerHeight, (withinSector - 0.5) * 2);
  const petals = Math.cos(petalAngle * 5) * 0.3 + 0.7;
  return Math.max(0, (1 - dist * dist) * petals);
};

const reeding = (theta, symmetryOrder) => {
  const reedCount = symmetryOrder * 3;
  const period = (Math.PI * 2) / reedCount;
  const within = (((theta % period) + period) % period) / period;
  return Math.pow(Math.cos((within - 0.5) * Math.PI), 2);
};

const scrollBracket = (theta, t, symmetryOrder) => {
  const sectorAngle = (Math.PI * 2) / symmetryOrder;
  const withinSector = (((theta % sectorAngle) + sectorAngle) % sectorAngle) / sectorAngle;
  const edgeDist = Math.min(withinSector, 1 - withinSector);
  const angularEnv = Math.exp(-edgeDist * edgeDist * 120);
  const sCurve = Math.sin(t * Math.PI * 2) * 0.5 + 0.5;
  return angularEnv * sCurve;
};

// ─── ZONE BLEND FUNCTIONS ────────────────────────────────────────────────────

const neckingWeight = (t) => {
  if (t < 0.12) return 1;
  if (t < 0.22) return 1 - (t - 0.12) / 0.10;
  return 0;
};

const bellWeight = (t) => {
  if (t < 0.10) return 0;
  if (t < 0.22) return (t - 0.10) / 0.12;
  if (t < 0.72) return 1;
  if (t < 0.82) return 1 - (t - 0.72) / 0.10;
  return 0;
};

const corniceWeight = (t) => {
  if (t < 0.72) return 0;
  if (t < 0.82) return (t - 0.72) / 0.10;
  return 1;
};

// ─── CPPN QUERY (used for abacus and secondary detail) ──────────────────────

const queryCapitalCPPN = (cppn, theta, heightNorm, symmetryMult = 1, radialNorm = null, hueTint = 0, satBoost = 0) => {
  const baseSymmetry = cppn.symmetryOrder;
  const fluidity = cppn.fluidity || 0.5;
  const tierSymmetry = Math.round(baseSymmetry * symmetryMult);

  const inputs1 = buildCPPNInputs(theta, heightNorm, tierSymmetry, fluidity, 1, radialNorm);
  const output1 = evaluateCPPN(cppn, inputs1);
  const inputs2 = buildCPPNInputs(theta, heightNorm, tierSymmetry, fluidity, 2, radialNorm);
  const output2 = evaluateCPPN(cppn, inputs2);
  const inputs3 = buildCPPNInputs(theta, heightNorm, tierSymmetry, fluidity, 4, radialNorm);
  const output3 = evaluateCPPN(cppn, inputs3);
  const inputs4 = buildCPPNInputs(theta, heightNorm, tierSymmetry, fluidity, 8, radialNorm);
  const output4 = evaluateCPPN(cppn, inputs4);

  const persistence = 0.6;
  const p2 = persistence * persistence;
  const p3 = p2 * persistence;
  const displacement = (output1[0] || 0) + (output2[0] || 0) * persistence + (output3[0] || 0) * p2 + (output4[0] || 0) * p3;
  const protrusion = (output1[4] || 0) + (output2[4] || 0) * persistence + (output3[4] || 0) * p2 + (output4[4] || 0) * p3;
  const ornament = (output1[5] || 0) + (output2[5] || 0) * persistence + (output3[5] || 0) * p2 + (output4[5] || 0) * p3;

  const palette = cppn.colorPalette || 0;
  const color = paletteColor(palette, output1[1] || 0, output1[2] || 0, output1[3] || 0, cppn.hueOffset || 0, hueTint, satBoost);

  return {
    displacement: isFinite(displacement) ? displacement : 0,
    protrusion: isFinite(protrusion) ? protrusion : 0,
    ornament: isFinite(ornament) ? ornament : 0,
    color: {
      r: isFinite(color.r) ? color.r : 0.7,
      g: isFinite(color.g) ? color.g : 0.7,
      b: isFinite(color.b) ? color.b : 0.7,
    },
  };
};

// ─── SUBDIVISION-BASED CAPITAL BODY ──────────────────────────────────────────

const BODY_FRACTION = 0.82;

/**
 * Build coarse base capital cylinder with profile curve and polygon cross-section.
 */
const buildBaseCapitalCylinder = (layers, segments, baseRadius, height, profileCurve, shapeTop, shapeBlend, shapeTwist) => {
  const cols = segments + 1;
  const vertCount = (layers + 1) * cols;
  const positions = new Float32Array(vertCount * 3);

  for (let l = 0; l <= layers; l++) {
    const t = l / layers;
    const y = t * height * BODY_FRACTION;
    const profileR = baseRadius * profileCurve(t);
    const capitalShapeFade = Math.max(0, 1 - t * 1.5);

    for (let s = 0; s <= segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const polyR = polygonRadius(theta, shapeTop, shapeBlend * capitalShapeFade, (t * 0.82 + 0.5) * shapeTwist * Math.PI * 2);
      const r = profileR * polyR;
      const idx = (l * cols + s) * 3;
      positions[idx] = Math.cos(theta) * r;
      positions[idx + 1] = y;
      positions[idx + 2] = Math.sin(theta) * r;
    }
  }
  return positions;
};

/**
 * Displace capital body vertices.
 * At octave 0: applies full architectural priors + CPPN, sets colors.
 * At higher octaves: CPPN-only fine detail at increasing frequency.
 */
const displaceCapitalBody = (
  positions, colors, normals, layers, segments,
  cppn, octave, frequency, amplitude, displacementScale, baseRadius, height, sp
) => {
  const cols = segments + 1;
  const setColors = octave === 0;
  const applyPriors = octave === 0;
  const minRadius = baseRadius * 0.2;
  const palette = cppn.colorPalette || 0;
  const hueOffset = cppn.hueOffset || 0;
  const symmetryOrder = sp.symmetryOrder;
  const fluidity = sp.fluidity;

  for (let l = 0; l <= layers; l++) {
    const t = l / layers;
    const heightNorm = t * 2 - 1;
    const wNeck = neckingWeight(t);
    const wBell = bellWeight(t);
    const wCornice = corniceWeight(t);

    for (let s = 0; s <= segments; s++) {
      const theta = (s / segments) * Math.PI * 2;
      const idx = (l * cols + s) * 3;

      const inputs = buildCPPNInputs(theta, heightNorm, symmetryOrder, fluidity, frequency);
      const output = evaluateCPPN(cppn, inputs);

      let totalDisp = 0;
      let hueTint = 0;
      let satBoost = 0;

      if (wBell > 0) hueTint += wBell * sp.capitalStyle * 0.08;
      if (wCornice > 0) hueTint -= wCornice * 0.05;

      if (applyPriors) {
        // ── Octave 0: Full architectural priors + CPPN ──
        let neckDisp = 0, bellDisp = 0, corniceDisp = 0;
        let leafAmount = 0;

        if (wNeck > 0) {
          const flute = flutingChannel(theta, symmetryOrder);
          neckDisp = -flute * 0.015 * baseRadius * sp.flutingFade;
          neckDisp += output[0] * displacementScale * 0.15;
        }

        if (wBell > 0) {
          const bellT = Math.max(0, Math.min(1, (t - 0.15) / 0.55));

          // Lower row acanthus leaves
          const lowerLeafEnv = Math.max(0, 1 - bellT / 0.45);
          const lowerLeaf = acanthusLeaf(theta, bellT / 0.45, symmetryOrder, sp.leafCountPerRow, sp.leafSharpness * 0.8);
          const lowerLeafDepth = displacementScale * 2.8 * (0.5 + (output[4] || 0) * 0.5);
          bellDisp += lowerLeaf * lowerLeafDepth * lowerLeafEnv;
          leafAmount += lowerLeaf * lowerLeafEnv;

          // Upper row acanthus leaves
          if (sp.dualLeaves) {
            const upperLeafEnv = bellT > 0.25 ? Math.min(1, (bellT - 0.25) / 0.15) * Math.max(0, 1 - (bellT - 0.6) / 0.35) : 0;
            const halfSector = Math.PI / symmetryOrder;
            const upperLeaf = acanthusLeaf(theta + halfSector, Math.max(0, (bellT - 0.3) / 0.6), symmetryOrder, sp.leafCountPerRow, sp.leafSharpness);
            const upperLeafDepth = displacementScale * 3.5 * (0.5 + (output[4] || 0) * 0.5);
            bellDisp += upperLeaf * upperLeafDepth * upperLeafEnv;
            leafAmount += upperLeaf * upperLeafEnv;
          }

          satBoost = leafAmount * 0.5;

          // Volute scrolls
          bellDisp += voluteScroll(theta, bellT, symmetryOrder) * displacementScale * sp.voluteStrength;

          // Egg-and-dart
          const eggEnv = Math.max(0, 1 - bellT / 0.25);
          if (eggEnv > 0) {
            bellDisp += eggAndDart(theta, symmetryOrder) * displacementScale * 0.7 * eggEnv;
          }

          // Rosettes
          bellDisp += rosetteMedallion(theta, bellT, symmetryOrder, 0.5) * displacementScale * 0.9 * (0.3 + sp.capitalStyle * 0.7);

          // Reeding
          const reedEnv = bellT > 0.6 ? Math.min(1, (bellT - 0.6) / 0.2) * Math.max(0, 1 - (bellT - 0.85) / 0.15) : 0;
          if (reedEnv > 0) {
            bellDisp += reeding(theta, symmetryOrder) * displacementScale * 0.5 * reedEnv;
          }

          // Scroll brackets
          const bracketEnv = bellT > 0.75 ? (bellT - 0.75) / 0.25 : 0;
          if (bracketEnv > 0) {
            bellDisp += scrollBracket(theta, (bellT - 0.75) / 0.25, symmetryOrder) * displacementScale * 0.7 * bracketEnv;
          }

          // Shaft fluting continuation
          const fluteFadeVal = Math.max(0, 1 - bellT * 2.5);
          bellDisp -= flutingChannel(theta, symmetryOrder) * 0.02 * baseRadius * fluteFadeVal * sp.flutingFade;

          // CPPN organic modulation
          bellDisp += output[0] * displacementScale * 0.5;

          // 2x symmetry detail
          if (sp.capitalStyle > 0.2) {
            const inputs2x = buildCPPNInputs(theta, heightNorm, symmetryOrder * 2, fluidity, frequency);
            const output2x = evaluateCPPN(cppn, inputs2x);
            bellDisp += output2x[0] * displacementScale * 0.25 * Math.sin(bellT * Math.PI) * 0.7;
          }
        }

        if (wCornice > 0) {
          const corniceT = Math.max(0, Math.min(1, (t - 0.72) / 0.28));
          corniceDisp += Math.sin(corniceT * Math.PI) * displacementScale * 1.4;
          corniceDisp += dentilPattern(theta, symmetryOrder, sp.dentilMultiplier) * displacementScale * 0.6 * Math.sin(corniceT * Math.PI);
          corniceDisp += output[0] * displacementScale * 0.3;
        }

        totalDisp = wNeck * neckDisp + wBell * bellDisp + wCornice * corniceDisp;
      } else {
        // ── Higher octaves: CPPN-only fine detail ──
        totalDisp = output[0] * amplitude * 0.9;
      }

      if (isFinite(totalDisp)) {
        positions[idx] += normals[idx] * totalDisp;
        positions[idx + 1] += normals[idx + 1] * totalDisp;
        positions[idx + 2] += normals[idx + 2] * totalDisp;
      }

      if (setColors) {
        const rgb = paletteColor(palette, output[1], output[2], output[3], hueOffset, hueTint, satBoost);
        colors[idx] = isFinite(rgb.r) ? rgb.r : 0.7;
        colors[idx + 1] = isFinite(rgb.g) ? rgb.g : 0.7;
        colors[idx + 2] = isFinite(rgb.b) ? rgb.b : 0.7;
      }
    }
  }

  // Fix seam
  for (let l = 0; l <= layers; l++) {
    const i0 = (l * cols) * 3;
    const iLast = (l * cols + segments) * 3;
    positions[iLast] = positions[i0];
    positions[iLast + 1] = positions[i0 + 1];
    positions[iLast + 2] = positions[i0 + 2];
    if (setColors) {
      colors[iLast] = colors[i0];
      colors[iLast + 1] = colors[i0 + 1];
      colors[iLast + 2] = colors[i0 + 2];
    }
  }

  // Enforce minimum radius
  for (let l = 0; l <= layers; l++) {
    for (let s = 0; s <= segments; s++) {
      const idx = (l * cols + s) * 3;
      const x = positions[idx];
      const z = positions[idx + 2];
      const r = Math.sqrt(x * x + z * z);
      if (r < minRadius && r > 1e-8) {
        const scale = minRadius / r;
        positions[idx] *= scale;
        positions[idx + 2] *= scale;
      }
    }
  }
};

// ─── PERFORATION: compute prior strength at (theta, t) ──────────────────────
// Returns combined architectural prior strength (0=bare surface, >0=decorated)

const priorStrengthAt = (theta, t, symmetryOrder, sp) => {
  const wBell = bellWeight(t);
  if (wBell < 0.1) return 1; // Don't perforate outside bell zone
  const bellT = Math.max(0, Math.min(1, (t - 0.15) / 0.55));
  let strength = 0;

  // Lower leaves
  const lowerLeafEnv = Math.max(0, 1 - bellT / 0.45);
  strength += acanthusLeaf(theta, bellT / 0.45, symmetryOrder, sp.leafCountPerRow, sp.leafSharpness * 0.8) * lowerLeafEnv;

  // Upper leaves
  if (sp.dualLeaves) {
    const upperLeafEnv = bellT > 0.25 ? Math.min(1, (bellT - 0.25) / 0.15) * Math.max(0, 1 - (bellT - 0.6) / 0.35) : 0;
    strength += acanthusLeaf(theta + Math.PI / symmetryOrder, Math.max(0, (bellT - 0.3) / 0.6), symmetryOrder, sp.leafCountPerRow, sp.leafSharpness) * upperLeafEnv;
  }

  // Volutes
  strength += voluteScroll(theta, bellT, symmetryOrder);

  // Rosettes
  strength += rosetteMedallion(theta, bellT, symmetryOrder, 0.5) * 0.5;

  return strength;
};

// ─── EXTRUDED LEAF SUB-MESHES ────────────────────────────────────────────────
// Generate curved leaf strips extending outward from the capital surface.
// Each leaf is a small quad strip that curls away from the body.

const generateExtrudedLeaves = (cppn, bodyPositions, bodyLayers, bodySegments, baseRadius, height, displacementScale, profileCurve) => {
  const leafPositions = [];
  const leafColors = [];
  const leafIndices = [];

  const symmetryOrder = cppn.symmetryOrder;
  const protrusionCount = cppn.protrusionCount || 2;
  const capitalStyle = cppn.capitalStyle || 0.5;
  const palette = cppn.colorPalette || 0;
  const hueOffset = cppn.hueOffset || 0;
  const fluidity = cppn.fluidity || 0.5;

  const leafSegs = 6; // segments along leaf length
  const leafWidthSegs = 3; // segments across leaf width
  const leafExtent = baseRadius * 0.35 * (0.5 + capitalStyle); // outward reach

  for (let sector = 0; sector < symmetryOrder; sector++) {
    const sectorTheta = (sector / symmetryOrder) * Math.PI * 2;

    for (let p = 0; p < Math.min(protrusionCount, 3); p++) {
      const leafTheta = sectorTheta + ((p + 0.5) / protrusionCount) * (Math.PI * 2 / symmetryOrder);

      // Attachment: lower leaves at t~0.28, upper at t~0.48
      const isUpper = p > 0 && protrusionCount >= 2;
      const baseT = isUpper ? 0.48 : 0.28;
      const baseY = baseT * height * BODY_FRACTION;
      const profileR = baseRadius * profileCurve(baseT);

      // Find approximate surface position from body mesh
      const bodyS = Math.round((leafTheta / (Math.PI * 2)) * bodySegments) % bodySegments;
      const bodyL = Math.round(baseT * bodyLayers);
      const bodyCols = bodySegments + 1;
      const bodyIdx = (bodyL * bodyCols + bodyS) * 3;
      const surfaceX = bodyPositions[bodyIdx];
      const surfaceY = bodyPositions[bodyIdx + 1];
      const surfaceZ = bodyPositions[bodyIdx + 2];
      const surfaceR = Math.sqrt(surfaceX * surfaceX + surfaceZ * surfaceZ);
      const actualR = surfaceR > 0.01 ? surfaceR : profileR;

      const vertStart = leafPositions.length / 3;

      for (let li = 0; li <= leafSegs; li++) {
        const lt = li / leafSegs; // 0=base, 1=tip

        // Leaf curves outward (sin) and upward (linear)
        const outward = leafExtent * Math.sin(lt * Math.PI * 0.65) * (1 + capitalStyle * 0.5);
        const upward = height * BODY_FRACTION * 0.12 * lt * (1 + capitalStyle * 0.3);
        const taper = 1 - lt * 0.65; // Narrows toward tip
        const halfSpan = baseRadius * 0.08 * taper;

        for (let wi = 0; wi <= leafWidthSegs; wi++) {
          const wt = (wi / leafWidthSegs) * 2 - 1; // [-1, 1]
          const dTheta = wt * halfSpan / actualR;
          const theta = leafTheta + dTheta;

          // Cross-section curvature: thicker in middle
          const crossBump = Math.sqrt(Math.max(0, 1 - wt * wt)) * displacementScale * 1.2 * (1 - lt * 0.4);
          const r = actualR + outward + crossBump;
          const y = surfaceY + upward;

          leafPositions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);

          // Color
          const hn = (baseT + lt * 0.12) * 2 - 1;
          const inp = buildCPPNInputs(theta, hn, symmetryOrder, fluidity, 1);
          const out = evaluateCPPN(cppn, inp);
          const rgb = paletteColor(palette, out[1], out[2], out[3], hueOffset, capitalStyle * 0.1, 0.3);
          leafColors.push(rgb.r, rgb.g, rgb.b);
        }
      }

      // Build quad faces for this leaf strip
      const wCols = leafWidthSegs + 1;
      for (let li = 0; li < leafSegs; li++) {
        for (let wi = 0; wi < leafWidthSegs; wi++) {
          const a = vertStart + li * wCols + wi;
          const b = a + 1;
          const c = a + wCols;
          const d = c + 1;
          leafIndices.push(a, b, c);
          leafIndices.push(b, d, c);
        }
      }
    }
  }

  return { positions: leafPositions, colors: leafColors, indices: leafIndices };
};

// ─── MAIN CAPITAL GENERATOR ──────────────────────────────────────────────────

export const generateMultiTierCapital = (cppn, params = {}) => {
  const {
    baseRadius = 0.55,
    height = 0.84,
    segments: targetSegments = 96,
    layersPerTier = 16,
    rings = 6,
    displacementScale = 0.1,
    octaves = 4,
    persistence = 0.55,
    lacunarity = 2.0,
  } = params;

  const profileCurve = blendProfiles(cppn.capitalProfile || 0.5);
  const capitalStyle = cppn.capitalStyle || 0.5;
  const protrusionCount = cppn.protrusionCount || 2;
  const symmetryOrder = cppn.symmetryOrder;
  const fluidity = cppn.fluidity || 0.5;
  const shapeTop = cppn.shapeTop || 0;
  const shapeBlend = cppn.shapeBlend || 0;
  const shapeTwist = cppn.shapeTwist || 0;

  // Style parameters
  const sp = {
    capitalStyle,
    symmetryOrder,
    fluidity,
    leafSharpness: 1.0 + capitalStyle * 2.5,
    voluteStrength: (1 - capitalStyle) * 1.2 + 0.2,
    dentilMultiplier: capitalStyle > 0.5 ? 4 : 3,
    flutingFade: fluidity > 0.6 ? 0.4 : 0.8,
    dualLeaves: protrusionCount >= 2,
    leafCountPerRow: protrusionCount >= 2 ? Math.max(1, protrusionCount - 1) : protrusionCount,
  };

  // ─── Subdivision-based body ────────────────────────────────────────────
  const targetLayers = Math.max(20, layersPerTier * 5);
  // Use min(3, octaves) for capital — balance between detail and performance
  const capitalOctaves = Math.min(3, octaves);
  const numSubdivisions = Math.max(0, capitalOctaves - 1);
  const divisor = Math.pow(2, numSubdivisions);
  let currentLayers = Math.max(8, Math.round(targetLayers / divisor));
  let currentSegments = Math.max(8, Math.round(targetSegments / divisor));

  // Build coarse base cylinder
  let positions = buildBaseCapitalCylinder(
    currentLayers, currentSegments, baseRadius, height,
    profileCurve, shapeTop, shapeBlend, shapeTwist
  );
  let cols = currentSegments + 1;
  let vertCount = (currentLayers + 1) * cols;
  let vertColors = new Float32Array(vertCount * 3);

  // Multi-scale displacement with subdivision
  for (let octave = 0; octave < capitalOctaves; octave++) {
    const freq = Math.pow(lacunarity, octave);
    const amp = displacementScale * Math.pow(persistence, octave);
    const normals = computeVertexNormals(positions, currentLayers, currentSegments);

    displaceCapitalBody(
      positions, vertColors, normals,
      currentLayers, currentSegments,
      cppn, octave, freq, amp, displacementScale, baseRadius, height, sp
    );

    if (octave < capitalOctaves - 1) {
      const result = subdivideCylindricalMesh(positions, vertColors, currentLayers, currentSegments);
      positions = result.positions;
      vertColors = result.colors;
      currentLayers = result.layers;
      currentSegments = result.vertices;
    }
  }

  // ─── Recursive folding pass on capital body ───────────────────────────
  const foldDepth = cppn.foldDepth || 0;
  if (foldDepth > 0) {
    const foldScale = cppn.foldScale || 0.45;
    const foldCols = currentSegments + 1;
    const minRadius = baseRadius * 0.2;
    // 2 fold passes for the capital (lighter than shaft's 3)
    const foldPasses = 2;
    for (let pass = 0; pass < foldPasses; pass++) {
      const passAmp = displacementScale * 0.45 * Math.pow(0.55, pass);
      const foldNormals = computeVertexNormals(positions, currentLayers, currentSegments);
      const passPhase = pass * 1.2566;

      for (let l = 0; l <= currentLayers; l++) {
        const t = l / currentLayers;
        const heightNorm = t * 2 - 1;
        const foldEnvelope = Math.sin(t * Math.PI) * Math.min(1, t * 6) * Math.min(1, (1 - t) * 6);

        for (let s = 0; s <= currentSegments; s++) {
          const theta = (s / currentSegments) * Math.PI * 2 + passPhase;
          const idx = (l * foldCols + s) * 3;

          const fold = recursiveFold(
            cppn, evaluateCPPN, buildCPPNInputs,
            theta, heightNorm, symmetryOrder, fluidity,
            foldDepth, foldScale, passAmp
          );

          const disp = fold.displacement * foldEnvelope;
          positions[idx] += foldNormals[idx] * disp;
          positions[idx + 1] += foldNormals[idx + 1] * disp;
          positions[idx + 2] += foldNormals[idx + 2] * disp;
        }
      }

      // Fix seam
      for (let l = 0; l <= currentLayers; l++) {
        const i0 = (l * foldCols) * 3;
        const iLast = (l * foldCols + currentSegments) * 3;
        positions[iLast] = positions[i0];
        positions[iLast + 1] = positions[i0 + 1];
        positions[iLast + 2] = positions[i0 + 2];
      }

      // Enforce minimum radius
      for (let l = 0; l <= currentLayers; l++) {
        for (let s = 0; s <= currentSegments; s++) {
          const idx = (l * foldCols + s) * 3;
          const x = positions[idx];
          const z = positions[idx + 2];
          const r = Math.sqrt(x * x + z * z);
          if (r < minRadius && r > 1e-8) {
            positions[idx] *= (minRadius / r);
            positions[idx + 2] *= (minRadius / r);
          }
        }
      }
    }
  }

  // ─── Build body indices with perforation ──────────────────────────────
  // Where architectural priors are weak in the bell zone and capitalStyle
  // is high, skip faces to create tracery/lattice perforations.
  const vpr = currentSegments + 1;
  const bodyPositions = []; // Convert Float32Array body to JS arrays for merging
  const bodyColors = [];
  for (let i = 0; i < positions.length; i += 3) {
    bodyPositions.push(positions[i], positions[i + 1], positions[i + 2]);
    bodyColors.push(vertColors[i], vertColors[i + 1], vertColors[i + 2]);
  }
  const indices = [];

  const perforateThreshold = capitalStyle > 0.5 ? 0.15 : 999; // Only perforate for ornate styles
  for (let l = 0; l < currentLayers; l++) {
    for (let s = 0; s < currentSegments; s++) {
      const c = l * vpr + s;
      // Check perforation at face center
      const tCenter = (l + 0.5) / currentLayers;
      const thetaCenter = ((s + 0.5) / currentSegments) * Math.PI * 2;
      const strength = priorStrengthAt(thetaCenter, tCenter, symmetryOrder, sp);

      if (strength < perforateThreshold && bellWeight(tCenter) > 0.5) {
        // Skip face — creates a hole
        continue;
      }

      indices.push(c, c + 1, c + vpr);
      indices.push(c + 1, c + vpr + 1, c + vpr);
    }
  }

  const bodyVertexCount = bodyPositions.length / 3;

  // ─── Extruded leaf sub-meshes ─────────────────────────────────────────
  const leaves = generateExtrudedLeaves(
    cppn, positions, currentLayers, currentSegments,
    baseRadius, height, displacementScale, profileCurve
  );

  // Merge leaf geometry — offset leaf indices by body vertex count
  const leafVertexOffset = bodyVertexCount;
  for (let i = 0; i < leaves.positions.length; i += 3) {
    bodyPositions.push(leaves.positions[i], leaves.positions[i + 1], leaves.positions[i + 2]);
    bodyColors.push(leaves.colors[i], leaves.colors[i + 1], leaves.colors[i + 2]);
  }
  for (let i = 0; i < leaves.indices.length; i++) {
    indices.push(leaves.indices[i] + leafVertexOffset);
  }

  const totalBodyVerts = bodyPositions.length / 3;

  // ─── Abacus (flat top plate) ──────────────────────────────────────────
  const abacusStartY = height * BODY_FRACTION;
  const abacusHeight = height * (1 - BODY_FRACTION);
  const abacusTopY = height;
  const topProfileR = baseRadius * profileCurve(1.0);
  const abacusRadius = topProfileR * 1.05;
  const abacusSegments = currentSegments; // Match body resolution
  const abacusVpr = abacusSegments + 1;

  // Abacus side wall with ogee molding
  const abacusLayers = 8;
  for (let l = 0; l <= abacusLayers; l++) {
    const at = l / abacusLayers;
    const y = abacusStartY + at * abacusHeight;
    const ogee = at < 0.5
      ? 0.97 + Math.sin(at / 0.5 * Math.PI * 0.5) * 0.05
      : 1.02 - Math.cos((at - 0.5) / 0.5 * Math.PI * 0.5) * 0.02;
    const sideR = abacusRadius * ogee;

    for (let s = 0; s <= abacusSegments; s++) {
      const theta = (s / abacusSegments) * Math.PI * 2;
      const cppnResult = queryCapitalCPPN(cppn, theta, 0.8 + at * 0.2, 1, null, -0.03, 0);
      const dentilDisp = dentilPattern(theta, symmetryOrder, 2) * displacementScale * 0.15 * Math.sin(at * Math.PI);
      const disp = cppnResult.displacement * displacementScale * 0.12 + dentilDisp;
      const r = sideR + disp;
      bodyPositions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
      bodyColors.push(cppnResult.color.r, cppnResult.color.g, cppnResult.color.b);
    }
  }

  // Abacus side indices
  const abacusSideStart = totalBodyVerts;
  for (let l = 0; l < abacusLayers; l++) {
    for (let s = 0; s < abacusSegments; s++) {
      const c = abacusSideStart + l * abacusVpr + s;
      indices.push(c, c + 1, c + abacusVpr);
      indices.push(c + 1, c + abacusVpr + 1, c + abacusVpr);
    }
  }

  // Bridge body top ring to abacus bottom ring
  const bodyTopRingStart = currentLayers * vpr;
  const abacusBottomRingStart = abacusSideStart;
  // Only bridge if segments match (they should after subdivision)
  const bridgeSegs = Math.min(currentSegments, abacusSegments);
  for (let s = 0; s < bridgeSegs; s++) {
    const bodyS = Math.round(s * currentSegments / bridgeSegs);
    const abacusS = Math.round(s * abacusSegments / bridgeSegs);
    const bodyS2 = Math.round((s + 1) * currentSegments / bridgeSegs);
    const abacusS2 = Math.round((s + 1) * abacusSegments / bridgeSegs);
    indices.push(bodyTopRingStart + bodyS, bodyTopRingStart + bodyS2, abacusBottomRingStart + abacusS);
    indices.push(bodyTopRingStart + bodyS2, abacusBottomRingStart + abacusS2, abacusBottomRingStart + abacusS);
  }

  // Abacus top disk
  const abacusTopRingStart = abacusSideStart + abacusLayers * abacusVpr;
  const topCenterIdx = bodyPositions.length / 3;

  const centerOut = queryCapitalCPPN(cppn, 0, 1.0, 1, 0);
  bodyPositions.push(0, abacusTopY, 0);
  bodyColors.push(centerOut.color.r, centerOut.color.g, centerOut.color.b);

  for (let ring = 1; ring <= rings; ring++) {
    const rn = ring / rings;
    for (let s = 0; s <= abacusSegments; s++) {
      const theta = (s / abacusSegments) * Math.PI * 2;
      const cppnResult = queryCapitalCPPN(cppn, theta, 0.95, 1, rn);
      const disp = cppnResult.displacement * displacementScale * 0.06 * rn;
      const r = abacusRadius * rn + disp;
      bodyPositions.push(Math.cos(theta) * r, abacusTopY, Math.sin(theta) * r);
      bodyColors.push(cppnResult.color.r, cppnResult.color.g, cppnResult.color.b);
    }
  }

  // Top disk faces
  const diskStart = topCenterIdx + 1;
  for (let s = 0; s < abacusSegments; s++) {
    indices.push(topCenterIdx, diskStart + s, diskStart + s + 1);
  }
  for (let ring = 1; ring < rings; ring++) {
    const inner = diskStart + (ring - 1) * abacusVpr;
    const outer = diskStart + ring * abacusVpr;
    for (let s = 0; s < abacusSegments; s++) {
      indices.push(inner + s, outer + s, outer + s + 1);
      indices.push(inner + s, outer + s + 1, inner + s + 1);
    }
  }

  // Connect abacus top ring to outermost disk ring
  const outerDiskRing = diskStart + (rings - 1) * abacusVpr;
  for (let s = 0; s < abacusSegments; s++) {
    indices.push(abacusTopRingStart + s, outerDiskRing + s + 1, outerDiskRing + s);
    indices.push(abacusTopRingStart + s, abacusTopRingStart + s + 1, outerDiskRing + s + 1);
  }

  // Abacus bottom disk
  const bottomCenterIdx = bodyPositions.length / 3;
  bodyPositions.push(0, abacusStartY, 0);
  bodyColors.push(centerOut.color.r, centerOut.color.g, centerOut.color.b);

  for (let ring = 1; ring <= rings; ring++) {
    const rn = ring / rings;
    for (let s = 0; s <= abacusSegments; s++) {
      const theta = (s / abacusSegments) * Math.PI * 2;
      const cppnResult = queryCapitalCPPN(cppn, theta, 0.8, 1, rn);
      const disp = cppnResult.displacement * displacementScale * 0.06 * rn;
      const r = abacusRadius * 0.97 * rn + disp;
      bodyPositions.push(Math.cos(theta) * r, abacusStartY, Math.sin(theta) * r);
      bodyColors.push(cppnResult.color.r, cppnResult.color.g, cppnResult.color.b);
    }
  }

  const botDiskStart = bottomCenterIdx + 1;
  for (let s = 0; s < abacusSegments; s++) {
    indices.push(bottomCenterIdx, botDiskStart + s + 1, botDiskStart + s);
  }
  for (let ring = 1; ring < rings; ring++) {
    const inner = botDiskStart + (ring - 1) * abacusVpr;
    const outer = botDiskStart + ring * abacusVpr;
    for (let s = 0; s < abacusSegments; s++) {
      indices.push(inner + s, outer + s + 1, outer + s);
      indices.push(inner + s, inner + s + 1, outer + s + 1);
    }
  }

  // ─── Build final geometry ─────────────────────────────────────────────
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(bodyPositions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(bodyColors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, totalHeight: abacusTopY };
};

export const profileCurveNames = Object.keys(profileCurves);
