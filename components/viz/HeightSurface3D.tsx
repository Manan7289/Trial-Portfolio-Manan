'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Heights } from './HeightExplorer';

/**
 * The tile's satellite image draped over a real height grid (128 × 128, about 2.6 m cells), either the LiDAR truth or the
 * prediction. Rendered on demand: frames are drawn only while the view is being moved.
 */
export default function HeightSurface3D({ id, heights }: { id: string; heights: Heights }) {
  const host = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<'pred' | 'gt'>('pred');
  const setZ = useRef<(which: 'pred' | 'gt') => void>(() => {});

  useEffect(() => {
    const el = host.current!;
    const W = el.clientWidth;
    const H = Math.round(W * 0.75);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(W, H);
    renderer.setClearColor(0x161b1a);
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', '3D height surface; drag to orbit, scroll to zoom');
    renderer.domElement.setAttribute('role', 'img');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, W / H, 1, 5000);
    const size = 338; // 512 px × 0.66 m
    camera.position.set(0, -size * 0.95, size * 0.75);
    camera.up.set(0, 0, 1);

    const n = heights.grid;
    const geo = new THREE.PlaneGeometry(size, size, n - 1, n - 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const apply = (which: 'pred' | 'gt') => {
      const arr = heights[which];
      for (let k = 0; k < n * n; k++) {
        const v = arr[k];
        pos.setZ(k, Number.isNaN(v) ? 0 : v);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    };
    apply('pred');

    const tex = new THREE.TextureLoader().load(`/work/depth-wizard/${id}-rgb.webp`, () => draw());
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
    scene.add(mesh);
    scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-200, -300, 400);
    scene.add(sun);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 80;
    controls.maxDistance = 900;
    const draw = () => renderer.render(scene, camera);
    controls.addEventListener('change', draw);
    setZ.current = (which) => {
      apply(which);
      draw();
    };
    draw();

    const onResize = () => {
      const w = el.clientWidth;
      const h = Math.round(w * 0.75);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      draw();
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      controls.dispose();
      geo.dispose();
      tex.dispose();
      (mesh.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      el.removeChild(renderer.domElement);
    };
  }, [id, heights]);

  return (
    <div className="plate border border-plate-rule rounded-[2px] p-3">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="seg" role="group" aria-label="Height source">
          {(['pred', 'gt'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={src === k}
              onClick={() => {
                setSrc(k);
                setZ.current(k);
              }}
            >
              {k === 'pred' ? 'Predicted' : 'LiDAR truth'}
            </button>
          ))}
        </div>
        <p className="t-small text-plate-ink-2">Drag to orbit · scroll to zoom · heights not exaggerated</p>
      </div>
      <div ref={host} className="w-full" />
    </div>
  );
}
