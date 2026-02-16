import {
  allActivations,
  smoothNames,
  geometricNames,
  compositeNames,
  organicNames,
  architecturalNames,
  detailNames,
} from './activations.js';

// Create a random CPPN network
// Outputs: [displacement, hue, saturation, value, protrusion, ornamentFreq]
export const createRandomCPPN = (config = {}) => {
  const {
    inputSize = 24, // Expanded to support richer multi-scale inputs
    outputSize = 6, // displacement, hue, sat, val, protrusion, ornamentFreq
    hiddenLayers = [32, 28, 24, 20, 16, 14, 12], // 7 layers, 32-wide for maximum intricacy
    geometricBias = 0.5,
    fluidity = 0.5, // Controls organic vs geometric balance
  } = config;

  const layers = [];
  let prevSize = inputSize;

  // Helper to pick activation with fluidity control
  // Detail activations add intricate multi-frequency patterns
  const pickActivation = () => {
    const r = Math.random();
    
    if (fluidity > 0.6) {
      // High fluidity: prefer organic and smooth activations
      if (r < 0.25) return organicNames[Math.floor(Math.random() * organicNames.length)];
      if (r < 0.45) return smoothNames[Math.floor(Math.random() * smoothNames.length)];
      if (r < 0.60) return detailNames[Math.floor(Math.random() * detailNames.length)];
      if (r < 0.75) return compositeNames[Math.floor(Math.random() * compositeNames.length)];
      if (r < 0.85) return architecturalNames[Math.floor(Math.random() * architecturalNames.length)];
      return geometricNames[Math.floor(Math.random() * geometricNames.length)];
    } else if (fluidity < 0.4) {
      // Low fluidity: prefer geometric and detail activations
      if (r < 0.25) return geometricNames[Math.floor(Math.random() * geometricNames.length)];
      if (r < 0.45) return detailNames[Math.floor(Math.random() * detailNames.length)];
      if (r < 0.60) return compositeNames[Math.floor(Math.random() * compositeNames.length)];
      if (r < 0.75) return smoothNames[Math.floor(Math.random() * smoothNames.length)];
      if (r < 0.85) return architecturalNames[Math.floor(Math.random() * architecturalNames.length)];
      return organicNames[Math.floor(Math.random() * organicNames.length)];
    } else {
      // Balanced: mixed selection with detail activations prominent
      if (r < 0.20) return detailNames[Math.floor(Math.random() * detailNames.length)];
      if (r < 0.35) return geometricNames[Math.floor(Math.random() * geometricNames.length)];
      if (r < 0.50) return organicNames[Math.floor(Math.random() * organicNames.length)];
      if (r < 0.65) return compositeNames[Math.floor(Math.random() * compositeNames.length)];
      if (r < 0.75) return smoothNames[Math.floor(Math.random() * smoothNames.length)];
      if (r < 0.82) return architecturalNames[Math.floor(Math.random() * architecturalNames.length)];
      return detailNames[Math.floor(Math.random() * detailNames.length)];
    }
  };

  // Hidden layers
  for (const size of hiddenLayers) {
    const layer = {
      weights: [],
      biases: [],
      activations: [],
    };

    for (let i = 0; i < size; i++) {
      const neuronWeights = [];
      for (let j = 0; j < prevSize; j++) {
        // Denser connections (90%) for more complex patterns
        const isConnected = Math.random() > 0.10;
        neuronWeights.push(isConnected ? (Math.random() - 0.5) * 3.0 : 0);
      }
      layer.weights.push(neuronWeights);
      layer.biases.push((Math.random() - 0.5) * 0.5);
      layer.activations.push(pickActivation());
    }

    layers.push(layer);
    prevSize = size;
  }

  // Output layer
  const outputLayer = {
    weights: [],
    biases: [],
    activations: [],
  };

  // Output activations:
  // 0: displacement (tanh for -1 to 1)
  // 1: hue (sigmoid for 0 to 1)
  // 2: saturation (sigmoid for 0 to 1)
  // 3: value (sigmoid for 0 to 1)
  // 4: protrusion (tanh for -1 to 1 - both inward and outward ornaments)
  // 5: ornamentFreq (tanh for -1 to 1 - density and direction of detail)
  const outputActivations = ['tanh', 'sigmoid', 'sigmoid', 'sigmoid', 'tanh', 'tanh'];

  for (let i = 0; i < outputSize; i++) {
    const neuronWeights = [];
    for (let j = 0; j < prevSize; j++) {
      neuronWeights.push((Math.random() - 0.5) * 2);
    }
    outputLayer.weights.push(neuronWeights);
    outputLayer.biases.push(0);
    outputLayer.activations.push(outputActivations[i] || 'sigmoid');
  }

  layers.push(outputLayer);

  return {
    layers,
    id: Math.random().toString(36).substr(2, 9),
    symmetryOrder: Math.floor(Math.random() * 12) + 4,
    geometricBias,
    fluidity,
    hueOffset: Math.random(),
    colorPalette: Math.floor(Math.random() * COLOR_PALETTES.length), // Curated color palette index
    // Capital-specific evolvable parameters
    capitalProfile: Math.random(), // 0-1: selects profile curve (bell→cushion→flare→gothic→moorish→perpendicular→artNouveau→chalice→cylinder)
    capitalStyle: Math.random(), // 0-1: classical(0) → gothic(0.5) → ornate(1) — controls tracery depth, crocket sharpness
    protrusionCount: Math.floor(Math.random() * 4) + 1, // 1-4 protrusions per symmetry sector
    // Shaft profile
    entasisStrength: 0.3 + Math.random() * 0.6, // 0.3–0.9: how pronounced the entasis curve is
    // Recursive folding — fractal self-similar detail
    foldDepth: 1 + Math.floor(Math.random() * 5), // 1-5: recursive fold levels (always on)
    foldScale: 0.35 + Math.random() * 0.4, // 0.35–0.75: amplitude decay per fold level
    // Cross-section shape — per-zone polygonal profiles
    shapeBottom: [0, 3, 4, 5, 6, 8, 10, 12][Math.floor(Math.random() * 8)], // base cross-section (0=circle)
    shapeMid: [0, 3, 4, 5, 6, 8, 10, 12][Math.floor(Math.random() * 8)], // middle cross-section
    shapeTop: [0, 3, 4, 5, 6, 8, 10, 12][Math.floor(Math.random() * 8)], // top cross-section
    shapeBlend: 0.2 + Math.random() * 0.8, // 0.2-1.0: how strongly polygonal (always at least a hint)
    shapeTwist: Math.random() * 1.5, // 0-1.5: dramatic twist rotation over height
  };
};

// ─── CURATED COLOR PALETTES ──────────────────────────────────────────────────
// Each palette constrains the CPPN's color outputs to a cohesive, tasteful range.
// The CPPN still drives spatial variation, but colors stay within the palette.

export const COLOR_PALETTES = [
  { name: 'obsidianGold',   hueCenter: 0.09,  hueRange: 0.08,  satMin: 0.45, satMax: 0.98, valMin: 0.10, valMax: 0.90 },
  { name: 'deepOcean',      hueCenter: 0.53,  hueRange: 0.08,  satMin: 0.50, satMax: 0.98, valMin: 0.10, valMax: 0.88 },
  { name: 'amethyst',       hueCenter: 0.78,  hueRange: 0.10,  satMin: 0.40, satMax: 0.95, valMin: 0.12, valMax: 0.90 },
  { name: 'verdantBronze',  hueCenter: 0.35,  hueRange: 0.12,  satMin: 0.35, satMax: 0.92, valMin: 0.10, valMax: 0.85 },
  { name: 'cosmicNebula',   hueCenter: 0.74,  hueRange: 0.14,  satMin: 0.45, satMax: 0.98, valMin: 0.10, valMax: 0.92 },
  { name: 'volcanic',       hueCenter: 0.02,  hueRange: 0.07,  satMin: 0.55, satMax: 0.98, valMin: 0.08, valMax: 0.90 },
  { name: 'arcticPrism',    hueCenter: 0.58,  hueRange: 0.10,  satMin: 0.20, satMax: 0.75, valMin: 0.35, valMax: 0.98 },
  { name: 'jadeTemple',     hueCenter: 0.38,  hueRange: 0.08,  satMin: 0.45, satMax: 0.95, valMin: 0.12, valMax: 0.88 },
  { name: 'rustIvory',      hueCenter: 0.06,  hueRange: 0.10,  satMin: 0.25, satMax: 0.80, valMin: 0.20, valMax: 0.95 },
  { name: 'voidCrystal',    hueCenter: 0.72,  hueRange: 0.12,  satMin: 0.55, satMax: 0.98, valMin: 0.08, valMax: 0.85 },
  { name: 'bloodMoon',      hueCenter: 0.98,  hueRange: 0.06,  satMin: 0.60, satMax: 0.98, valMin: 0.08, valMax: 0.88 },
  { name: 'bioluminescent', hueCenter: 0.45,  hueRange: 0.18,  satMin: 0.65, satMax: 0.98, valMin: 0.08, valMax: 0.95 },
];

/**
 * Map CPPN color outputs through a curated palette.
 * The CPPN's raw outputs (0-1) are remapped into the palette's constrained ranges,
 * preserving spatial patterns while ensuring tasteful, cohesive colors.
 *
 * @param {number} paletteIdx - Index into COLOR_PALETTES
 * @param {number} hueOut - CPPN hue output [0,1]
 * @param {number} satOut - CPPN saturation output [0,1]
 * @param {number} valOut - CPPN value output [0,1]
 * @param {number} hueOffset - Additional hue shift
 * @param {number} hueTint - Per-zone tint
 * @param {number} satBoost - Saturation multiplier boost
 * @returns {{ r: number, g: number, b: number }}
 */
export const paletteColor = (paletteIdx, hueOut, satOut, valOut, hueOffset = 0, hueTint = 0, satBoost = 0) => {
  const p = COLOR_PALETTES[((paletteIdx | 0) % COLOR_PALETTES.length + COLOR_PALETTES.length) % COLOR_PALETTES.length];
  const hue = ((p.hueCenter + (hueOut - 0.5) * p.hueRange + hueOffset * 0.15 + hueTint) % 1 + 1) % 1;
  let sat = p.satMin + satOut * (p.satMax - p.satMin);
  sat = Math.min(1, sat * (1 + satBoost));
  let val = p.valMin + valOut * (p.valMax - p.valMin);
  // Inner glow: high saturation pushes brightness up, creating luminous effect
  const glowLift = sat * sat * 0.25;
  val = Math.min(1, val + glowLift);
  return hsvToRgb(hue, sat, val);
};

// Convert HSV to RGB (all values 0-1)
export const hsvToRgb = (h, s, v) => {
  let r, g, b;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  return { r, g, b };
};

// Forward pass through CPPN
export const evaluateCPPN = (cppn, inputs) => {
  let current = inputs;

  for (const layer of cppn.layers) {
    const next = [];

    for (let i = 0; i < layer.weights.length; i++) {
      let sum = layer.biases[i];
      for (let j = 0; j < current.length; j++) {
        sum += current[j] * (layer.weights[i][j] || 0);
      }
      const activation = allActivations[layer.activations[i]] || allActivations.identity;
      next.push(activation(sum));
    }

    current = next;
  }

  return current;
};
