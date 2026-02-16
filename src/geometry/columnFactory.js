import * as THREE from 'three';
import { generateColumnShaft } from './columnShaft.js';
import { generateOrganicSlab, calculateSlabDimensions } from './slabs.js';
import { generateMultiTierCapital } from './capital.js';
import { generateBaseMolding, generateAstragal } from './baseMolding.js';
import { slabConfig, capitalConfig } from '../constants/config.js';
import { evaluateCPPN } from '../cppn/network.js';
import { buildCPPNInputs } from '../cppn/symmetry.js';

/**
 * Generate a CPPN-sampled normal map texture for micro-detail.
 * Samples the CPPN at high frequency (8x-16x base) over a (theta, height) grid,
 * computes tangent-space normals from displacement derivatives.
 *
 * @param {object} cppn - The CPPN network
 * @param {number} resolution - Texture resolution (e.g., 256, 512)
 * @returns {THREE.DataTexture} Normal map texture
 */
const generateCPPNNormalMap = (cppn, resolution = 256) => {
  const symmetryOrder = cppn.symmetryOrder;
  const fluidity = cppn.fluidity || 0.5;
  const data = new Uint8Array(resolution * resolution * 4);

  // Sample CPPN at very high frequency for micro-texture
  const hiFreq = 16;
  const delta = 1.0 / resolution;

  for (let py = 0; py < resolution; py++) {
    const heightNorm = (py / resolution) * 2 - 1;

    for (let px = 0; px < resolution; px++) {
      const theta = (px / resolution) * Math.PI * 2;

      // Central differences for tangent-space normal
      const inputsC = buildCPPNInputs(theta, heightNorm, symmetryOrder, fluidity, hiFreq);
      const outC = evaluateCPPN(cppn, inputsC);
      const dC = outC[0] || 0;

      const inputsR = buildCPPNInputs(theta + delta * Math.PI * 2, heightNorm, symmetryOrder, fluidity, hiFreq);
      const outR = evaluateCPPN(cppn, inputsR);
      const dR = outR[0] || 0;

      const inputsU = buildCPPNInputs(theta, heightNorm + delta * 2, symmetryOrder, fluidity, hiFreq);
      const outU = evaluateCPPN(cppn, inputsU);
      const dU = outU[0] || 0;

      // Derivatives → tangent-space normal
      const dDx = (dR - dC) * 3.0; // Scale for visible perturbation
      const dDy = (dU - dC) * 3.0;
      // Normal = normalize(-dDx, -dDy, 1)
      const len = Math.sqrt(dDx * dDx + dDy * dDy + 1);
      const nx = -dDx / len;
      const ny = -dDy / len;
      const nz = 1 / len;

      const idx = (py * resolution + px) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, resolution, resolution, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
};

// Create a complete column with classical base molding, shaft, astragal, and capital
export const createColumnMeshGroup = (cppn, params = {}) => {
  const {
    layers = 80,
    vertices = 64,
    baseRadius = 0.55,
    height = 7,
    displacementScale = 0.18,
    slabSegments = 48,
    slabRings = 6,
    useMultiTierCapital = true,
    octaves = 4,
    persistence = 0.55,
    lacunarity = 2.0,
    entasisStrength = 0.6,
    shaftMaterial,
    slabMaterial,
  } = params;

  const capConfig = capitalConfig || {
    heightRatio: 0.12,
    layersPerTier: 12,
    segments: 64,
    rings: 6,
  };

  const group = new THREE.Group();
  const geometries = [];

  // --- 1. Classical base molding (plinth + torus + scotia + torus) ---
  const baseMoldingHeight = height * 0.08;
  const baseMolding = generateBaseMolding(cppn, {
    shaftRadius: baseRadius,
    height: baseMoldingHeight,
    segments: slabSegments,
    layers: 20,
    displacementScale: displacementScale * 0.15,
  });
  geometries.push(baseMolding.geometry);
  const baseMoldingMesh = new THREE.Mesh(baseMolding.geometry, slabMaterial);
  baseMoldingMesh.position.y = -height / 2 - baseMoldingHeight;
  group.add(baseMoldingMesh);

  // --- 2. Column shaft with entasis and fluting ---
  // Blend preset entasis with the CPPN's evolvable entasis parameter
  const effectiveEntasis = cppn.entasisStrength != null
    ? (entasisStrength + cppn.entasisStrength) / 2
    : entasisStrength;
  const shaftGeometry = generateColumnShaft(cppn, {
    layers,
    vertices,
    baseRadius,
    height,
    displacementScale,
    octaves,
    persistence,
    lacunarity,
    entasisStrength: effectiveEntasis,
  });
  geometries.push(shaftGeometry);
  const shaftMesh = new THREE.Mesh(shaftGeometry, shaftMaterial);

  // Generate and apply CPPN normal map for micro-texture detail
  const normalMap = generateCPPNNormalMap(cppn, 256);
  if (shaftMaterial.normalMap) shaftMaterial.normalMap.dispose();
  shaftMaterial.normalMap = normalMap;
  shaftMaterial.normalScale = new THREE.Vector2(0.4, 0.4);
  shaftMaterial.needsUpdate = true;

  group.add(shaftMesh);

  // --- 3. Astragal ring (bead molding between shaft and capital) ---
  const astragal = generateAstragal(cppn, {
    shaftRadius: baseRadius * 0.85, // Slightly narrower at top due to taper
    ringHeight: height * 0.02,
    segments: slabSegments,
    layers: 8,
    displacementScale: displacementScale * 0.1,
  });
  geometries.push(astragal.geometry);
  const astragalMesh = new THREE.Mesh(astragal.geometry, slabMaterial);
  astragalMesh.position.y = height / 2;
  group.add(astragalMesh);

  // --- 4. Capital ---
  let capitalHeight = 0;

  if (useMultiTierCapital) {
    const capitalResult = generateMultiTierCapital(cppn, {
      baseRadius: baseRadius * 0.95,
      height: height * capConfig.heightRatio,
      segments: capConfig.segments || slabSegments,
      layersPerTier: capConfig.layersPerTier || 12,
      rings: capConfig.rings || slabRings,
      displacementScale: displacementScale * 1.2,
      octaves,
      persistence,
      lacunarity,
    });

    geometries.push(capitalResult.geometry);
    capitalHeight = capitalResult.totalHeight;

    const capitalMesh = new THREE.Mesh(capitalResult.geometry, slabMaterial);
    capitalMesh.position.y = height / 2 + astragal.height;
    group.add(capitalMesh);
  } else {
    const slabDims = calculateSlabDimensions(baseRadius, height, slabConfig);
    const capitalGeometry = generateOrganicSlab(cppn, {
      baseRadius: slabDims.width / 2,
      thickness: slabDims.thickness,
      segments: slabSegments,
      rings: slabRings,
      displacementScale: displacementScale * 0.6,
      heightDisplacementScale: slabDims.thickness * 0.2,
      heightNorm: 1.0,
      isCapital: true,
    });
    geometries.push(capitalGeometry);
    capitalHeight = slabDims.thickness;

    const capitalMesh = new THREE.Mesh(capitalGeometry, slabMaterial);
    capitalMesh.position.y = height / 2 + astragal.height + slabDims.thickness / 2;
    group.add(capitalMesh);
  }

  // Center the group based on bounding box
  const box = new THREE.Box3().setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());
  group.position.sub(center);

  return {
    group,
    geometries,
    slabThickness: baseMoldingHeight,
    capitalHeight,
    height,
  };
};

// Dispose all geometries in a column group
export const disposeColumnGroup = (geometries) => {
  geometries.forEach((geometry) => {
    if (geometry && geometry.dispose) {
      geometry.dispose();
    }
  });
};

// Create materials for column rendering
export const createColumnMaterials = (colors = {}) => {
  const {
    shaftColor = 0xffffff,
    slabColor = 0xffffff,
    roughness = 0.65,
    metalness = 0.08,
  } = colors;

  const shaftMaterial = new THREE.MeshStandardMaterial({
    color: shaftColor,
    roughness,
    metalness,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  const slabMaterial = new THREE.MeshStandardMaterial({
    color: slabColor,
    roughness: roughness - 0.05,
    metalness: metalness + 0.02,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  return { shaftMaterial, slabMaterial };
};

// Dispose materials and their textures
export const disposeMaterials = (materials) => {
  Object.values(materials).forEach((material) => {
    if (material) {
      if (material.normalMap) material.normalMap.dispose();
      if (material.dispose) material.dispose();
    }
  });
};
