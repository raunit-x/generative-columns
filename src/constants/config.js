// Color palette
export const colors = {
  // Background colors
  appBackground: '#08080f',
  panelBackground: '#0f0f18',
  thumbnailBackground: '#1a1a24',
  thumbnailSelectedBackground: '#2d3748',
  detailBackground: '#0f0f18',
  groundColor: '#1a1a25',

  // UI colors
  primary: '#7c3aed',
  primaryHover: '#9f7aea',
  secondary: '#1a1a2a',
  border: '#1e1e2e',
  borderSecondary: '#2a2a3a',

  // Text colors
  textPrimary: '#e2e8f0',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',
  textDark: '#4a5568',

  // Column material colors
  columnDefault: 0xe8dcc8,
  columnSelected: 0xd4c4b0,
  columnDetail: 0xf0e6d8,
  slabDefault: 0xd8cbb8,
  slabSelected: 0xc4b4a0,
  slabDetail: 0xe0d5c5,

  // Network visualization
  networkBg: '#0a0a12',
  smoothNode: '#4ade80',
  geometricNode: '#f472b6',
  organicNode: '#60d6ff',
  compositeNode: '#facc15',
  architecturalNode: '#ff8c42', // New: for architectural activations
  inputNode: '#60a5fa',
  positiveWeight: '#4a5568',
  negativeWeight: '#744210',

  // Accent colors
  accentPurple: '#9f7aea',
  accentPink: '#f472b6',
  accentYellow: '#facc15',
};

// Quality presets for geometry generation
// Proportions follow classical column orders: height ~7-9x base diameter.
// The subdivision + CPPN hybrid builds from a coarse base mesh,
// subdividing 3x to reach target resolution, with CPPN displacement at each scale.
export const qualityPresets = {
  thumbnail: {
    // Target resolution (reached after subdivisions)
    layers: 160,
    vertices: 128,
    // Slender proportions — height:diameter ~8:1
    baseRadius: 0.35,
    height: 4.5,
    displacementScale: 0.22,  // Pronounced displacement for alien feel
    // Slab resolution
    slabSegments: 64,
    slabRings: 8,
    // Multi-scale subdivision parameters
    octaves: 4,
    persistence: 0.68,   // Higher persistence = finer visible detail
    lacunarity: 2.0,
    entasisStrength: 0.6,
  },
  detail: {
    layers: 160,
    vertices: 128,
    // Larger scale for detail view (1.6x thumbnail)
    baseRadius: 0.55,
    height: 7.0,
    displacementScale: 0.32,  // Dramatic displacement
    slabSegments: 64,
    slabRings: 8,
    octaves: 4,
    persistence: 0.68,
    lacunarity: 2.0,
    entasisStrength: 0.6,
  },
  // High quality preset for export
  export: {
    layers: 256,
    vertices: 192,
    baseRadius: 0.7,
    height: 9.0,
    displacementScale: 0.38,
    slabSegments: 96,
    slabRings: 12,
    octaves: 5,           // Extra octave for finest detail at export
    persistence: 0.68,
    lacunarity: 2.0,
    entasisStrength: 0.6,
  },
};

// Slab dimensions relative to column
export const slabConfig = {
  widthMultiplier: 3.2,
  depthMultiplier: 3.2,
  thicknessRatio: 0.04,
};

// Capital configuration (continuous mesh with blended zones)
export const capitalConfig = {
  // Capital height as a ratio of column height
  heightRatio: 0.18,
  // Resolution
  layersPerTier: 16, // multiplied by 5 for total layers in continuous mesh
  segments: 96,
  rings: 6,
  // Zones blend smoothly: necking(0-20%) → bell(10-80%) → cornice(72-100%)
  // Profile curves: bell, cushion, flare, invertedBell, gothic, moorish, perpendicular, artNouveau, chalice, cylinder
};

// Camera settings — adjusted for taller, more slender columns
export const cameraSettings = {
  thumbnail: {
    fov: 50,
    position: [0.3, 0.2, 6.5],
    lookAt: [0, 0, 0],
  },
  detail: {
    fov: 30,
    initialOrbitAngle: Math.PI / 4,
    initialHeight: 2.0,
    initialDistance: 10,
    minDistance: 4,
    maxDistance: 20,
    minHeight: -3,
    maxHeight: 8,
  },
};

// Default evolution parameters
export const evolutionDefaults = {
  populationSize: 16,
  mutationRate: 0.3,
  mutationStrength: 0.5,
  geometricBias: 0.5,
  fluidity: 0.5,
  crossoverRate: 0.3,
  intricacy: 0.75, // Default 3/4 = 3-4 octaves of detail
};
