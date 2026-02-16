import { smoothNames, geometricNames, compositeNames, organicNames, architecturalNames, detailNames } from '../cppn/activations.js';
import { colors } from '../constants/config.js';

const NetworkViz = ({ cppn }) => {
  if (!cppn) return null;

  const width = 280;
  const height = 160;
  const padding = 20;

  // Calculate layer positions - infer input size from first layer weights
  const inputSize = cppn.layers[0]?.weights[0]?.length || 24;
  const layerSizes = [inputSize, ...cppn.layers.map(l => l.weights.length)];
  const layerX = layerSizes.map((_, i) => 
    padding + (i / (layerSizes.length - 1)) * (width - padding * 2)
  );

  const getNodeY = (layerIdx, nodeIdx, totalNodes) => {
    const layerHeight = height - padding * 2;
    const spacing = layerHeight / (totalNodes + 1);
    return padding + spacing * (nodeIdx + 1);
  };

  const getActivationColor = (name) => {
    if (smoothNames.includes(name)) return colors.smoothNode;
    if (geometricNames.includes(name)) return colors.geometricNode;
    if (organicNames.includes(name)) return '#60d6ff'; // Cyan for organic
    if (compositeNames.includes(name)) return colors.compositeNode;
    if (architecturalNames.includes(name)) return colors.architecturalNode;
    if (detailNames.includes(name)) return '#ff6b9d'; // Pink for detail/lattice
    return colors.textSecondary;
  };

  return (
    <svg width={width} height={height} style={{ background: colors.networkBg, borderRadius: '6px' }}>
      {/* Connections */}
      {cppn.layers.map((layer, layerIdx) => (
        layer.weights.map((weights, toIdx) => (
          weights.map((w, fromIdx) => {
            if (Math.abs(w) < 0.1) return null;
            const fromSize = layerSizes[layerIdx];
            const toSize = layerSizes[layerIdx + 1];
            return (
              <line
                key={`${layerIdx}-${fromIdx}-${toIdx}`}
                x1={layerX[layerIdx]}
                y1={getNodeY(layerIdx, fromIdx, fromSize)}
                x2={layerX[layerIdx + 1]}
                y2={getNodeY(layerIdx + 1, toIdx, toSize)}
                stroke={w > 0 ? colors.positiveWeight : colors.negativeWeight}
                strokeWidth={Math.min(2, Math.abs(w) * 0.8)}
                strokeOpacity={0.3}
              />
            );
          })
        ))
      ))}

      {/* Nodes */}
      {layerSizes.map((size, layerIdx) => (
        Array(size).fill(0).map((_, nodeIdx) => {
          const isInput = layerIdx === 0;
          const isOutput = layerIdx === layerSizes.length - 1;
          const activation = isInput ? null : cppn.layers[layerIdx - 1]?.activations[nodeIdx];

          return (
            <circle
              key={`node-${layerIdx}-${nodeIdx}`}
              cx={layerX[layerIdx]}
              cy={getNodeY(layerIdx, nodeIdx, size)}
              r={isOutput ? 5 : 3}
              fill={isInput ? colors.inputNode : getActivationColor(activation)}
            />
          );
        })
      ))}

      {/* Legend */}
      <g transform="translate(5, 145)">
        <circle cx={0} cy={0} r={3} fill={colors.smoothNode} />
        <text x={6} y={3} fill={colors.textMuted} fontSize="7">smooth</text>
        <circle cx={42} cy={0} r={3} fill={colors.geometricNode} />
        <text x={48} y={3} fill={colors.textMuted} fontSize="7">geom</text>
        <circle cx={78} cy={0} r={3} fill="#60d6ff" />
        <text x={84} y={3} fill={colors.textMuted} fontSize="7">organic</text>
        <circle cx={118} cy={0} r={3} fill={colors.compositeNode} />
        <text x={124} y={3} fill={colors.textMuted} fontSize="7">comp</text>
        <circle cx={150} cy={0} r={3} fill="#ff6b9d" />
        <text x={156} y={3} fill={colors.textMuted} fontSize="7">detail</text>
      </g>
    </svg>
  );
};

export default NetworkViz;
