import {
  activationNames,
  smoothNames,
  geometricNames,
  compositeNames,
  organicNames,
  architecturalNames,
  detailNames,
} from './activations.js';

// Mutate a CPPN
export const mutateCPPN = (cppn, mutationRate = 0.3, mutationStrength = 0.5) => {
  const newCppn = JSON.parse(JSON.stringify(cppn));
  newCppn.id = Math.random().toString(36).substr(2, 9);

  for (let l = 0; l < newCppn.layers.length; l++) {
    const layer = newCppn.layers[l];
    const isOutputLayer = l === newCppn.layers.length - 1;

    for (let i = 0; i < layer.weights.length; i++) {
      for (let j = 0; j < layer.weights[i].length; j++) {
        if (Math.random() < mutationRate) {
          if (Math.random() < 0.1) {
            layer.weights[i][j] = layer.weights[i][j] === 0
              ? (Math.random() - 0.5) * 2
              : 0;
          } else {
            layer.weights[i][j] += (Math.random() - 0.5) * mutationStrength;
          }
        }
      }

      if (Math.random() < mutationRate) {
        layer.biases[i] += (Math.random() - 0.5) * mutationStrength * 0.5;
      }

      // Change activation (not output layer) - includes all categories
      if (!isOutputLayer && Math.random() < mutationRate * 0.25) {
        const currentCat = smoothNames.includes(layer.activations[i]) ? 'smooth'
          : geometricNames.includes(layer.activations[i]) ? 'geometric'
          : organicNames.includes(layer.activations[i]) ? 'organic'
          : architecturalNames.includes(layer.activations[i]) ? 'architectural'
          : detailNames.includes(layer.activations[i]) ? 'detail' : 'composite';

        if (Math.random() < 0.65) {
          // Stay in category
          const pool = currentCat === 'smooth' ? smoothNames
            : currentCat === 'geometric' ? geometricNames
            : currentCat === 'organic' ? organicNames
            : currentCat === 'architectural' ? architecturalNames
            : currentCat === 'detail' ? detailNames : compositeNames;
          layer.activations[i] = pool[Math.floor(Math.random() * pool.length)];
        } else {
          // Jump category — slight bias toward detail activations
          if (Math.random() < 0.3) {
            layer.activations[i] = detailNames[Math.floor(Math.random() * detailNames.length)];
          } else {
            layer.activations[i] = activationNames[Math.floor(Math.random() * activationNames.length)];
          }
        }
      }
    }
  }

  // Occasionally mutate symmetry order
  if (Math.random() < mutationRate * 0.3) {
    newCppn.symmetryOrder = Math.max(1, Math.min(50,
      newCppn.symmetryOrder + (Math.random() < 0.5 ? -1 : 1) * Math.ceil(Math.random() * 2)
    ));
  }

  // Occasionally mutate hue offset
  if (Math.random() < mutationRate * 0.4) {
    newCppn.hueOffset = ((newCppn.hueOffset || 0) + (Math.random() - 0.5) * 0.2 + 1) % 1;
  }

  // Mutate color palette (jump to a different palette)
  if (Math.random() < mutationRate * 0.25) {
    const numPalettes = 12; // matches COLOR_PALETTES.length
    if (Math.random() < 0.6) {
      // Step to adjacent palette
      const delta = Math.random() < 0.5 ? -1 : 1;
      newCppn.colorPalette = ((newCppn.colorPalette || 0) + delta + numPalettes) % numPalettes;
    } else {
      // Random jump
      newCppn.colorPalette = Math.floor(Math.random() * numPalettes);
    }
  }

  // Occasionally mutate fluidity
  if (Math.random() < mutationRate * 0.2) {
    newCppn.fluidity = Math.max(0, Math.min(1,
      (newCppn.fluidity || 0.5) + (Math.random() - 0.5) * 0.2
    ));
  }

  // Mutate capital profile (selects between bell, cushion, flare, inverted bell)
  if (Math.random() < mutationRate * 0.3) {
    newCppn.capitalProfile = Math.max(0, Math.min(1,
      (newCppn.capitalProfile || 0.5) + (Math.random() - 0.5) * 0.3
    ));
  }

  // Mutate protrusion count (1-4 protrusions per symmetry sector)
  if (Math.random() < mutationRate * 0.2) {
    const currentCount = newCppn.protrusionCount || 1;
    const delta = Math.random() < 0.5 ? -1 : 1;
    newCppn.protrusionCount = Math.max(1, Math.min(4, currentCount + delta));
  }

  // Mutate capital style (0=classical, 0.5=gothic, 1=ornate)
  if (Math.random() < mutationRate * 0.3) {
    newCppn.capitalStyle = Math.max(0, Math.min(1,
      (newCppn.capitalStyle || 0.5) + (Math.random() - 0.5) * 0.3
    ));
  }

  // Mutate entasis strength (0.2-0.9)
  if (Math.random() < mutationRate * 0.25) {
    newCppn.entasisStrength = Math.max(0.2, Math.min(0.9,
      (newCppn.entasisStrength || 0.6) + (Math.random() - 0.5) * 0.25
    ));
  }

  // Mutate recursive fold depth (0-6)
  if (Math.random() < mutationRate * 0.3) {
    const current = newCppn.foldDepth || 1;
    const delta = Math.random() < 0.5 ? -1 : 1;
    newCppn.foldDepth = Math.max(0, Math.min(6, current + delta));
  }

  // Mutate fold scale (0.3-0.8) — higher = more visible fine folds
  if (Math.random() < mutationRate * 0.25) {
    newCppn.foldScale = Math.max(0.3, Math.min(0.8,
      (newCppn.foldScale || 0.5) + (Math.random() - 0.5) * 0.2
    ));
  }

  // Mutate cross-section shape zones (bottom, mid, top independently)
  const shapeOptions = [0, 3, 4, 5, 6, 8, 10, 12];
  for (const zone of ['shapeBottom', 'shapeMid', 'shapeTop']) {
    if (Math.random() < mutationRate * 0.25) {
      const currentIdx = shapeOptions.indexOf(newCppn[zone] || 0);
      if (currentIdx >= 0 && Math.random() < 0.7) {
        const delta = Math.random() < 0.5 ? -1 : 1;
        const newIdx = Math.max(0, Math.min(shapeOptions.length - 1, currentIdx + delta));
        newCppn[zone] = shapeOptions[newIdx];
      } else {
        newCppn[zone] = shapeOptions[Math.floor(Math.random() * shapeOptions.length)];
      }
    }
  }

  // Mutate shape blend (0-1.0)
  if (Math.random() < mutationRate * 0.25) {
    newCppn.shapeBlend = Math.max(0, Math.min(1.0,
      (newCppn.shapeBlend || 0.4) + (Math.random() - 0.5) * 0.35
    ));
  }

  // Mutate shape twist (0-1.5) — dramatic alien twists
  if (Math.random() < mutationRate * 0.2) {
    newCppn.shapeTwist = Math.max(0, Math.min(1.5,
      (newCppn.shapeTwist || 0) + (Math.random() - 0.5) * 0.4
    ));
  }

  return newCppn;
};

// Crossover two CPPNs
export const crossoverCPPN = (parent1, parent2) => {
  const child = JSON.parse(JSON.stringify(parent1));
  child.id = Math.random().toString(36).substr(2, 9);

  for (let l = 0; l < child.layers.length; l++) {
    for (let i = 0; i < child.layers[l].weights.length; i++) {
      if (Math.random() < 0.5) {
        child.layers[l].weights[i] = [...parent2.layers[l].weights[i]];
        child.layers[l].biases[i] = parent2.layers[l].biases[i];
        child.layers[l].activations[i] = parent2.layers[l].activations[i];
      }
    }
  }

  // Inherit symmetry from one parent
  child.symmetryOrder = Math.random() < 0.5 ? parent1.symmetryOrder : parent2.symmetryOrder;

  // Blend or inherit hue offset
  const hue1 = parent1.hueOffset || 0;
  const hue2 = parent2.hueOffset || 0;
  child.hueOffset = Math.random() < 0.5 
    ? (Math.random() < 0.5 ? hue1 : hue2)
    : (hue1 + hue2) / 2;

  // Inherit color palette from one parent
  child.colorPalette = Math.random() < 0.5
    ? (parent1.colorPalette || 0)
    : (parent2.colorPalette || 0);

  // Blend or inherit fluidity
  const fluidity1 = parent1.fluidity || 0.5;
  const fluidity2 = parent2.fluidity || 0.5;
  child.fluidity = Math.random() < 0.5
    ? (Math.random() < 0.5 ? fluidity1 : fluidity2)
    : (fluidity1 + fluidity2) / 2;

  // Blend or inherit capital profile
  const profile1 = parent1.capitalProfile || 0.5;
  const profile2 = parent2.capitalProfile || 0.5;
  child.capitalProfile = Math.random() < 0.5
    ? (Math.random() < 0.5 ? profile1 : profile2)
    : (profile1 + profile2) / 2;

  // Inherit protrusion count from one parent
  const protrusion1 = parent1.protrusionCount || 1;
  const protrusion2 = parent2.protrusionCount || 1;
  child.protrusionCount = Math.random() < 0.5 ? protrusion1 : protrusion2;

  // Blend or inherit capital style
  const style1 = parent1.capitalStyle || 0.5;
  const style2 = parent2.capitalStyle || 0.5;
  child.capitalStyle = Math.random() < 0.5
    ? (Math.random() < 0.5 ? style1 : style2)
    : (style1 + style2) / 2;

  // Blend or inherit entasis strength
  const entasis1 = parent1.entasisStrength || 0.6;
  const entasis2 = parent2.entasisStrength || 0.6;
  child.entasisStrength = Math.random() < 0.5
    ? (Math.random() < 0.5 ? entasis1 : entasis2)
    : (entasis1 + entasis2) / 2;

  // Inherit fold depth from one parent
  child.foldDepth = Math.random() < 0.5
    ? (parent1.foldDepth || 0)
    : (parent2.foldDepth || 0);

  // Blend or inherit fold scale
  const fs1 = parent1.foldScale || 0.45;
  const fs2 = parent2.foldScale || 0.45;
  child.foldScale = Math.random() < 0.5
    ? (Math.random() < 0.5 ? fs1 : fs2)
    : (fs1 + fs2) / 2;

  // Inherit cross-section shape zones from one parent each
  child.shapeBottom = Math.random() < 0.5
    ? (parent1.shapeBottom || 0)
    : (parent2.shapeBottom || 0);
  child.shapeMid = Math.random() < 0.5
    ? (parent1.shapeMid || 0)
    : (parent2.shapeMid || 0);
  child.shapeTop = Math.random() < 0.5
    ? (parent1.shapeTop || 0)
    : (parent2.shapeTop || 0);

  // Blend or inherit shape blend
  const sb1 = parent1.shapeBlend || 0;
  const sb2 = parent2.shapeBlend || 0;
  child.shapeBlend = Math.random() < 0.5
    ? (Math.random() < 0.5 ? sb1 : sb2)
    : (sb1 + sb2) / 2;

  // Blend or inherit shape twist
  const st1 = parent1.shapeTwist || 0;
  const st2 = parent2.shapeTwist || 0;
  child.shapeTwist = Math.random() < 0.5
    ? (Math.random() < 0.5 ? st1 : st2)
    : (st1 + st2) / 2;

  return child;
};
