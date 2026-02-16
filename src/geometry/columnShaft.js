import * as THREE from 'three';
import { evaluateCPPN, paletteColor } from '../cppn/network.js';
import { buildCPPNInputs, recursiveFold, blendedPolygonRadius } from '../cppn/symmetry.js';
import { subdivideCylindricalMesh, computeVertexNormals } from './subdivision.js';

/**
 * Classical entasis profile — the subtle convex curvature of real columns.
 * Instead of a straight taper, the shaft swells gently at ~1/3 height,
 * creating an organic, visually-corrected silhouette.
 *
 * @param {number} t - Normalized height [0 = bottom, 1 = top]
 * @param {number} entasisStrength - How pronounced the curvature is (0-1)
 * @returns {number} Radius multiplier
 */
const entasisProfile = (t, entasisStrength = 0.6) => {
  // Classical column: wider at bottom, gentle entasis swell around 1/3,
  // then graceful taper to the top
  const taper = 1 - t * 0.18; // 18% total taper top-to-bottom
  // Entasis: subtle outward bulge peaking around t=0.3
  const entasisCurve = Math.sin(t * Math.PI * 0.85) * 0.06 * entasisStrength;
  // Slight concavity near the top (apophyge) for elegance
  const apophyge = t > 0.9 ? -(t - 0.9) * (t - 0.9) * 0.8 : 0;
  return taper + entasisCurve + apophyge;
};

/**
 * Compute fluting pattern — creates vertical concave channels.
 * Real classical fluting has sharp arrises (ridges) between concave channels.
 * The CPPN modulates the depth and character of fluting along the height.
 *
 * @param {number} theta - Angle in radians
 * @param {number} fluteCount - Number of flutes around the circumference
 * @param {number} fluteDepth - Maximum depth of flutes (as fraction of radius)
 * @param {number} sharpness - How sharp the arrises are (1=round, 4=crisp)
 * @returns {number} Radial displacement from fluting (negative = inward)
 */
const computeFluting = (theta, fluteCount, fluteDepth, sharpness = 2.5) => {
  // Position within one flute period [0, 1]
  const period = (Math.PI * 2) / fluteCount;
  const withinFlute = ((theta % period) + period) % period;
  const normalized = withinFlute / period; // [0, 1]
  // Cosine channel: 0 at edges (arris), -1 at center (deepest)
  const channel = Math.cos(normalized * Math.PI * 2) * 0.5 + 0.5;
  // Shape with sharpness: higher = more defined ridges
  const shaped = Math.pow(channel, sharpness);
  return -shaped * fluteDepth;
};

/**
 * Build an initial coarse cylinder with classical entasis profile
 * and optional polygonal cross-section that varies along height.
 */
const buildBaseCylinder = (layers, vertices, baseRadius, height, entasisStrength, shapeBottom = 0, shapeMid = 0, shapeTop = 0, shapeBlend = 0, shapeTwist = 0) => {
  const cols = vertices + 1;
  const vertCount = (layers + 1) * cols;
  const positions = new Float32Array(vertCount * 3);

  for (let l = 0; l <= layers; l++) {
    const t = l / layers;
    const y = (t - 0.5) * height;
    const profileRadius = baseRadius * entasisProfile(t, entasisStrength);
    // Shape blend fades at top and bottom for clean transitions
    const edgeFade = Math.min(1, t * 8, (1 - t) * 8);
    const effectiveBlend = shapeBlend * edgeFade;

    for (let v = 0; v <= vertices; v++) {
      const theta = (v / vertices) * Math.PI * 2;
      const polyR = blendedPolygonRadius(theta, shapeBottom, shapeMid, shapeTop, t, effectiveBlend, shapeTwist);
      const r = profileRadius * polyR;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      const idx = (l * cols + v) * 3;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
    }
  }

  return positions;
};

/**
 * Displace vertices using CPPN + fluting at a given frequency scale.
 * Fluting provides the dominant vertical structure; CPPN adds organic variation.
 * Displacement follows surface normals for proper multi-scale behavior.
 */
const displaceWithCPPN = (positions, colors, normals, layers, vertices, cppn, frequency, amplitude, setColors, baseRadius) => {
  const cols = vertices + 1;
  const symmetryOrder = cppn.symmetryOrder;
  const fluidity = cppn.fluidity || 0.5;
  const minRadius = baseRadius * 0.08;

  // Fluting parameters derived from CPPN properties
  // fluteCount is tied to symmetry but typically 16-24 for classical columns
  const fluteCount = Math.max(8, symmetryOrder * 2);
  // Flute depth modulated by fluidity: high fluidity = shallower, smoother flutes
  const maxFluteDepth = baseRadius * (0.06 - fluidity * 0.03);
  // Sharpness: geometric columns have crisper arrises
  const fluteSharpness = 1.5 + (1 - fluidity) * 2.0;

  for (let l = 0; l <= layers; l++) {
    const t = l / layers;
    const heightNorm = t * 2 - 1; // [-1, 1]

    // Fluting fades near top and bottom (classical convention)
    const fluteEnvelope = Math.sin(t * Math.PI) * Math.min(1, t * 8) * Math.min(1, (1 - t) * 8);

    for (let v = 0; v <= vertices; v++) {
      const theta = (v / vertices) * Math.PI * 2;
      const idx = (l * cols + v) * 3;

      // Build CPPN inputs at this frequency scale
      const inputs = buildCPPNInputs(theta, heightNorm, symmetryOrder, fluidity, frequency);
      const output = evaluateCPPN(cppn, inputs);

      // CPPN displacement — pronounced for alien feel
      const cppnDisp = output[0] * amplitude * 0.9;

      // Fluting displacement at base frequency only
      let fluteDisp = 0;
      if (frequency <= 1.5) {
        // CPPN output[4] modulates flute depth per-location
        const localFluteDepth = maxFluteDepth * (0.7 + output[4] * 0.3);
        fluteDisp = computeFluting(theta, fluteCount, localFluteDepth, fluteSharpness) * fluteEnvelope;
      }

      // Total displacement along surface normal
      const totalDisp = cppnDisp + fluteDisp;
      positions[idx] += normals[idx] * totalDisp;
      positions[idx + 1] += normals[idx + 1] * totalDisp;
      positions[idx + 2] += normals[idx + 2] * totalDisp;

      // Set colors on first octave only — using curated palette
      if (setColors) {
        const palette = cppn.colorPalette || 0;
        const rgb = paletteColor(palette, output[1], output[2], output[3], cppn.hueOffset || 0);
        colors[idx] = rgb.r;
        colors[idx + 1] = rgb.g;
        colors[idx + 2] = rgb.b;
      }
    }
  }

  // Fix seam: copy v=0 to v=vertices for each ring
  for (let l = 0; l <= layers; l++) {
    const i0 = (l * cols) * 3;
    const iLast = (l * cols + vertices) * 3;
    positions[iLast] = positions[i0];
    positions[iLast + 1] = positions[i0 + 1];
    positions[iLast + 2] = positions[i0 + 2];
    if (setColors) {
      colors[iLast] = colors[i0];
      colors[iLast + 1] = colors[i0 + 1];
      colors[iLast + 2] = colors[i0 + 2];
    }
  }

  // Enforce minimum radius to prevent inside-out geometry
  for (let l = 0; l <= layers; l++) {
    for (let v = 0; v <= vertices; v++) {
      const idx = (l * cols + v) * 3;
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

/**
 * Build final THREE.js BufferGeometry from flat position/color arrays.
 * Creates triangle indices for the cylinder sides plus top/bottom caps.
 */
const buildFinalGeometry = (positions, colors, layers, vertices, height) => {
  const cols = vertices + 1;
  const indices = [];

  // Side faces
  for (let l = 0; l < layers; l++) {
    for (let v = 0; v < vertices; v++) {
      const current = l * cols + v;
      const next = current + 1;
      const above = (l + 1) * cols + v;
      const aboveNext = above + 1;
      indices.push(current, next, above);
      indices.push(next, aboveNext, above);
    }
  }

  // Prepare arrays for caps + UVs
  const newPositions = Array.from(positions);
  const newColors = Array.from(colors);
  const uvs = [];

  // Generate UVs for cylindrical grid (u=theta, v=height)
  for (let l = 0; l <= layers; l++) {
    for (let v = 0; v <= vertices; v++) {
      uvs.push(v / vertices, l / layers);
    }
  }

  // Bottom cap center
  const bottomCenterIdx = newPositions.length / 3;
  let avgBottomY = 0;
  for (let v = 0; v < vertices; v++) {
    avgBottomY += positions[(v) * 3 + 1];
  }
  avgBottomY /= vertices;
  newPositions.push(0, avgBottomY, 0);
  let br = 0, bg = 0, bb = 0;
  for (let v = 0; v < vertices; v++) {
    br += colors[v * 3]; bg += colors[v * 3 + 1]; bb += colors[v * 3 + 2];
  }
  newColors.push(br / vertices, bg / vertices, bb / vertices);
  uvs.push(0.5, 0); // Center UV

  for (let v = 0; v < vertices; v++) {
    const current = v;
    const next = v + 1;
    indices.push(bottomCenterIdx, next, current);
  }

  // Top cap center
  const topCenterIdx = newPositions.length / 3;
  const topRingStart = layers * cols;
  let avgTopY = 0;
  for (let v = 0; v < vertices; v++) {
    avgTopY += positions[(topRingStart + v) * 3 + 1];
  }
  avgTopY /= vertices;
  newPositions.push(0, avgTopY, 0);
  let tr = 0, tg = 0, tb = 0;
  for (let v = 0; v < vertices; v++) {
    const i = (topRingStart + v) * 3;
    tr += colors[i]; tg += colors[i + 1]; tb += colors[i + 2];
  }
  newColors.push(tr / vertices, tg / vertices, tb / vertices);
  uvs.push(0.5, 1); // Center UV

  for (let v = 0; v < vertices; v++) {
    const current = topRingStart + v;
    const next = topRingStart + v + 1;
    indices.push(topCenterIdx, current, next);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(newPositions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(newColors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
};

/**
 * Generate column shaft geometry using Subdivision + CPPN hybrid approach
 * with classical entasis profile and CPPN-modulated fluting.
 *
 * The process:
 * 1. Build coarse base cylinder with entasis
 * 2. For each octave:
 *    a. Compute surface normals
 *    b. Displace with CPPN + fluting along normals
 *    c. Subdivide mesh if not last octave
 * 3. Build final geometry with caps
 */
export const generateColumnShaft = (cppn, params = {}) => {
  const {
    layers: targetLayers = 120,
    vertices: targetVertices = 96,
    baseRadius = 0.8,
    height = 5,
    displacementScale = 0.3,
    useSymmetry = true,
    octaves = 4,
    persistence = 0.6,
    lacunarity = 2.0,
    entasisStrength = 0.6,
  } = params;

  const numSubdivisions = Math.max(0, octaves - 1);
  const divisor = Math.pow(2, numSubdivisions);
  let currentLayers = Math.max(4, Math.round(targetLayers / divisor));
  let currentVertices = Math.max(4, Math.round(targetVertices / divisor));

  // Cross-section shape parameters from CPPN (3-zone)
  const shapeBottom = cppn.shapeBottom || 0;
  const shapeMid = cppn.shapeMid || 0;
  const shapeTop = cppn.shapeTop || 0;
  const shapeBlend = cppn.shapeBlend || 0;
  const shapeTwist = cppn.shapeTwist || 0;

  // Build initial coarse cylinder with entasis and varying polygonal cross-section
  let positions = buildBaseCylinder(currentLayers, currentVertices, baseRadius, height, entasisStrength, shapeBottom, shapeMid, shapeTop, shapeBlend, shapeTwist);
  const cols = currentVertices + 1;
  const vertCount = (currentLayers + 1) * cols;
  let vertColors = new Float32Array(vertCount * 3);

  // Multi-scale displacement with subdivision
  for (let octave = 0; octave < octaves; octave++) {
    const frequency = Math.pow(lacunarity, octave);
    const amplitude = displacementScale * Math.pow(persistence, octave);

    const normals = computeVertexNormals(positions, currentLayers, currentVertices);

    const setColors = octave === 0;
    displaceWithCPPN(
      positions, vertColors, normals,
      currentLayers, currentVertices,
      cppn, frequency, amplitude, setColors, baseRadius
    );

    if (octave < octaves - 1) {
      const result = subdivideCylindricalMesh(positions, vertColors, currentLayers, currentVertices);
      positions = result.positions;
      vertColors = result.colors;
      currentLayers = result.layers;
      currentVertices = result.vertices;
    }
  }

  // ─── Multi-pass recursive folding ──────────────────────────────────
  // Multiple fold passes with normals recomputed between passes.
  // Each pass creates folds that follow the surface from the previous pass,
  // producing genuine multi-scale fractal structure (folds upon folds).
  const foldDepth = cppn.foldDepth || 0;
  if (foldDepth > 0) {
    const foldScale = cppn.foldScale || 0.45;
    const foldCols = currentVertices + 1;
    const symmetryOrder = cppn.symmetryOrder;
    const fluidity = cppn.fluidity || 0.5;
    const minRadius = baseRadius * 0.08;

    // 3 fold passes: each pass recomputes normals from the displaced surface
    // and applies folds at decreasing amplitude with shifted phase
    const foldPasses = 3;
    for (let pass = 0; pass < foldPasses; pass++) {
      const passAmplitude = displacementScale * 0.6 * Math.pow(0.55, pass);
      const foldNormals = computeVertexNormals(positions, currentLayers, currentVertices);
      // Phase shift each pass so folds explore different CPPN regions
      const passPhase = pass * 1.2566; // ~2π/5 — golden-ish rotation

      for (let l = 0; l <= currentLayers; l++) {
        const t = l / currentLayers;
        const heightNorm = t * 2 - 1;
        const foldEnvelope = Math.sin(t * Math.PI) * Math.min(1, t * 6) * Math.min(1, (1 - t) * 6);

        for (let v = 0; v <= currentVertices; v++) {
          const theta = (v / currentVertices) * Math.PI * 2 + passPhase;
          const idx = (l * foldCols + v) * 3;

          const fold = recursiveFold(
            cppn, evaluateCPPN, buildCPPNInputs,
            theta, heightNorm, symmetryOrder, fluidity,
            foldDepth, foldScale, passAmplitude
          );

          const disp = fold.displacement * foldEnvelope;
          positions[idx] += foldNormals[idx] * disp;
          positions[idx + 1] += foldNormals[idx + 1] * disp;
          positions[idx + 2] += foldNormals[idx + 2] * disp;
        }
      }

      // Fix seam after each fold pass
      for (let l = 0; l <= currentLayers; l++) {
        const i0 = (l * foldCols) * 3;
        const iLast = (l * foldCols + currentVertices) * 3;
        positions[iLast] = positions[i0];
        positions[iLast + 1] = positions[i0 + 1];
        positions[iLast + 2] = positions[i0 + 2];
      }

      // Enforce minimum radius after each pass
      for (let l = 0; l <= currentLayers; l++) {
        for (let v = 0; v <= currentVertices; v++) {
          const idx = (l * foldCols + v) * 3;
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
    }
  }

  return buildFinalGeometry(positions, vertColors, currentLayers, currentVertices, height);
};
