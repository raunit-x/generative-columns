/**
 * Multi-scale subdivision utilities for cylindrical meshes.
 * 
 * Implements the "Subdivision + CPPN hybrid" approach:
 * 1. Start with coarse base cylinder
 * 2. Displace with CPPN at base frequency
 * 3. Subdivide mesh (double resolution via midpoint interpolation)
 * 4. Displace with CPPN at higher frequency, smaller amplitude
 * 5. Repeat for each octave
 * 
 * This creates genuine multi-scale detail where fine features follow
 * the surface created by coarser features.
 */

/**
 * Subdivide a cylindrical grid mesh by doubling resolution in both dimensions.
 * Uses midpoint interpolation for new vertices.
 * 
 * The mesh is a regular grid with (layers+1) rows and (vertices+1) columns,
 * where column[vertices] duplicates column[0] for the UV seam.
 * 
 * After subdivision:
 * - newLayers = layers * 2
 * - newVertices = vertices * 2
 * - Grid becomes (newLayers+1) × (newVertices+1)
 * 
 * @param {Float32Array} positions - Flat [x,y,z,...] array, size (layers+1)*(vertices+1)*3
 * @param {Float32Array} colors - Flat [r,g,b,...] array, same size
 * @param {number} layers - Current number of height divisions
 * @param {number} vertices - Current number of angular divisions
 * @returns {{ positions: Float32Array, colors: Float32Array, layers: number, vertices: number }}
 */
export const subdivideCylindricalMesh = (positions, colors, layers, vertices) => {
  const newLayers = layers * 2;
  const newVertices = vertices * 2;
  const oldCols = vertices + 1;
  const newCols = newVertices + 1;
  const newVertCount = (newLayers + 1) * newCols;
  
  const newPositions = new Float32Array(newVertCount * 3);
  const newColors = new Float32Array(newVertCount * 3);
  
  // Helper to get index into old arrays
  const oldIdx = (l, v) => (l * oldCols + v) * 3;
  
  // Helper to set values in new arrays
  const setNew = (nl, nv, px, py, pz, cr, cg, cb) => {
    const i = (nl * newCols + nv) * 3;
    newPositions[i] = px;
    newPositions[i + 1] = py;
    newPositions[i + 2] = pz;
    newColors[i] = cr;
    newColors[i + 1] = cg;
    newColors[i + 2] = cb;
  };
  
  for (let nl = 0; nl <= newLayers; nl++) {
    for (let nv = 0; nv <= newVertices; nv++) {
      const ol_floor = Math.floor(nl / 2);
      const ol_ceil = Math.min(Math.ceil(nl / 2), layers);
      const ov_floor = Math.floor(nv / 2);
      // For theta wrapping: column `vertices` is a duplicate of column 0,
      // so using it directly for interpolation handles the seam correctly.
      const ov_ceil = Math.min(Math.ceil(nv / 2), vertices);
      
      const lEven = nl % 2 === 0;
      const vEven = nv % 2 === 0;
      
      let px, py, pz, cr, cg, cb;
      
      if (lEven && vEven) {
        // Existing vertex — copy directly
        const i = oldIdx(ol_floor, ov_floor);
        px = positions[i]; py = positions[i + 1]; pz = positions[i + 2];
        cr = colors[i]; cg = colors[i + 1]; cb = colors[i + 2];
        
      } else if (lEven && !vEven) {
        // Edge midpoint in theta direction
        const i1 = oldIdx(ol_floor, ov_floor);
        const i2 = oldIdx(ol_floor, ov_ceil);
        px = (positions[i1] + positions[i2]) * 0.5;
        py = (positions[i1 + 1] + positions[i2 + 1]) * 0.5;
        pz = (positions[i1 + 2] + positions[i2 + 2]) * 0.5;
        cr = (colors[i1] + colors[i2]) * 0.5;
        cg = (colors[i1 + 1] + colors[i2 + 1]) * 0.5;
        cb = (colors[i1 + 2] + colors[i2 + 2]) * 0.5;
        
      } else if (!lEven && vEven) {
        // Edge midpoint in height direction
        const i1 = oldIdx(ol_floor, ov_floor);
        const i2 = oldIdx(ol_ceil, ov_floor);
        px = (positions[i1] + positions[i2]) * 0.5;
        py = (positions[i1 + 1] + positions[i2 + 1]) * 0.5;
        pz = (positions[i1 + 2] + positions[i2 + 2]) * 0.5;
        cr = (colors[i1] + colors[i2]) * 0.5;
        cg = (colors[i1 + 1] + colors[i2 + 1]) * 0.5;
        cb = (colors[i1 + 2] + colors[i2 + 2]) * 0.5;
        
      } else {
        // Face center — average of 4 surrounding corners
        const i1 = oldIdx(ol_floor, ov_floor);
        const i2 = oldIdx(ol_floor, ov_ceil);
        const i3 = oldIdx(ol_ceil, ov_floor);
        const i4 = oldIdx(ol_ceil, ov_ceil);
        px = (positions[i1] + positions[i2] + positions[i3] + positions[i4]) * 0.25;
        py = (positions[i1 + 1] + positions[i2 + 1] + positions[i3 + 1] + positions[i4 + 1]) * 0.25;
        pz = (positions[i1 + 2] + positions[i2 + 2] + positions[i3 + 2] + positions[i4 + 2]) * 0.25;
        cr = (colors[i1] + colors[i2] + colors[i3] + colors[i4]) * 0.25;
        cg = (colors[i1 + 1] + colors[i2 + 1] + colors[i3 + 1] + colors[i4 + 1]) * 0.25;
        cb = (colors[i1 + 2] + colors[i2 + 2] + colors[i3 + 2] + colors[i4 + 2]) * 0.25;
      }
      
      setNew(nl, nv, px, py, pz, cr, cg, cb);
    }
  }
  
  // Ensure seam closure: copy column 0 to column newVertices for each ring
  for (let nl = 0; nl <= newLayers; nl++) {
    const i0 = (nl * newCols) * 3;
    const iLast = (nl * newCols + newVertices) * 3;
    newPositions[iLast] = newPositions[i0];
    newPositions[iLast + 1] = newPositions[i0 + 1];
    newPositions[iLast + 2] = newPositions[i0 + 2];
    newColors[iLast] = newColors[i0];
    newColors[iLast + 1] = newColors[i0 + 1];
    newColors[iLast + 2] = newColors[i0 + 2];
  }
  
  return {
    positions: newPositions,
    colors: newColors,
    layers: newLayers,
    vertices: newVertices,
  };
};

/**
 * Compute outward-pointing vertex normals for a cylindrical grid mesh.
 * Uses central differences of neighbor positions to compute tangent vectors,
 * then cross product for the normal.
 * 
 * @param {Float32Array} positions - Flat [x,y,z,...] array
 * @param {number} layers - Number of height divisions
 * @param {number} vertices - Number of angular divisions
 * @returns {Float32Array} Flat [nx,ny,nz,...] normal array, same size as positions
 */
export const computeVertexNormals = (positions, layers, vertices) => {
  const cols = vertices + 1;
  const vertCount = (layers + 1) * cols;
  const normals = new Float32Array(vertCount * 3);
  
  const getP = (l, v) => {
    // Clamp height
    l = Math.max(0, Math.min(layers, l));
    // Wrap theta (column vertices = column 0)
    if (v < 0) v = vertices - 1;
    if (v >= vertices) v = 0;
    
    const i = (l * cols + v) * 3;
    return [positions[i], positions[i + 1], positions[i + 2]];
  };
  
  for (let l = 0; l <= layers; l++) {
    for (let v = 0; v <= vertices; v++) {
      const actualV = v >= vertices ? 0 : v;
      
      // Tangent in theta direction (central difference)
      const pLeft = getP(l, actualV - 1);
      const pRight = getP(l, actualV + 1);
      const tTx = pRight[0] - pLeft[0];
      const tTy = pRight[1] - pLeft[1];
      const tTz = pRight[2] - pLeft[2];
      
      // Tangent in height direction (central difference, clamped at boundaries)
      const pDown = getP(l - 1, actualV);
      const pUp = getP(l + 1, actualV);
      const tHx = pUp[0] - pDown[0];
      const tHy = pUp[1] - pDown[1];
      const tHz = pUp[2] - pDown[2];
      
      // Normal = cross(tHeight, tTheta) — points outward for standard orientation
      let nx = tHy * tTz - tHz * tTy;
      let ny = tHz * tTx - tHx * tTz;
      let nz = tHx * tTy - tHy * tTx;
      
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (len > 1e-6) {
        nx /= len;
        ny /= len;
        nz /= len;
      } else {
        // Fallback to radial direction from Y axis
        const p = getP(l, actualV);
        const radLen = Math.sqrt(p[0] * p[0] + p[2] * p[2]);
        if (radLen > 1e-6) {
          nx = p[0] / radLen;
          ny = 0;
          nz = p[2] / radLen;
        } else {
          nx = 0;
          ny = 1;
          nz = 0;
        }
      }
      
      // Ensure outward-pointing: dot product with radial direction should be positive
      const p = getP(l, actualV);
      if (nx * p[0] + nz * p[2] < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      
      const idx = (l * cols + v) * 3;
      normals[idx] = nx;
      normals[idx + 1] = ny;
      normals[idx + 2] = nz;
    }
  }
  
  return normals;
};
