'use client';
import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';

/**
 * An illustrative quadcopter, about 0.55 m motor to motor, built from primitives. It is not a model of any aircraft
 * Manan built or flew, and the page labels it as illustrative. Rotors are drawn as the translucent discs a spinning
 * propeller shows to the eye, so the model needs no animation frames when the page is idle.
 * Forward is -z.
 */
const Quad = forwardRef<THREE.Group>(function Quad(_, ref) {
  const parts = useMemo(() => {
    const graphite = new THREE.MeshStandardMaterial({ color: '#23292a', roughness: 0.45, metalness: 0.35 });
    const ivory = new THREE.MeshStandardMaterial({ color: '#efede6', roughness: 0.5, metalness: 0 });
    const stone = new THREE.MeshStandardMaterial({ color: '#8f8b80', roughness: 0.6, metalness: 0.2 });
    const disc = new THREE.MeshBasicMaterial({ color: '#2a3030', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    const rim = new THREE.MeshBasicMaterial({ color: '#2a3030', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });

    const arm = 0.195; // m from centre to motor along the diagonal
    const motors: [number, number][] = [
      [arm * Math.SQRT1_2, -arm * Math.SQRT1_2],
      [-arm * Math.SQRT1_2, -arm * Math.SQRT1_2],
      [arm * Math.SQRT1_2, arm * Math.SQRT1_2],
      [-arm * Math.SQRT1_2, arm * Math.SQRT1_2],
    ];
    return {
      graphite,
      ivory,
      stone,
      disc,
      rim,
      motors,
      body: new THREE.BoxGeometry(0.11, 0.045, 0.17),
      canopy: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      armGeo: new THREE.CylinderGeometry(0.009, 0.009, arm, 10),
      motorGeo: new THREE.CylinderGeometry(0.019, 0.021, 0.028, 18),
      discGeo: new THREE.CircleGeometry(0.115, 40),
      rimGeo: new THREE.RingGeometry(0.111, 0.115, 48),
      legGeo: new THREE.CylinderGeometry(0.005, 0.005, 0.07, 6),
      skidGeo: new THREE.CylinderGeometry(0.006, 0.006, 0.19, 8),
      sensorGeo: new THREE.BoxGeometry(0.03, 0.016, 0.03),
    };
  }, []);

  const { motors } = parts;
  return (
    <group ref={ref}>
      <mesh geometry={parts.body} material={parts.graphite} />
      <mesh geometry={parts.canopy} material={parts.ivory} position={[0, 0.022, -0.012]} scale={[0.05, 0.03, 0.075]} />
      {motors.map(([x, z], i) => {
        const len = Math.hypot(x, z);
        const ang = Math.atan2(x, z);
        return (
          <group key={i}>
            <mesh
              geometry={parts.armGeo}
              material={parts.graphite}
              position={[x / 2, 0.006, z / 2]}
              rotation={[Math.PI / 2, 0, -ang]}
              scale={[1, len / 0.195, 1]}
            />
            <mesh geometry={parts.motorGeo} material={parts.stone} position={[x, 0.02, z]} />
            <mesh geometry={parts.discGeo} material={parts.disc} position={[x, 0.037, z]} rotation={[-Math.PI / 2, 0, 0]} />
            <mesh geometry={parts.rimGeo} material={parts.rim} position={[x, 0.037, z]} rotation={[-Math.PI / 2, 0, 0]} />
          </group>
        );
      })}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={parts.legGeo} material={parts.graphite} position={[0.045 * s, -0.05, -0.04]} />
          <mesh geometry={parts.legGeo} material={parts.graphite} position={[0.045 * s, -0.05, 0.04]} />
          <mesh geometry={parts.skidGeo} material={parts.graphite} position={[0.045 * s, -0.085, 0]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      ))}
      <mesh geometry={parts.sensorGeo} material={parts.stone} position={[0, -0.03, 0.02]} />
    </group>
  );
});

export default Quad;
