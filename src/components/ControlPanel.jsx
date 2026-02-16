import { colors } from '../constants/config.js';

const ControlPanel = ({
  selected,
  generation,
  mutationRate,
  setMutationRate,
  mutationStrength,
  setMutationStrength,
  geometricBias,
  setGeometricBias,
  fluidity,
  setFluidity,
  intricacy,
  setIntricacy,
  symmetryLock,
  setSymmetryLock,
  onEvolve,
  onRandomize,
}) => {
  return (
    <div style={{
      padding: '14px',
      background: colors.panelBackground,
      borderRadius: '8px',
      marginTop: 'auto'
    }}>
      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
        <button
          onClick={onEvolve}
          style={{
            flex: 1,
            padding: '10px',
            background: selected.size > 0 ? colors.primary : colors.borderSecondary,
            border: 'none',
            borderRadius: '6px',
            color: 'white',
            fontSize: '12px',
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          {selected.size > 0 ? `Evolve (${selected.size} selected)` : 'Select parents to evolve'}
        </button>
        <button
          onClick={onRandomize}
          style={{
            padding: '10px 16px',
            background: colors.secondary,
            border: `1px solid ${colors.borderSecondary}`,
            borderRadius: '6px',
            color: colors.textSecondary,
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          Random
        </button>
      </div>

      {/* Parameter sliders */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
        <div>
          <div style={{ fontSize: '10px', color: colors.textMuted, marginBottom: '4px' }}>
            Mutation Rate: {(mutationRate * 100).toFixed(0)}%
          </div>
          <input
            type="range" min="0.1" max="0.8" step="0.05"
            value={mutationRate}
            onChange={(e) => setMutationRate(parseFloat(e.target.value))}
            style={{ width: '100%', accentColor: colors.primary }}
          />
        </div>
        <div>
          <div style={{ fontSize: '10px', color: colors.textMuted, marginBottom: '4px' }}>
            Mutation Strength: {(mutationStrength * 100).toFixed(0)}%
          </div>
          <input
            type="range" min="0.1" max="1.0" step="0.05"
            value={mutationStrength}
            onChange={(e) => setMutationStrength(parseFloat(e.target.value))}
            style={{ width: '100%', accentColor: colors.primary }}
          />
        </div>
        <div>
          <div style={{ fontSize: '10px', color: colors.textMuted, marginBottom: '4px' }}>
            Fluidity: {fluidity < 0.4 ? 'Geometric' : fluidity > 0.6 ? 'Organic' : 'Balanced'}
          </div>
          <input
            type="range" min="0" max="1" step="0.1"
            value={fluidity}
            onChange={(e) => setFluidity(parseFloat(e.target.value))}
            style={{ width: '100%', accentColor: '#4ade80' }}
          />
        </div>
        <div>
          <div style={{ fontSize: '10px', color: colors.textMuted, marginBottom: '4px' }}>
            Symmetry Lock: {symmetryLock ? `${symmetryLock}-fold` : 'Off (evolving)'}
          </div>
          <input
            type="range" min="0" max="50" step="1"
            value={symmetryLock || 0}
            onChange={(e) => setSymmetryLock(parseInt(e.target.value) || null)}
            style={{ width: '100%', accentColor: colors.accentYellow }}
          />
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div style={{ fontSize: '10px', color: colors.textMuted, marginBottom: '4px' }}>
            Intricacy: {intricacy < 0.25 ? 'Simple (1 octave)'
              : intricacy < 0.5 ? 'Medium (2 octaves)'
              : intricacy < 0.75 ? 'Detailed (3 octaves)'
              : 'Intricate (4 octaves)'}
          </div>
          <input
            type="range" min="0" max="1" step="0.05"
            value={intricacy}
            onChange={(e) => setIntricacy(parseFloat(e.target.value))}
            style={{ width: '100%', accentColor: colors.accentPink }}
          />
        </div>
      </div>

      {/* Tips */}
      <div style={{ fontSize: '10px', color: colors.textDark, lineHeight: 1.5 }}>
        <strong style={{ color: colors.textMuted }}>Tips:</strong> High fluidity → flowing organic forms.
        Low → crisp geometric patterns. High intricacy → multi-scale lattice detail (slower).
        Lock symmetry to explore within a specific fold-order.
      </div>
    </div>
  );
};

export default ControlPanel;
