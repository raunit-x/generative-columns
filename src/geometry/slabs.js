import * as THREE from 'three';
import { evaluateCPPN, paletteColor } from '../cppn/network.js';
import { buildCPPNInputs } from '../cppn/symmetry.js';

// Create a rectangular slab geometry (legacy)
export const createSlabGeometry = (width, depth, thickness) => {
  return new THREE.BoxGeometry(width, thickness, depth);
};

// Generate an organic slab with CPPN-controlled radius and height variations
export const generateOrganicSlab = (cppn, params = {}) => {
  const {
    baseRadius = 1.2,
    thickness = 0.2,
    segments = 48,
    rings = 8,
    displacementScale = 0.3,
    heightDisplacementScale = 0.1,
    heightNorm = -1.0,
    isCapital = false,
  } = params;

  const positions = [];
  const colors = [];
  const indices = [];
  const symmetryOrder = cppn.symmetryOrder;
  const fluidity = cppn.fluidity || 0.5;

  // Helper to get CPPN output at a point — uses shared 24-input builder
  const queryCPPN = (theta, radialNorm) => {
    const inputs = buildCPPNInputs(theta, heightNorm, symmetryOrder, fluidity, 1, radialNorm);
    return evaluateCPPN(cppn, inputs);
  };

  // Generate top surface vertices
  const centerOutput = queryCPPN(0, 0);
  const centerHeightOffset = centerOutput[0] * heightDisplacementScale;
  const topY = thickness / 2 + centerHeightOffset;
  positions.push(0, topY, 0);
  
  const centerColor = paletteColor(cppn.colorPalette || 0, centerOutput[1], centerOutput[2], centerOutput[3], cppn.hueOffset || 0);
  colors.push(centerColor.r, centerColor.g, centerColor.b);

  // Generate rings from inner to outer
  for (let ring = 1; ring <= rings; ring++) {
    const ringNorm = ring / rings;
    
    for (let seg = 0; seg <= segments; seg++) {
      const theta = (seg / segments) * Math.PI * 2;
      
      const output = queryCPPN(theta, ringNorm);
      
      const edgeDisplacement = output[0] * displacementScale;
      const radiusDisplacement = ringNorm * edgeDisplacement;
      const r = baseRadius * ringNorm + radiusDisplacement;
      
      const heightOffset = output[0] * heightDisplacementScale * ringNorm;
      const y = thickness / 2 + heightOffset;
      
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions.push(x, y, z);
      
      const rgb = paletteColor(cppn.colorPalette || 0, output[1], output[2], output[3], cppn.hueOffset || 0);
      colors.push(rgb.r, rgb.g, rgb.b);
    }
  }

  const topVertexCount = positions.length / 3;
  const verticesPerRing = segments + 1;

  // Generate bottom surface vertices
  positions.push(0, -thickness / 2, 0);
  colors.push(centerColor.r, centerColor.g, centerColor.b);

  for (let ring = 1; ring <= rings; ring++) {
    const ringNorm = ring / rings;

    for (let seg = 0; seg <= segments; seg++) {
      const theta = (seg / segments) * Math.PI * 2;

      const output = queryCPPN(theta, ringNorm);
      const edgeDisplacement = output[0] * displacementScale;
      const radiusDisplacement = ringNorm * edgeDisplacement;
      const r = baseRadius * ringNorm + radiusDisplacement;

      const y = -thickness / 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions.push(x, y, z);

      const rgb = paletteColor(cppn.colorPalette || 0, output[1], output[2], output[3], cppn.hueOffset || 0);
      colors.push(rgb.r, rgb.g, rgb.b);
    }
  }

  // Build top surface faces
  for (let seg = 0; seg < segments; seg++) {
    const center = 0;
    const ring1Start = 1;
    indices.push(center, ring1Start + seg, ring1Start + seg + 1);
  }

  for (let ring = 1; ring < rings; ring++) {
    const innerRingStart = 1 + (ring - 1) * verticesPerRing;
    const outerRingStart = 1 + ring * verticesPerRing;
    
    for (let seg = 0; seg < segments; seg++) {
      const inner = innerRingStart + seg;
      const innerNext = innerRingStart + seg + 1;
      const outer = outerRingStart + seg;
      const outerNext = outerRingStart + seg + 1;
      
      indices.push(inner, outer, outerNext);
      indices.push(inner, outerNext, innerNext);
    }
  }

  // Build bottom surface faces
  const bottomCenterIdx = topVertexCount;
  for (let seg = 0; seg < segments; seg++) {
    const ring1Start = bottomCenterIdx + 1;
    indices.push(bottomCenterIdx, ring1Start + seg + 1, ring1Start + seg);
  }

  for (let ring = 1; ring < rings; ring++) {
    const innerRingStart = bottomCenterIdx + 1 + (ring - 1) * verticesPerRing;
    const outerRingStart = bottomCenterIdx + 1 + ring * verticesPerRing;
    
    for (let seg = 0; seg < segments; seg++) {
      const inner = innerRingStart + seg;
      const innerNext = innerRingStart + seg + 1;
      const outer = outerRingStart + seg;
      const outerNext = outerRingStart + seg + 1;
      
      indices.push(inner, outerNext, outer);
      indices.push(inner, innerNext, outerNext);
    }
  }

  // Build side faces
  const topOuterRingStart = 1 + (rings - 1) * verticesPerRing;
  const bottomOuterRingStart = bottomCenterIdx + 1 + (rings - 1) * verticesPerRing;

  for (let seg = 0; seg < segments; seg++) {
    const topCurr = topOuterRingStart + seg;
    const topNext = topOuterRingStart + seg + 1;
    const botCurr = bottomOuterRingStart + seg;
    const botNext = bottomOuterRingStart + seg + 1;
    
    indices.push(topCurr, botCurr, botNext);
    indices.push(topCurr, botNext, topNext);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
};

// Legacy functions
export const createBaseSlab = (width, depth, thickness, material) => {
  const geometry = createSlabGeometry(width, depth, thickness);
  const mesh = new THREE.Mesh(geometry, material);
  return { mesh, geometry };
};

export const createCapitalSlab = (width, depth, thickness, material) => {
  const geometry = createSlabGeometry(width, depth, thickness);
  const mesh = new THREE.Mesh(geometry, material);
  return { mesh, geometry };
};

export const calculateSlabDimensions = (baseRadius, height, config = {}) => {
  const {
    widthMultiplier = 2.8,
    depthMultiplier = 2.8,
    thicknessRatio = 0.06,
  } = config;

  return {
    width: baseRadius * widthMultiplier,
    depth: baseRadius * depthMultiplier,
    thickness: height * thicknessRatio,
  };
};
