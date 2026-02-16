import { useState, useRef } from 'react';
import { createRandomCPPN } from './cppn/network.js';
import { mutateCPPN, crossoverCPPN } from './cppn/evolution.js';
import { exportColumnAsSTL, exportColumnAsOBJ, exportColumnJSON, importColumnJSON } from './geometry/exporter.js';
import ColumnThumbnail from './components/ColumnThumbnail.jsx';
import DetailView from './components/DetailView.jsx';
import NetworkViz from './components/NetworkViz.jsx';
import ControlPanel from './components/ControlPanel.jsx';
import { colors, evolutionDefaults } from './constants/config.js';

export default function ColumnBreeder() {
  const [fluidity, setFluidity] = useState(0.5);
  const [intricacy, setIntricacy] = useState(evolutionDefaults.intricacy);
  const [population, setPopulation] = useState(() =>
    Array(evolutionDefaults.populationSize).fill(null).map(() => 
      createRandomCPPN({ geometricBias: evolutionDefaults.geometricBias, fluidity: 0.5 })
    )
  );
  const [selected, setSelected] = useState(new Set());
  const [generation, setGeneration] = useState(1);
  const [focusedCppn, setFocusedCppn] = useState(null);
  const [mutationRate, setMutationRate] = useState(evolutionDefaults.mutationRate);
  const [mutationStrength, setMutationStrength] = useState(evolutionDefaults.mutationStrength);
  const [geometricBias, setGeometricBias] = useState(evolutionDefaults.geometricBias);
  const [symmetryLock, setSymmetryLock] = useState(null);
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef(null);

  const handleExportSTL = async () => {
    if (!focusedCppn) return;
    setExporting(true);
    setTimeout(() => {
      exportColumnAsSTL(focusedCppn, `column_${focusedCppn.id}`);
      setExporting(false);
    }, 50);
  };

  const handleExportOBJ = async () => {
    if (!focusedCppn) return;
    setExporting(true);
    setTimeout(() => {
      exportColumnAsOBJ(focusedCppn, `column_${focusedCppn.id}`);
      setExporting(false);
    }, 50);
  };

  const handleExportJSON = () => {
    if (!focusedCppn) return;
    exportColumnJSON(focusedCppn, `column_${focusedCppn.id}`);
  };

  const handleImportJSON = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    try {
      const cppn = await importColumnJSON(file);
      setFocusedCppn(cppn);
      setPopulation(prev => {
        const newPop = [...prev];
        newPop[0] = cppn;
        return newPop;
      });
    } catch (err) {
      alert('Failed to import column: ' + err.message);
    }
    
    event.target.value = '';
  };

  const toggleSelect = (index) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const evolve = () => {
    if (selected.size === 0) {
      // Random new population
      setPopulation(Array(evolutionDefaults.populationSize).fill(null).map(() => {
        const cppn = createRandomCPPN({ geometricBias, fluidity });
        if (symmetryLock) cppn.symmetryOrder = symmetryLock;
        return cppn;
      }));
      setGeneration(1);
      setSelected(new Set());
      return;
    }

    const parents = Array.from(selected).map(i => population[i]);
    const newPopulation = [];

    // Keep parents
    for (const parent of parents) {
      newPopulation.push(parent);
    }

    // Generate offspring
    while (newPopulation.length < evolutionDefaults.populationSize) {
      let child;
      if (parents.length >= 2 && Math.random() < evolutionDefaults.crossoverRate) {
        const p1 = parents[Math.floor(Math.random() * parents.length)];
        const p2 = parents[Math.floor(Math.random() * parents.length)];
        child = crossoverCPPN(p1, p2);
        child = mutateCPPN(child, mutationRate * 0.5, mutationStrength * 0.5);
      } else {
        const parent = parents[Math.floor(Math.random() * parents.length)];
        child = mutateCPPN(parent, mutationRate, mutationStrength);
      }

      if (symmetryLock) {
        child.symmetryOrder = symmetryLock;
      }

      newPopulation.push(child);
    }

    setPopulation(newPopulation);
    setGeneration(g => g + 1);
    setSelected(new Set());
  };

  const randomize = () => {
    setPopulation(Array(evolutionDefaults.populationSize).fill(null).map(() => {
      const cppn = createRandomCPPN({ geometricBias, fluidity });
      if (symmetryLock) cppn.symmetryOrder = symmetryLock;
      return cppn;
    }));
    setGeneration(1);
    setSelected(new Set());
    setFocusedCppn(null);
  };

  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      background: colors.appBackground,
      fontFamily: 'system-ui, sans-serif',
      color: colors.textPrimary
    }}>
      {/* Left - Population Grid */}
      <div style={{
        width: '700px',
        padding: '16px',
        borderRight: `1px solid ${colors.border}`,
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* Header */}
        <div style={{ marginBottom: '12px' }}>
          <h1 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '4px' }}>
            Column Breeder <span style={{ color: colors.accentPurple }}>v3</span>
          </h1>
          <p style={{ fontSize: '12px', color: colors.textMuted }}>
            Generation {generation} • Organic + Geometric compositions
          </p>
        </div>

        {/* Population Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 150px)',
          gap: '12px',
          marginBottom: '12px',
          justifyContent: 'center',
        }}>
          {population.map((cppn, index) => (
            <ColumnThumbnail
              key={cppn.id}
              cppn={cppn}
              isSelected={selected.has(index)}
              onSelect={() => toggleSelect(index)}
              onDoubleClick={() => setFocusedCppn(cppn)}
              size={150}
              intricacy={intricacy}
            />
          ))}
        </div>

        {/* Controls */}
        <ControlPanel
          selected={selected}
          generation={generation}
          mutationRate={mutationRate}
          setMutationRate={setMutationRate}
          mutationStrength={mutationStrength}
          setMutationStrength={setMutationStrength}
          geometricBias={geometricBias}
          setGeometricBias={setGeometricBias}
          fluidity={fluidity}
          setFluidity={setFluidity}
          intricacy={intricacy}
          setIntricacy={setIntricacy}
          symmetryLock={symmetryLock}
          setSymmetryLock={setSymmetryLock}
          onEvolve={evolve}
          onRandomize={randomize}
        />
      </div>

      {/* Right - Detail View + Network */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Detail header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: `1px solid ${colors.border}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{ fontSize: '14px', fontWeight: '500', marginBottom: '2px' }}>
              {focusedCppn ? `Column ${focusedCppn.id.slice(0, 4)}` : 'Detail View'}
            </h2>
            <p style={{ fontSize: '11px', color: colors.textMuted }}>
              {focusedCppn
                ? `${focusedCppn.symmetryOrder}-fold symmetry • Drag to orbit • Scroll to zoom`
                : 'Double-click a column to inspect'
              }
            </p>
            {/* Export buttons */}
            {focusedCppn && (
              <div style={{ marginTop: '8px', display: 'flex', gap: '6px' }}>
                <button
                  onClick={handleExportSTL}
                  disabled={exporting}
                  style={{
                    padding: '4px 10px',
                    background: colors.primary,
                    border: 'none',
                    borderRadius: '4px',
                    color: 'white',
                    fontSize: '10px',
                    cursor: exporting ? 'wait' : 'pointer',
                    opacity: exporting ? 0.6 : 1,
                  }}
                >
                  {exporting ? 'Exporting...' : 'Export STL'}
                </button>
                <button
                  onClick={handleExportOBJ}
                  disabled={exporting}
                  style={{
                    padding: '4px 10px',
                    background: colors.secondary,
                    border: `1px solid ${colors.border}`,
                    borderRadius: '4px',
                    color: colors.textPrimary,
                    fontSize: '10px',
                    cursor: exporting ? 'wait' : 'pointer',
                    opacity: exporting ? 0.6 : 1,
                  }}
                >
                  Export OBJ
                </button>
                <button
                  onClick={handleExportJSON}
                  style={{
                    padding: '4px 10px',
                    background: colors.secondary,
                    border: `1px solid ${colors.border}`,
                    borderRadius: '4px',
                    color: colors.textPrimary,
                    fontSize: '10px',
                    cursor: 'pointer',
                  }}
                >
                  Save Design
                </button>
                <label style={{
                  padding: '4px 10px',
                  background: colors.secondary,
                  border: `1px solid ${colors.border}`,
                  borderRadius: '4px',
                  color: colors.textPrimary,
                  fontSize: '10px',
                  cursor: 'pointer',
                }}>
                  Load Design
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleImportJSON}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            )}
          </div>
          {focusedCppn && <NetworkViz cppn={focusedCppn} />}
        </div>

        {/* Detail view */}
        <div style={{ flex: 1, position: 'relative' }}>
          {focusedCppn ? (
            <DetailView cppn={focusedCppn} intricacy={intricacy} />
          ) : (
            <div style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              color: colors.borderSecondary,
              fontSize: '14px',
              gap: '8px'
            }}>
              <div style={{ fontSize: '32px' }}>⬆</div>
              Double-click a thumbnail to view
            </div>
          )}
        </div>

        {/* Quick select */}
        <div style={{
          padding: '10px 20px',
          borderTop: `1px solid ${colors.border}`,
          display: 'flex',
          gap: '6px',
          flexWrap: 'wrap',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '10px', color: colors.textDark, marginRight: '4px' }}>Quick view:</span>
          {population.map((cppn, index) => (
            <button
              key={cppn.id}
              onClick={() => setFocusedCppn(cppn)}
              style={{
                width: '24px',
                height: '24px',
                background: focusedCppn?.id === cppn.id ? colors.primary : selected.has(index) ? '#3d2a5a' : colors.secondary,
                border: 'none',
                borderRadius: '4px',
                color: colors.textPrimary,
                fontSize: '9px',
                cursor: 'pointer',
              }}
            >
              {index + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
