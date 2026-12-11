'use client';
import { forwardRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Static illustrative aircraft. Bake the part transforms once and batch by material. */
function buildQuad() {
  const graphite = new THREE.MeshStandardMaterial({ color: '#23292a', roughness: 0.45, metalness: 0.35 });
  const ivory = new THREE.MeshStandardMaterial({ color: '#efede6', roughness: 0.5 });
  const stone = new THREE.MeshStandardMaterial({ color: '#8f8b80', roughness: 0.6 });
  const disc = new THREE.MeshBasicMaterial({ color: '#2a3030', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const rim = disc.clone();
  rim.opacity = 0.4;
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function add(material: THREE.Material, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    const batch = parts.get(material) ?? [];
    batch.push(geometry.translate(x, y, z));
    parts.set(material, batch);
  }
  add(graphite, new THREE.BoxGeometry(0.11, 0.045, 0.17));
  add(ivory, new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.05, 0.03, 0.075), 0, 0.022, -0.012);
  const arm = 0.195;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * arm * Math.SQRT1_2;
      const z = sz * arm * Math.SQRT1_2;
      const tube = new THREE.CylinderGeometry(0.009, 0.009, arm, 10);
      tube.rotateZ(-Math.atan2(x, z)).rotateX(Math.PI / 2);
      add(graphite, tube, x / 2, 0.006, z / 2);
      add(stone, new THREE.CylinderGeometry(0.019, 0.021, 0.028, 18), x, 0.02, z);
      add(disc, new THREE.CircleGeometry(0.115, 40).rotateX(-Math.PI / 2), x, 0.037, z);
      add(rim, new THREE.RingGeometry(0.111, 0.115, 48).rotateX(-Math.PI / 2), x, 0.037, z);
      add(graphite, new THREE.CylinderGeometry(0.005, 0.005, 0.07, 6), sx * 0.045, -0.05, sz * 0.04);
    }
    add(graphite, new THREE.CylinderGeometry(0.006, 0.006, 0.19, 8).rotateX(Math.PI / 2), sx * 0.045, -0.085, 0);
  }
  add(graphite, new THREE.BoxGeometry(0.03, 0.016, 0.03), 0, -0.03, 0.02);
  return Array.from(parts, ([material, geometries]) => {
    const geometry = mergeGeometries(geometries);
    geometries.forEach(part => part.dispose());
    return { material, geometry };
  });
}

const Quad = forwardRef<THREE.Group>(function Quad(_, ref) {
  const meshes = useMemo(buildQuad, []);
  useEffect(() => () => {
    for (const { material, geometry } of meshes) {
      material.dispose();
      geometry.dispose();
    }
  }, [meshes]);
  return <group ref={ref}>
    {meshes.map(({ material, geometry }) => <mesh key={material.uuid} material={material} geometry={geometry} />)}
  </group>;
});

export default Quad;
