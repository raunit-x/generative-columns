// Smooth activation functions
export const smoothActivations = {
  sin: (x) => Math.sin(x * Math.PI),
  cos: (x) => Math.cos(x * Math.PI),
  tanh: (x) => Math.tanh(x),
  gaussian: (x) => Math.exp(-x * x * 2),
  sigmoid: (x) => 1 / (1 + Math.exp(-x)),
  identity: (x) => x,
  softabs: (x) => Math.sqrt(x * x + 0.01),
};

// Geometric activation functions
export const geometricActivations = {
  fract: (x) => x - Math.floor(x),
  sawtooth: (x) => 2 * (x - Math.floor(x + 0.5)),
  triangle: (x) => Math.abs(2 * (x - Math.floor(x + 0.5))),
  abs: (x) => Math.abs(x),
  square: (x) => x * x * Math.sign(x),
  step: (x) => x > 0 ? 1 : -1,
  quantize4: (x) => Math.round(x * 4) / 4,
  quantize8: (x) => Math.round(x * 8) / 8,
  clampSharp: (x) => Math.max(-1, Math.min(1, x * 2)),
  ring: (x) => Math.sin(Math.abs(x) * Math.PI * 4),
  ripple: (x) => Math.sin(x * x * Math.PI * 2),
  cubic: (x) => x * x * x,
  smoothstep: (x) => {
    const t = Math.max(0, Math.min(1, (x + 1) / 2));
    return t * t * (3 - 2 * t) * 2 - 1;
  },
};

// Composite operations
export const compositeActivations = {
  crease: (x) => 1 - Math.abs(x),
  petal: (x) => Math.max(0, Math.cos(x * Math.PI)),
  arch: (x) => Math.max(0, 1 - Math.abs(x)) ** 2,
  teeth: (x) => Math.abs(Math.sin(x * Math.PI * 4)) > 0.5 ? 1 : -1,
  spiral: (x) => Math.sin(x * Math.PI + Math.abs(x) * Math.PI),
};

// Organic/flowing activations for fluid shapes
export const organicActivations = {
  turbulence: (x) => Math.abs(Math.sin(x * Math.PI * 2)) * Math.abs(Math.cos(x * Math.PI * 1.3)),
  dampedWave: (x) => Math.sin(x * Math.PI * 3) * Math.exp(-Math.abs(x) * 0.5),
  bulge: (x) => 1 / (1 + x * x * 2),
  flow: (x) => Math.sin(x * Math.PI) * (1 + 0.3 * Math.sin(x * Math.PI * 2.7)),
  pseudoNoise: (x) => Math.sin(x * 6.283) * 0.5 + Math.sin(x * 13.2) * 0.25 + Math.sin(x * 27) * 0.125,
  softThreshold: (x) => Math.tanh(x * 3) * 0.5 + 0.5,
  interference: (x) => Math.sin(x * Math.PI) * Math.sin(x * Math.PI * 1.618),
  swirl: (x) => Math.sin(x * Math.PI + Math.sin(x * Math.PI * 0.5) * 2),
  pulse: (x) => Math.sin(x * Math.PI) * (0.8 + 0.2 * Math.cos(x * Math.PI * 3)),
  undulate: (x) => Math.sin(x * Math.PI * (1 + 0.5 * Math.sin(x))),
  bloom: (x) => Math.max(0, Math.cos(x * Math.PI * 0.5)) * (1 + 0.3 * Math.sin(x * Math.PI * 4)),
  tendril: (x) => Math.sin(x * Math.PI) * Math.pow(Math.abs(Math.cos(x * Math.PI * 0.5)) + 0.01, 0.5),
  membrane: (x) => Math.sin(x * Math.PI) * (1 - 0.3 * Math.abs(Math.sin(x * Math.PI))),
};

// Architectural activation functions for capital ornaments
export const architecturalActivations = {
  // Acanthus leaf - curved protrusion pattern like Corinthian capitals
  acanthus: (x) => {
    const leaf = Math.max(0, Math.cos(x * Math.PI * 0.8));
    const curl = Math.sin(x * Math.PI * 2) * 0.3;
    return leaf * (1 + curl) * Math.exp(-Math.abs(x) * 0.3);
  },
  // Volute - spiral scroll pattern like Ionic capitals
  volute: (x) => {
    const spiral = Math.sin(x * Math.PI * 3 + Math.abs(x) * Math.PI * 2);
    const decay = Math.exp(-Math.abs(x) * 0.4);
    return spiral * decay;
  },
  // Lotus - flared petal shape like Egyptian capitals
  lotus: (x) => {
    const petal = Math.max(0, 1 - Math.abs(x * 1.2));
    const flare = 1 + Math.abs(x) * 0.5;
    return petal * petal * flare;
  },
  // Ogee - classic S-curve molding profile
  ogee: (x) => {
    const t = (x + 1) / 2;
    if (t < 0.5) return 2 * t * t;
    return 1 - 2 * (1 - t) * (1 - t);
  },
  // Cavetto - concave molding curve
  cavetto: (x) => {
    const t = Math.max(0, Math.min(1, (x + 1) / 2));
    return 1 - Math.sqrt(1 - t * t);
  },
  // Gothic pointed arch (ogival) — two arcs meeting at a point
  pointedArch: (x) => {
    const t = Math.abs(x);
    if (t > 1) return 0;
    return Math.pow(1 - t, 0.6) * Math.max(0, 1 - t * t * 0.5);
  },
  // Trefoil — three-lobed Gothic window pattern
  trefoil: (x) => {
    const a = Math.sin(x * Math.PI * 3);
    const b = Math.max(0, a);
    return b * Math.exp(-Math.abs(x) * 0.2);
  },
  // Quatrefoil — four-lobed pattern
  quatrefoil: (x) => {
    const a = Math.cos(x * Math.PI * 4);
    return Math.max(0, a) * Math.exp(-x * x * 0.3);
  },
  // Crocket — curling leaf form found on Gothic pinnacles
  crocket: (x) => {
    const base = Math.max(0, 1 - Math.abs(x * 1.5));
    const curl = Math.sin(x * Math.PI * 2.5) * 0.4;
    return base * base * (1 + curl);
  },
  // Pinnacle spike — sharp upward thrust
  pinnacle: (x) => {
    const t = Math.abs(x);
    if (t > 0.8) return 0;
    return Math.pow(1 - t / 0.8, 2.5);
  },
  // Tracery — interlocking arcs like Gothic window stonework
  tracery: (x) => {
    const arc1 = Math.max(0, Math.sin(x * Math.PI * 3));
    const arc2 = Math.max(0, Math.cos(x * Math.PI * 2.5));
    return Math.max(arc1, arc2) * Math.exp(-Math.abs(x) * 0.15) - Math.min(arc1, arc2) * 0.3;
  },
  // Flying buttress — rising arch profile
  flyingButtress: (x) => {
    const t = (x + 1) / 2;
    if (t < 0 || t > 1) return 0;
    return Math.sqrt(t) * (1 - Math.pow(1 - t, 3)) * Math.cos(t * Math.PI * 0.3);
  },
  // Cusped arch — arch with internal cusps (pointed inward bumps)
  cuspedArch: (x) => {
    const arch = Math.max(0, 1 - x * x);
    const cusps = Math.abs(Math.sin(x * Math.PI * 5)) * 0.3;
    return arch - cusps * arch;
  },
};

// Detail/lattice activation functions for intricate multi-scale patterns
export const detailActivations = {
  // Sine of sine - creates modulated wave patterns with natural complexity
  sinOfSin: (x) => Math.sin(Math.sin(x * Math.PI) * Math.PI * 2),
  // Chirp - increasing frequency sweep, creates density gradients
  chirp: (x) => Math.sin(x * x * Math.PI * 4),
  // Harmonic series - multiple overlaid frequencies for rich texture
  harmonics: (x) => (Math.sin(x * Math.PI) + Math.sin(x * Math.PI * 2) * 0.5 + Math.sin(x * Math.PI * 3) * 0.33 + Math.sin(x * Math.PI * 5) * 0.2) / 2.03,
  // Fractal absolute value - iterated folding creates self-similar detail
  fractalAbs: (x) => {
    let v = x;
    for (let i = 0; i < 3; i++) v = Math.abs(v * 2) - 1;
    return v;
  },
  // Modulated Gaussian - detailed bumps with oscillation
  modulatedGauss: (x) => Math.exp(-x * x * 2) * Math.sin(x * Math.PI * 6),
  // Ridged - inverted absolute sine, creates sharp ridges
  ridged: (x) => 1 - Math.abs(Math.sin(x * Math.PI * 3)),
  // Lace - interleaved peaks and gaps, lattice-like pattern
  lace: (x) => Math.max(0, Math.sin(x * Math.PI * 4)) * Math.max(0, Math.cos(x * Math.PI * 3)),
  // Diamond wave - product of absolute sines creates diamond/grid pattern
  diamondWave: (x) => Math.abs(Math.sin(x * Math.PI * 3)) * Math.abs(Math.cos(x * Math.PI * 2)),
  // Crosshatch - min of absolute sines creates cross-hatch texture
  crosshatch: (x) => Math.min(Math.abs(Math.sin(x * Math.PI * 4)), Math.abs(Math.cos(x * Math.PI * 3))),
  // Scallop - repeated semicircular arcs
  scallop: (x) => Math.sqrt(Math.max(0, 1 - Math.pow(2 * (x - Math.floor(x + 0.5)), 2))),
};

// Combined activations
export const allActivations = {
  ...smoothActivations,
  ...geometricActivations,
  ...compositeActivations,
  ...organicActivations,
  ...architecturalActivations,
  ...detailActivations,
};

// Category name lists for weighted selection
export const activationNames = Object.keys(allActivations);
export const smoothNames = Object.keys(smoothActivations);
export const geometricNames = Object.keys(geometricActivations);
export const compositeNames = Object.keys(compositeActivations);
export const organicNames = Object.keys(organicActivations);
export const architecturalNames = Object.keys(architecturalActivations);
export const detailNames = Object.keys(detailActivations);