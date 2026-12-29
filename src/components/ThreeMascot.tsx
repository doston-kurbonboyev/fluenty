import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Mood } from './Robot';

export type MascotHandle = { setLevel: (level: number) => void };
type Props = { mood: Mood; className?: string; compact?: boolean };

/**
 * Fluenty's 3D companion. The GLB is loaded from /models/speaker_mascot.glb.
 * The legacy SVG is intentionally retained as a graceful fallback until the
 * model asset is present in the deployed public directory.
 */
export const ThreeMascot = forwardRef<MascotHandle, Props>(function ThreeMascot(
  { mood, className = '', compact = false }, forwardedRef
) {
  const host = useRef<HTMLDivElement>(null);
  const levelRef = useRef(0);
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const [modelReady, setModelReady] = useState(false);
  const [modelMissing, setModelMissing] = useState(false);

  useImperativeHandle(forwardedRef, () => ({
    setLevel: (value: number) => { levelRef.current = Math.max(0, Math.min(1, value)); }
  }), []);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    let frame = 0;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.35 : 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    element.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xeafff6, 0x78998e, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-3, 5, 7);
    scene.add(key);
    const rim = new THREE.PointLight(0x55efb7, 12, 12);
    rim.position.set(3, 1, 3);
    scene.add(rim);

    let root: THREE.Object3D | null = null;
    const mouth: THREE.Object3D[] = [];
    const glows: THREE.Mesh[] = [];
    const loader = new GLTFLoader();
    loader.load('/models/speaker_mascot.glb', (gltf) => {
      if (disposed) { gltf.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m=o.material; (Array.isArray(m)?m:[m]).forEach(x=>x.dispose()); } }); return; }
      root = gltf.scene;
      // Fit the imported model to the viewport instead of assuming its authoring scale.
      const bounds = new THREE.Box3().setFromObject(root);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      root.position.sub(center);
      const fitHeight = compact ? 3.2 : 3.7;
      root.scale.setScalar(fitHeight / Math.max(size.y, size.x * 0.82, 0.001));
      root.position.multiplyScalar(root.scale.x);
      const fitted = new THREE.Box3().setFromObject(root);
      const fittedCenter = fitted.getCenter(new THREE.Vector3());
      root.position.sub(fittedCenter);
      camera.position.set(0, 0, compact ? 7.4 : 6.8);
      camera.lookAt(0, 0, 0);
      root.traverse((object) => {
        const name = object.name.toLowerCase();
        if (name.startsWith('mouth')) mouth.push(object);
        if (name.startsWith('earglow') && object instanceof THREE.Mesh) {
          glows.push(object);
          const mats = Array.isArray(object.material) ? object.material : [object.material];
          mats.forEach((mat) => { if ('emissiveIntensity' in mat) mat.emissiveIntensity = 1; });
        }
      });
      scene.add(root);
      setModelReady(true);
    }, undefined, () => { if (!disposed) setModelMissing(true); });

    const resize = () => {
      const width = Math.max(1, element.clientWidth);
      const height = Math.max(1, element.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = Math.max(compact ? 6.2 : 5.8, (compact ? 7.4 : 6.8) * Math.max(1, 1.2 / camera.aspect));
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = (now: number) => {
      if (disposed) return;
      const t = reduced ? 0 : now / 1000;
      if (root) {
        root.position.y = Math.sin(t * 1.35) * 0.075;
        root.rotation.y = reduced ? 0 : Math.sin(t * 0.32) * 0.07;
      }
      const currentMood = moodRef.current;
      mouth.forEach((part, index) => {
        const value = currentMood === 'speaking'
          ? 0.45 + levelRef.current * (0.45 + Math.abs(Math.sin(t * 13 + index)) * 1.1)
          : currentMood === 'listening' ? 0.65 + levelRef.current * 0.8 : 1;
        part.scale.y = value;
      });
      glows.forEach((mesh) => {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => { if ('emissiveIntensity' in mat) mat.emissiveIntensity = currentMood === 'listening' ? 1.2 + levelRef.current * 1.8 : currentMood === 'thinking' ? 1.7 : 1; });
      });
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [compact]);

  return (
    <div
      ref={host}
      className={`fluenty-mascot-3d ${compact ? 'compact' : ''} ${className}`}
      data-model-ready={modelReady}
      data-model-missing={modelMissing}
      role="img"
      aria-label={`Fluenty 3D companion, ${mood}`}
    />
  );
});
