import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createColumnMeshGroup, disposeColumnGroup, createColumnMaterials, disposeMaterials } from '../geometry/columnFactory.js';
import { colors, qualityPresets, cameraSettings } from '../constants/config.js';

// Shared renderer singleton to avoid WebGL context limit
let sharedRenderer = null;
let rendererRefCount = 0;

const getSharedRenderer = (size) => {
  if (!sharedRenderer) {
    sharedRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    sharedRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  }
  sharedRenderer.setSize(size, size);
  return sharedRenderer;
};

const releaseSharedRenderer = () => {
  rendererRefCount--;
  if (rendererRefCount <= 0 && sharedRenderer) {
    sharedRenderer.dispose();
    sharedRenderer = null;
    rendererRefCount = 0;
  }
};

const ColumnThumbnail = ({ cppn, isSelected, onSelect, onDoubleClick, size = 160, intricacy = 0.75 }) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const animationIdRef = useRef(null);
  const angleRef = useRef(Math.random() * Math.PI * 2);
  const onSelectRef = useRef(onSelect);
  const onDoubleClickRef = useRef(onDoubleClick);
  const isSelectedRef = useRef(isSelected);

  // Keep refs updated
  onSelectRef.current = onSelect;
  onDoubleClickRef.current = onDoubleClick;
  isSelectedRef.current = isSelected;

  // Main effect for canvas creation and 3D scene setup - only depends on cppn and size
  useEffect(() => {
    if (!containerRef.current) return;

    rendererRefCount++;

    // Create a 2D canvas to display rendered frames
    const displayCanvas = document.createElement('canvas');
    displayCanvas.width = size;
    displayCanvas.height = size;
    displayCanvas.style.width = size + 'px';
    displayCanvas.style.height = size + 'px';
    displayCanvas.style.cursor = 'pointer';
    const ctx = displayCanvas.getContext('2d');
    canvasRef.current = { canvas: displayCanvas, ctx };
    containerRef.current.appendChild(displayCanvas);

    // Click handlers on the display canvas
    const handleClick = (e) => {
      e.stopPropagation();
      onSelectRef.current?.();
    };
    
    const handleDoubleClick = (e) => {
      e.stopPropagation();
      e.preventDefault();
      onDoubleClickRef.current?.();
    };
    
    displayCanvas.addEventListener('click', handleClick);
    displayCanvas.addEventListener('dblclick', handleDoubleClick);

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(colors.thumbnailBackground);

    // Camera
    const { fov, position, lookAt = [0, 0, 0] } = cameraSettings.thumbnail;
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    camera.position.set(...position);
    camera.lookAt(...lookAt);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const mainLight = new THREE.DirectionalLight(0xffffff, 1);
    mainLight.position.set(5, 10, 5);
    scene.add(mainLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
    fillLight.position.set(-5, 3, -5);
    scene.add(fillLight);

    // Create materials - white base colors let vertex colors show through
    const materials = createColumnMaterials();

    // Create column with slabs (subdivision + CPPN hybrid for multi-scale detail)
    const octaves = Math.round(intricacy * 3) + 1;
    const { group, geometries } = createColumnMeshGroup(cppn, {
      ...qualityPresets.thumbnail,
      octaves,
      shaftMaterial: materials.shaftMaterial,
      slabMaterial: materials.slabMaterial,
    });

    scene.add(group);
    sceneRef.current = { scene, camera, group, geometries, materials };

    // Animation using shared renderer
    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate);
      
      if (!sceneRef.current || !canvasRef.current) return;
      
      // Update background based on selection (vertex colors handle geometry coloring)
      const selected = isSelectedRef.current;
      scene.background.set(selected ? colors.thumbnailSelectedBackground : colors.thumbnailBackground);
      
      angleRef.current += 0.008;
      group.rotation.y = angleRef.current;
      
      // Render using shared renderer
      const renderer = getSharedRenderer(size);
      renderer.render(scene, camera);
      
      // Copy to display canvas
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(renderer.domElement, 0, 0);
    };
    animate();

    // Cleanup
    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
      displayCanvas.removeEventListener('click', handleClick);
      displayCanvas.removeEventListener('dblclick', handleDoubleClick);
      if (containerRef.current && canvasRef.current?.canvas) {
        containerRef.current.removeChild(canvasRef.current.canvas);
      }
      if (sceneRef.current) {
        disposeColumnGroup(sceneRef.current.geometries);
        disposeMaterials(sceneRef.current.materials);
        sceneRef.current = null;
      }
      canvasRef.current = null;
      releaseSharedRenderer();
    };
  }, [cppn, size, intricacy]); // Rebuild when CPPN, size, or intricacy changes

  return (
    <div
      ref={containerRef}
      style={{
        width: size,
        height: size,
        cursor: 'pointer',
        border: isSelected ? `3px solid ${colors.accentPurple}` : '3px solid transparent',
        borderRadius: '8px',
        overflow: 'hidden',
        transition: 'all 0.2s ease',
        transform: isSelected ? 'scale(1.02)' : 'scale(1)',
        position: 'relative',
      }}
    >
      <div style={{
        position: 'absolute',
        bottom: '8px',
        left: '8px',
        background: 'rgba(0,0,0,0.6)',
        padding: '2px 6px',
        borderRadius: '4px',
        fontSize: '10px',
        color: colors.textSecondary,
        zIndex: 10,
      }}>
        {cppn.symmetryOrder}-fold
      </div>
    </div>
  );
};

export default ColumnThumbnail;
