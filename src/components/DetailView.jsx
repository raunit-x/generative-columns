import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createColumnMeshGroup, disposeColumnGroup, createColumnMaterials, disposeMaterials } from '../geometry/columnFactory.js';
import { colors, qualityPresets, cameraSettings } from '../constants/config.js';

const DetailView = ({ cppn, intricacy = 0.75 }) => {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !cppn) return;

    // Scene setup - match thumbnail background for consistent appearance
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(colors.thumbnailBackground);

    // Camera
    const camera = new THREE.PerspectiveCamera(
      cameraSettings.detail.fov,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      100
    );

    // Renderer - no tone mapping to match thumbnail
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    // Lighting - match thumbnail exactly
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
    const { group, geometries, slabThickness, height } = createColumnMeshGroup(cppn, {
      ...qualityPresets.detail,
      octaves,
      shaftMaterial: materials.shaftMaterial,
      slabMaterial: materials.slabMaterial,
    });

    scene.add(group);

    // Ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: colors.thumbnailBackground })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -height / 2 - slabThickness - 0.02;
    scene.add(ground);

    // Camera orbit controls
    const settings = cameraSettings.detail;
    let orbitAngle = settings.initialOrbitAngle;
    let orbitHeight = settings.initialHeight;
    let orbitDistance = settings.initialDistance;
    let isDragging = false;
    let prevMouse = { x: 0, y: 0 };

    const updateCamera = () => {
      camera.position.set(
        Math.cos(orbitAngle) * orbitDistance,
        orbitHeight,
        Math.sin(orbitAngle) * orbitDistance
      );
      camera.lookAt(0, 0, 0);
    };
    updateCamera();

    const onMouseDown = (e) => {
      isDragging = true;
      prevMouse = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e) => {
      if (!isDragging) return;
      orbitAngle += (e.clientX - prevMouse.x) * 0.01;
      orbitHeight += (e.clientY - prevMouse.y) * 0.02;
      orbitHeight = Math.max(settings.minHeight, Math.min(settings.maxHeight, orbitHeight));
      updateCamera();
      prevMouse = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onWheel = (e) => {
      e.preventDefault();
      orbitDistance = Math.max(
        settings.minDistance,
        Math.min(settings.maxDistance, orbitDistance + e.deltaY * 0.01)
      );
      updateCamera();
    };

    const canvas = renderer.domElement;
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseleave', onMouseUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Animation loop
    let animationId;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    // Resize handler
    const handleResize = () => {
      if (!containerRef.current) return;
      camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('mouseleave', onMouseUp);
      canvas.removeEventListener('wheel', onWheel);
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement);
      }
      disposeColumnGroup(geometries);
      disposeMaterials(materials);
      ground.geometry.dispose();
      ground.material.dispose();
      renderer.dispose();
    };
  }, [cppn, intricacy]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />;
};

export default DetailView;
