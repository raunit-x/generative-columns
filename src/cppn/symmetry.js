/**
 * Polygonal cross-section radius multiplier.
 * Transforms a circular profile into an N-sided polygon with controllable blend.
 *
 * @param {number} theta - Angle in radians
 * @param {number} n - Number of sides (3=triangle, 4=square, 6=hex, 8=octagon...)
 * @param {number} strength - Blend from circle(0) to full polygon(1)
 * @param {number} rotation - Rotation offset in radians
 * @returns {number} Radius multiplier (>= cos(PI/n) at full strength)
 */
export const polygonRadius = (theta, n, strength, rotation = 0) => {
  if (n <= 2 || strength <= 0) return 1;
  const adjustedTheta = theta + rotation;
  const sector = (Math.PI * 2) / n;
  const halfSector = sector / 2;
  // Angle within the current sector, measured from sector center
  const withinSector = ((adjustedTheta % sector) + sector) % sector;
  const fromCenter = Math.abs(withinSector - halfSector);
  // Exact regular polygon: r = cos(pi/n) / cos(angle_from_center)
  const cosHalf = Math.cos(Math.PI / n);
  const cosAngle = Math.cos(fromCenter);
  // Avoid division issues at sector edges
  const polygonR = cosAngle > 0.001 ? cosHalf / cosAngle : cosHalf;
  // Blend between circle (1.0) and polygon
  return 1 + (polygonR - 1) * strength;
};

/**
 * Blended polygon radius — interpolates cross-section shape along column height.
 * At t=0 uses nBottom, at t=0.5 uses nMid, at t=1 uses nTop, with smooth blending.
 *
 * @param {number} theta - Angle in radians
 * @param {number} nBottom - Polygon sides at base (0=circle)
 * @param {number} nMid - Polygon sides at middle (0=circle)
 * @param {number} nTop - Polygon sides at top (0=circle)
 * @param {number} t - Normalized height [0=bottom, 1=top]
 * @param {number} strength - Blend from circle(0) to full polygon(1)
 * @param {number} twist - Twist amount (full turns over height)
 * @returns {number} Radius multiplier
 */
export const blendedPolygonRadius = (theta, nBottom, nMid, nTop, t, strength, twist) => {
  if (strength <= 0) return 1;
  const twistAngle = (t - 0.5) * twist * Math.PI * 2;
  // Determine which two shapes to blend and the blend factor
  let nA, nB, blend;
  if (t < 0.33) {
    nA = nBottom;
    nB = nMid;
    blend = t / 0.33;
  } else if (t < 0.67) {
    nA = nMid;
    nB = nMid;
    blend = 0;
  } else {
    nA = nMid;
    nB = nTop;
    blend = (t - 0.67) / 0.33;
  }
  // Smooth the blend with hermite interpolation
  blend = blend * blend * (3 - 2 * blend);
  const rA = polygonRadius(theta, nA, strength, twistAngle);
  const rB = polygonRadius(theta, nB, strength, twistAngle);
  return rA + (rB - rA) * blend;
};

// Fold angle to create n-fold radial symmetry
export const foldAngle = (theta, symmetryOrder) => {
  if (symmetryOrder <= 1) return theta;
  const sector = (Math.PI * 2) / symmetryOrder;
  let folded = ((theta % sector) + sector) % sector;
  // Mirror within sector for cleaner symmetry
  if (folded > sector / 2) {
    folded = sector - folded;
  }
  // Normalize to [-1, 1] range
  return (folded / (sector / 2)) * 2 - 1;
};

// Create symmetric theta encoding
export const encodeSymmetricTheta = (theta, symmetryOrder) => {
  const folded = foldAngle(theta, symmetryOrder);
  return {
    thetaFolded: folded,
    thetaSin: Math.sin(folded * Math.PI),
    thetaCos: Math.cos(folded * Math.PI),
    // Higher harmonics within the folded space
    thetaSin2: Math.sin(folded * Math.PI * 2),
    thetaCos2: Math.cos(folded * Math.PI * 2),
  };
};

// Enhanced encoding with more harmonics and soft variation
export const encodeRichTheta = (theta, symmetryOrder, fluidity = 0.5) => {
  const base = encodeSymmetricTheta(theta, symmetryOrder);
  
  // Sector information for subtle per-sector variation
  const sector = Math.floor((theta / (Math.PI * 2)) * symmetryOrder);
  const sectorPhase = (sector / symmetryOrder) * Math.PI * 2;
  
  // Higher harmonics for finer detail
  const folded = base.thetaFolded;
  
  return {
    ...base,
    // Third harmonic
    thetaSin3: Math.sin(folded * Math.PI * 3),
    thetaCos3: Math.cos(folded * Math.PI * 3),
    // Fourth harmonic for lattice-scale detail
    thetaSin4: Math.sin(folded * Math.PI * 4),
    thetaCos4: Math.cos(folded * Math.PI * 4),
    // Sector variation removed — was breaking n-fold symmetry
    sectorVar: 0,
    // Phase-shifted harmonics for organic feel
    thetaPhase: Math.sin(folded * Math.PI + 0.5),
  };
};

/**
 * Recursive coordinate folding — creates fractal self-similar structure.
 *
 * Each fold level takes (theta, height) and:
 *   1. Folds theta into progressively smaller sub-sectors (doubling symmetry)
 *   2. Folds height through absolute-value reflection (creating mirror planes)
 *   3. Applies a phase rotation so each level explores different CPPN regions
 *
 * Returns accumulated displacement from all fold levels, to be added on top
 * of the base CPPN displacement.
 *
 * @param {object} cppn - The CPPN network
 * @param {function} evaluateFn - The CPPN evaluation function
 * @param {function} buildInputsFn - The input builder function
 * @param {number} theta - Raw angle in radians
 * @param {number} heightNorm - Normalized height [-1, 1]
 * @param {number} symmetryOrder - Base symmetry order
 * @param {number} fluidity - Fluidity parameter
 * @param {number} foldDepth - Number of recursive folds (1-4)
 * @param {number} foldScale - Amplitude decay per fold level (0.3-0.7)
 * @param {number} baseAmplitude - Starting amplitude for fold displacement
 * @returns {{ displacement: number, protrusion: number, ornament: number }}
 */
export const recursiveFold = (cppn, evaluateFn, buildInputsFn, theta, heightNorm, symmetryOrder, fluidity, foldDepth, foldScale, baseAmplitude) => {
  let totalDisp = 0;
  let totalProtrusion = 0;
  let totalOrnament = 0;

  let fTheta = theta;
  let fHeight = heightNorm;

  for (let d = 0; d < foldDepth; d++) {
    const amp = baseAmplitude * Math.pow(foldScale, d);

    // Progressive sub-sector folding: double the symmetry at each level
    // This creates patterns-within-patterns
    const foldSymmetry = symmetryOrder * Math.pow(2, d + 1);
    const sector = (Math.PI * 2) / foldSymmetry;
    // Fold theta into sub-sector and mirror
    let folded = ((fTheta % sector) + sector) % sector;
    if (folded > sector / 2) folded = sector - folded;
    // Normalize to [-1, 1] and scale
    const foldedNorm = (folded / (sector / 2)) * 2 - 1;

    // Fold height through abs-reflection: creates horizontal mirror planes
    fHeight = Math.abs(fHeight * 1.8) - 0.8;
    // Clamp to [-1, 1]
    fHeight = Math.max(-1, Math.min(1, fHeight));

    // Phase rotation: each fold level explores a different region of CPPN space
    const phaseShift = (d + 1) * 0.618033988 * Math.PI * 2; // golden ratio rotation
    const rotatedTheta = fTheta + phaseShift;

    // Evaluate CPPN at folded coordinates with increasing frequency
    const foldFreq = Math.pow(2, d + 1);
    const inputs = buildInputsFn(rotatedTheta, fHeight, foldSymmetry, fluidity, foldFreq);
    const output = evaluateFn(cppn, inputs);

    // Apply iterative displacement folding to the output (creates sharp ridges)
    let disp = output[0];
    // Abs-fold the displacement value: d → 1 - 2*|d| creates sharp V-shaped ridges
    for (let f = 0; f <= d; f++) {
      disp = 1 - 2 * Math.abs(disp);
    }

    totalDisp += disp * amp;
    totalProtrusion += (output[4] || 0) * amp * 0.5;
    totalOrnament += (output[5] || 0) * amp * 0.5;

    // Update theta for next fold level — warp by current displacement
    fTheta = fTheta + disp * 0.3;
  }

  return { displacement: totalDisp, protrusion: totalProtrusion, ornament: totalOrnament };
};

/**
 * Build the 24-element CPPN input vector at a given frequency scale.
 * Used by column shaft, capital, and slab geometry generators.
 * 
 * At frequency=1 (default), produces base-scale features.
 * At frequency=2, all periodic inputs oscillate 2x faster → finer detail.
 * At frequency=4, 4x faster → lattice/grid-scale detail.
 * 
 * @param {number} theta - Raw angle in radians [0, 2π]
 * @param {number} heightNorm - Normalized height [-1, 1]
 * @param {number} symmetryOrder - N-fold symmetry
 * @param {number} fluidity - Organic vs geometric balance [0, 1]
 * @param {number} frequency - Frequency scale for multi-octave (1, 2, 4, 8...)
 * @param {number|null} radialParam - Optional radial parameter (for slabs/capitals, replaces h² term)
 * @returns {number[]} 24-element input vector
 */
export const buildCPPNInputs = (theta, heightNorm, symmetryOrder, fluidity, frequency = 1, radialParam = null) => {
  const sym = encodeRichTheta(theta, symmetryOrder, fluidity);
  
  // Scale folded angle and height by frequency for multi-octave detail
  const f = sym.thetaFolded * frequency;
  const h = heightNorm * frequency;
  
  // Input[7]: either explicit radial parameter or height squared
  const input7 = radialParam !== null ? radialParam * radialParam : h * h;
  
  return [
    // Symmetric angular encoding [0-3]
    Math.sin(f * Math.PI),
    Math.cos(f * Math.PI),
    Math.sin(f * Math.PI * 2),
    Math.cos(f * Math.PI * 2),
    
    // Height variations [4-7]
    h,
    Math.sin(h * Math.PI),
    Math.cos(h * Math.PI * 0.5),
    input7,
    
    // Higher angular harmonics [8-11]
    Math.sin(f * Math.PI * 3),
    Math.cos(f * Math.PI * 3),
    Math.sin(f * Math.PI * 4),
    Math.cos(f * Math.PI * 4),
    
    // Height-angle interactions for diagonal/lattice patterns [12-15]
    Math.sin(f * Math.PI + h * Math.PI),
    Math.cos(f * Math.PI * 2 + h * Math.PI * 1.5),
    Math.sin(f * Math.PI * 3 + h * Math.PI * 2),
    Math.cos(f * Math.PI * 2 - h * Math.PI * 2),
    
    // Higher height harmonics [16-17]
    Math.sin(h * Math.PI * 2),
    Math.cos(h * Math.PI * 2),
    
    // Cross-frequency products [18-19]
    Math.sin(h * Math.PI * 2) * Math.sin(f * Math.PI),
    Math.sin(f * Math.PI * 5) * Math.cos(h * Math.PI),
    
    // Soft sector variation + phase [20-21]
    sym.sectorVar,
    Math.sin(f * Math.PI + 0.5),
    
    // Additional lattice cross-term [22]
    Math.cos(f * Math.PI * 3) * Math.sin(h * Math.PI * 3),
    
    // Bias [23]
    1.0,
  ];
};
