'use client';
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BASE, CENTER, SIZE, STEP, buildSite } from './terrain';
import { STATE } from './state';

/**
 * The carved site model: terraced top, strata walls, a contact shadow and a shadow-only floor.
 * Shader additions are injected into MeshStandardMaterial so lighting, shadows and fog stay three's own.
 *
 * uLevel: the intro "stacks" the model. Every vertex above the level is held at the level, so terraces appear one
 * layer at a time, like a contour model being assembled. Shadows use matching depth materials.
 */

const LEVEL_VERTEX = /* glsl */ `
  uniform float uLevel;
  varying vec3 vWPos;
  varying vec3 vWNormal;
`;

function patchVertex(shader: THREE.WebGLProgramParametersWithUniforms, withNormal: boolean) {
  shader.vertexShader = LEVEL_VERTEX + shader.vertexShader;
  if (withNormal)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
       if (position.y > uLevel + 0.01) objectNormal = vec3(0.0, 1.0, 0.0);`,
    );
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
     if (transformed.y > uLevel) transformed.y = uLevel;
     vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
     vWNormal = normalize(mat3(modelMatrix) * ${withNormal ? 'objectNormal' : 'vec3(0.0, 1.0, 0.0)'});`,
  );
}

type Uniforms = { uLevel: { value: number }; uGrid: { value: number } };

/** Per frame: the intro level and the plateau grid, from the shared state. */
function applyState(u: Uniforms, maxH: number) {
  const b = STATE.build;
  u.uLevel.value = b >= 1 ? 1e4 : -0.001 + b * maxH;
  u.uGrid.value = STATE.grid;
}

export default function SiteModel({ grid }: { grid: number }) {
  const geo = useMemo(() => buildSite(grid), [grid]);
  const maxH = geo.layers * STEP + STEP;

  const { top, skirt, topDepth, skirtDepth, uniforms } = useMemo(() => {
    const uniforms = {
      uLevel: { value: 0 },
      uGrid: { value: 0 },
      uStone: { value: new THREE.Color('#cfc9bd') },
      uInk: { value: new THREE.Color('#1c2220') },
      uS1: { value: new THREE.Color('#d5d1c7') },
      uS2: { value: new THREE.Color('#c3beb2') },
      uS3: { value: new THREE.Color('#a39e92') },
    };

    const top = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
    top.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      patchVertex(shader, true);
      shader.fragmentShader =
        `uniform float uGrid; uniform vec3 uStone; uniform vec3 uInk;
         varying vec3 vWPos; varying vec3 vWNormal;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // risers read as cut stone, treads as ivory
           float riser = 1.0 - smoothstep(0.6, 0.92, vWNormal.y);
           diffuseColor.rgb = mix(diffuseColor.rgb, uStone, riser * 0.85);
           // a graphite hairline where each riser meets the tread above it
           float lip = smoothstep(0.86, 0.93, vWNormal.y) * (1.0 - smoothstep(0.93, 0.985, vWNormal.y));
           diffuseColor.rgb = mix(diffuseColor.rgb, uInk, lip * 0.35 * step(0.5, vWPos.y));
           // survey grid on the plateau, aligned to the record's origin (the take-off point): 10 m and 50 m
           float plate = 1.0 - smoothstep(0.05, 0.6, vWPos.y);
           vec2 g = vWPos.xz / 10.0;
           vec2 fw = max(fwidth(g), vec2(1e-4));
           vec2 a = abs(fract(g - 0.5) - 0.5) / fw;
           float minor = (1.0 - min(min(a.x, a.y), 1.0)) * (1.0 - smoothstep(0.12, 0.45, max(fw.x, fw.y)));
           vec2 G = vWPos.xz / 50.0;
           vec2 FW = max(fwidth(G), vec2(1e-4));
           vec2 b = abs(fract(G - 0.5) - 0.5) / (FW * 1.6);
           float major = (1.0 - min(min(b.x, b.y), 1.0)) * (1.0 - smoothstep(0.1, 0.4, max(FW.x, FW.y)));
           diffuseColor.rgb = mix(diffuseColor.rgb, uInk, max(minor * 0.1, major * 0.2) * plate * uGrid);`,
        );
    };

    const skirt = new THREE.MeshStandardMaterial({ color: '#c9c5b9', roughness: 1, metalness: 0, side: THREE.DoubleSide });
    skirt.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      patchVertex(shader, false);
      shader.fragmentShader =
        `uniform vec3 uS1; uniform vec3 uS2; uniform vec3 uS3; uniform vec3 uStone;
         varying vec3 vWPos; varying vec3 vWNormal;
         float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float yy = vWPos.y + ${BASE.toFixed(1)};
           // strata: uneven bands with a slight wave, so they read as sediment rather than stripes
           float wave = 0.9 * sin(vWPos.x * 0.045 + vWPos.z * 0.031) + 0.5 * sin(vWPos.x * 0.13 - vWPos.z * 0.11);
           float q = (yy + wave) / 2.6;
           float band = floor(q);
           float r = h1(band);
           vec3 c = mix(uS1, uS2, step(0.45, r));
           c = mix(c, uS3, step(0.86, r));
           float seam = 1.0 - smoothstep(0.0, 0.06, abs(fract(q) - 0.5) - 0.44);
           c *= 1.0 - 0.06 * seam;
           c *= mix(0.9, 1.0, smoothstep(0.0, ${BASE.toFixed(1)}, yy));
           // above the plateau the wall carries the riser colour of the terraces it cuts through
           c = mix(c, uStone, step(${BASE.toFixed(1)} + 0.02, yy) * 0.7);
           diffuseColor.rgb = c;`,
        );
    };

    const depthPatch = (m: THREE.MeshDepthMaterial) => {
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = 'uniform float uLevel;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           if (transformed.y > uLevel) transformed.y = uLevel;`,
        );
      };
      return m;
    };
    const topDepth = depthPatch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    const skirtDepth = depthPatch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    return { top, skirt, topDepth, skirtDepth, uniforms };
  }, []);

  // Soft contact shadow under the block, generated once.
  const contact = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.filter = 'blur(12px)';
    g.fillStyle = 'rgba(30,34,32,1)';
    g.fillRect(22, 22, 84, 84);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useEffect(
    () => () => {
      geo.top.dispose();
      geo.skirt.dispose();
      top.dispose();
      skirt.dispose();
      topDepth.dispose();
      skirtDepth.dispose();
      contact.dispose();
    },
    [geo, top, skirt, topDepth, skirtDepth, contact],
  );

  useFrame(() => applyState(uniforms, maxH));

  return (
    <group>
      <mesh geometry={geo.top} material={top} customDepthMaterial={topDepth} castShadow receiveShadow />
      <mesh geometry={geo.skirt} material={skirt} customDepthMaterial={skirtDepth} castShadow receiveShadow />
      <mesh position={[CENTER.x, -BASE + 0.05, CENTER.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
        <planeGeometry args={[SIZE * 1.5, SIZE * 1.5]} />
        <meshBasicMaterial map={contact} transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <mesh position={[CENTER.x, -BASE, CENTER.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6000, 6000]} />
        <shadowMaterial opacity={0.11} />
      </mesh>
    </group>
  );
}
