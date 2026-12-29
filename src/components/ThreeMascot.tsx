import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Mood } from './Robot';

export type MascotHandle = { setLevel: (level: number) => void };
type Props = { mood: Mood; className?: string; compact?: boolean };

export const ThreeMascot = forwardRef<MascotHandle, Props>(function ThreeMascot(
  { mood, className = '', compact = false }, forwardedRef
) {
  const host = useRef<HTMLDivElement>(null);
  const levelRef = useRef(0);
  const moodRef = useRef(mood);
  moodRef.current = mood;
  const [modelReady, setModelReady] = useState(false);
  const [modelError, setModelError] = useState(false);

  useImperativeHandle(forwardedRef, () => ({
    setLevel: (value: number) => { levelRef.current = THREE.MathUtils.clamp(value, 0, 1); }
  }), []);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    let frame = 0;
    let root: THREE.Group | null = null;
    let head: THREE.Object3D | undefined;
    let body: THREE.Object3D | undefined;
    let arms: THREE.Object3D[] = [];
    let eyes: THREE.Object3D[] = [];
    let mouths: THREE.Object3D[] = [];
    let glows: THREE.Mesh[] = [];
    const clock = new THREE.Clock();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({
      alpha: true, antialias: true, powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    element.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xeafff6, 0x526d67, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.8);
    key.position.set(-3, 5, 7);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x8fffd4, 1.5);
    fill.position.set(4, 1, -4);
    scene.add(fill);
    const rim = new THREE.PointLight(0x55efb7, 9, 14);
    rim.position.set(3, 2, 3);
    scene.add(rim);

    const loader = new GLTFLoader();
    loader.load(
      '/models/speaker_mascot.glb',
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.geometry.dispose();
              const ms = Array.isArray(o.material) ? o.material : [o.material];
              ms.forEach((m) => m.dispose());
            }
          });
          return;
        }
        root = new THREE.Group();
        const model = gltf.scene;
        model.traverse((object) => {
          const name = object.name.toLowerCase();
          if (name.startsWith('head_')) head = object;
          if (name.startsWith('body_')) body = object;
          if (name.startsWith('arm_')) arms.push(object);
          if (name.startsWith('eye_')) eyes.push(object);
          if (name.startsWith('mouth_')) mouths.push(object);
          if (name.startsWith('earglow') && object instanceof THREE.Mesh) glows.push(object);
          if (object instanceof THREE.Mesh) {
            object.castShadow = true;
            object.receiveShadow = true;
          }
        });

        // Fit the full authored character to a stable camera frame.
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = (compact ? 3.45 : 3.8) / Math.max(size.y, size.x * 0.78, 0.001);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        root.add(model);
        scene.add(root);
        camera.position.set(0, 0, compact ? 7.3 : 6.8);
        camera.lookAt(0, 0, 0);
        setModelReady(true);
      },
      undefined,
      () => { if (!disposed) setModelError(true); }
    );

    const resize = () => {
      const width = Math.max(1, element.clientWidth);
      const height = Math.max(1, element.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = Math.max(compact ? 6.7 : 6.2, (compact ? 7.3 : 6.8) * Math.max(1, 1.15 / camera.aspect));
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animate = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();
      const t = reducedMotion ? 0 : elapsed;
      const currentMood = moodRef.current;
      const energy = levelRef.current;
      if (root) {
        const listening = currentMood === 'listening';
        const thinking = currentMood === 'thinking';
        const speaking = currentMood === 'speaking';
        const idleBob = Math.sin(t * 1.55) * 0.055;
        root.position.y = idleBob + (speaking ? Math.sin(t * 8) * 0.025 : 0);
        root.rotation.y = Math.sin(t * 0.38) * (listening ? 0.16 : 0.075);
        root.rotation.x = listening ? -0.055 : thinking ? 0.045 : Math.sin(t * 0.7) * 0.018;
      }
      if (head) {
        const listening = currentMood === 'listening';
        const thinking = currentMood === 'thinking';
        head.rotation.y = Math.sin(t * (thinking ? 0.8 : 0.55)) * (listening ? 0.13 : 0.07);
        head.rotation.x = thinking ? -0.12 + Math.sin(t * 1.4) * 0.025 : listening ? 0.09 : Math.sin(t * 0.9) * 0.025;
      }
      if (body) {
        body.rotation.z = currentMood === 'speaking' ? Math.sin(t * 5) * 0.025 : Math.sin(t * 1.1) * 0.012;
      }
      arms.forEach((arm, index) => {
        const side = index === 0 ? 1 : -1;
        const gesture = currentMood === 'speaking' ? Math.sin(t * 3.8 + index * Math.PI) * 0.18
          : currentMood === 'listening' ? Math.sin(t * 2 + index) * 0.07
          : currentMood === 'thinking' ? side * 0.09 : Math.sin(t * 1.1 + index) * 0.025;
        arm.rotation.z = gesture;
      });
      const blink = Math.pow(Math.max(0, Math.cos(t * 0.72)), 80);
      eyes.forEach((eye) => { eye.scale.y = 1 - blink * 0.88; });
      mouths.forEach((part, index) => {
        const talking = currentMood === 'speaking';
        const pulse = talking ? 0.7 + Math.abs(Math.sin(t * 10 + index * 0.7)) * (0.6 + energy * 0.9)
          : currentMood === 'listening' ? 0.85 + energy * 0.18 : 1;
        part.scale.y = pulse;
      });
      glows.forEach((mesh) => {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => {
          if ('emissiveIntensity' in mat) {
            mat.emissiveIntensity = currentMood === 'listening' ? 1.2 + energy * 2
              : currentMood === 'thinking' ? 2.1 + Math.sin(t * 4) * 0.35
              : currentMood === 'speaking' ? 1.5 + Math.abs(Math.sin(t * 8)) * 0.8 : 1.1;
          }
        });
      });
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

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
      data-model-error={modelError}
      role="img"
      aria-label={`Fluenty interactive 3D companion, ${mood}`}
    >
      {!modelReady && <span className="mascot-loading" role="status">{modelError ? '3D companion unavailable' : 'Waking up…'}</span>}
    </div>
  );
});
