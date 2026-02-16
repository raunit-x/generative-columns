import * as THREE from 'three';
import { evaluateCPPN, paletteColor } from '../cppn/network.js';
import { buildCPPNInputs, polygonRadius } from '../cppn/symmetry.js';

/**
 * Classical base molding profiles.
 * A proper Attic base has: plinth → torus → scotia → torus → shaft.
 * We generate this as a single surface of revolution with CPPN coloring.
 */

/**
 * Classical Attic base molding profile.
 * Returns radius multiplier at normalized height t [0=bottom, 1=top].
 *
 * The profile from bottom to top:
 *   0.00-0.15: Plinth (flat square/circular platform)
 *   0.15-0.40: Lower torus (convex half-round)
 *   0.40-0.60: Scotia (concave curve connecting the tori)
 *   0.60-0.85: Upper torus (slightly smaller convex half-round)
 *   0.85-1.00: Fillet/transition to shaft
 */
const atticBaseProfile = (t, shaftRadius, baseWidthMultiplier = 1.8) => {
  const plinthWidth = shaftRadius * baseWidthMultiplier;
  const torusWidth = shaftRadius * 1.35;
  const scotiaWidth = shaftRadius * 1.15;

  if (t < 0.15) {
    // Plinth — flat rectangular platform
    return plinthWidth;
  } else if (t < 0.40) {
    // Lower torus — convex half-round molding
    const lt = (t - 0.15) / 0.25;
    const torusR = (torusWidth - scotiaWidth) * 0.5;
    const center = scotiaWidth + torusR;
    const bulge = Math.sqrt(Math.max(0, 1 - Math.pow(lt * 2 - 1, 2))) * torusR;
    return center + bulge;
  } else if (t < 0.60) {
    // Scotia — concave curve
    const st = (t - 0.40) / 0.20;
    const depth = (torusWidth - scotiaWidth) * 0.4;
    const concave = Math.sin(st * Math.PI) * depth;
    const taper = scotiaWidth + (shaftRadius * 1.1 - scotiaWidth) * st;
    return taper - concave;
  } else if (t < 0.85) {
    // Upper torus — slightly smaller convex molding
    const ut = (t - 0.60) / 0.25;
    const upperTorusWidth = shaftRadius * 1.25;
    const torusR = (upperTorusWidth - shaftRadius * 1.05) * 0.5;
    const center = shaftRadius * 1.05 + torusR;
    const bulge = Math.sqrt(Math.max(0, 1 - Math.pow(ut * 2 - 1, 2))) * torusR;
    return center + bulge;
  } else {
    // Fillet — smooth transition to shaft
    const ft = (t - 0.85) / 0.15;
    const from = shaftRadius * 1.15;
    // Smooth ease using cubic hermite
    const smooth = ft * ft * (3 - 2 * ft);
    return from + (shaftRadius - from) * smooth;
  }
};

/**
 * Generate classical base molding geometry.
 * Creates an Attic-style base with plinth, tori, and scotia,
 * colored by the CPPN for consistency with the column.
 */
export const generateBaseMolding = (cppn, params = {}) => {
  const {
    shaftRadius = 0.55,
    height = 0.5,
    segments = 64,
    layers = 24,
    displacementScale = 0.02,
  } = params;

  const symmetryOrder = cppn.symmetryOrder;
  const fluidity = cppn.fluidity || 0.5;
  const shapeBottom = cppn.shapeBottom || 0;
  const shapeBlend = cppn.shapeBlend || 0;
  const shapeTwist = cppn.shapeTwist || 0;
  const positions = [];
  const colors = [];
  const indices = [];

  for (let l = 0; l <= layers; l++) {
    const t = l / layers;
    const y = t * height;
    const profileR = atticBaseProfile(t, shaftRadius);
    // Shape fades in from plinth (circular) to shaft shape at top
    const shapeFade = Math.min(1, t * 2.5); // Fully polygonal by t=0.4
    const twistAngle = (t * 0.08 - 0.5) * shapeTwist * Math.PI * 2; // Match shaft bottom twist

    for (let s = 0; s <= segments; s++) {
      const theta = (s / segments) * Math.PI * 2;

      // Subtle CPPN displacement for organic feel
      const inputs = buildCPPNInputs(theta, t * 2 - 1, symmetryOrder, fluidity, 1);
      const output = evaluateCPPN(cppn, inputs);
      const displacement = output[0] * displacementScale * (1 - Math.abs(t - 0.5) * 0.5);
      // Apply polygonal cross-section (uses shapeBottom to match shaft base)
      const polyR = polygonRadius(theta, shapeBottom, shapeBlend * shapeFade, twistAngle);
      const r = (profileR + displacement) * polyR;

      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);

      // Palette-driven colors
      const rgb = paletteColor(cppn.colorPalette || 0, output[1], output[2], output[3], cppn.hueOffset || 0);
      colors.push(rgb.r, rgb.g, rgb.b);
    }
  }

  // Build side faces
  const vertsPerRing = segments + 1;
  for (let l = 0; l < layers; l++) {
    for (let s = 0; s < segments; s++) {
      const current = l * vertsPerRing + s;
      const next = current + 1;
      const above = (l + 1) * vertsPerRing + s;
      const aboveNext = above + 1;
      indices.push(current, next, above);
      indices.push(next, aboveNext, above);
    }
  }

  // Bottom cap (plinth bottom face)
  const bottomCenterIdx = positions.length / 3;
  positions.push(0, 0, 0);
  colors.push(0.7, 0.7, 0.7);
  for (let s = 0; s < segments; s++) {
    indices.push(bottomCenterIdx, s + 1, s);
  }

  // Top cap
  const topCenterIdx = positions.length / 3;
  const topRingStart = layers * vertsPerRing;
  positions.push(0, height, 0);
  colors.push(0.7, 0.7, 0.7);
  for (let s = 0; s < segments; s++) {
    indices.push(topCenterIdx, topRingStart + s, topRingStart + s + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, height };
};

/**
 * Generate an astragal ring — the small convex molding between shaft and capital.
 * A torus-like ring that creates a refined visual break.
 */
export const generateAstragal = (cppn, params = {}) => {
  const {
    shaftRadius = 0.55,
    ringHeight = 0.12,
    segments = 64,
    layers = 10,
    displacementScale = 0.01,
  } = params;

  const symmetryOrder = cppn.symmetryOrder;
  const fluidity = cppn.fluidity || 0.5;
  const shapeTop = cppn.shapeTop || 0;
  const shapeBlend = cppn.shapeBlend || 0;
  const shapeTwist = cppn.shapeTwist || 0;
  const positions = [];
  const colors = [];
  const indices = [];

  // Astragal profile: small convex bead + fillet
  const astragalProfile = (t) => {
    // t=0: shaft radius, t=0.5: peak, t=1: slightly narrower (transition to capital)
    const bead = Math.sqrt(Math.max(0, 1 - Math.pow(t * 2 - 1, 2)));
    const beadRadius = shaftRadius * 0.08;
    return shaftRadius * 0.95 + bead * beadRadius;
  };

  // Twist at the top of the shaft
  const topTwist = 0.5 * shapeTwist * Math.PI * 2;

  for (let l = 0; l <= layers; l++) {
    const t = l / layers;
    const y = t * ringHeight;
    const profileR = astragalProfile(t);

    for (let s = 0; s <= segments; s++) {
      const theta = (s / segments) * Math.PI * 2;

      const inputs = buildCPPNInputs(theta, 0.85 + t * 0.1, symmetryOrder, fluidity, 1);
      const output = evaluateCPPN(cppn, inputs);
      const displacement = output[0] * displacementScale;
      // Apply polygonal cross-section matching the shaft top (shapeTop)
      const polyR = polygonRadius(theta, shapeTop, shapeBlend, topTwist);
      const r = (profileR + displacement) * polyR;

      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);

      const rgb = paletteColor(cppn.colorPalette || 0, output[1], output[2], output[3], cppn.hueOffset || 0);
      colors.push(rgb.r, rgb.g, rgb.b);
    }
  }

  const vertsPerRing = segments + 1;
  for (let l = 0; l < layers; l++) {
    for (let s = 0; s < segments; s++) {
      const current = l * vertsPerRing + s;
      const next = current + 1;
      const above = (l + 1) * vertsPerRing + s;
      const aboveNext = above + 1;
      indices.push(current, next, above);
      indices.push(next, aboveNext, above);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, height: ringHeight };
};
