'use client';
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BASE, CENTER, PLINTH, SIZE, STEP, buildSite } from './terrain';
import { STATE } from './state';

/**
 * The carved site model: terraced top, strata walls, a contact shadow and a shadow-only floor.
 * Shader additions are injected into the terrain materials so lighting, shadows and fog stay three's own.
 *
 * uLevel: the intro "stacks" the model. Every vertex above the level is held at the level, so terraces appear one
 * layer at a time, like a contour model being assembled. Shadows use matching depth materials.
 *
 * uFlat: for the CadastraAI chapter the hills press down into the plane of the plateau, so the model becomes a flat
 * map for the orthoimage. Everything printed on the terrain (contours, tool marks, grid) is computed from the height
 * before flattening (vH) and the original normal, so the contour map stays printed on the flattened sheet.
 */

const LEVEL_VERTEX = /* glsl */ `
  uniform float uLevel;
  uniform float uFlat;
  varying vec3 vWPos;
  varying vec3 vWNormal;
  varying float vH;
`;

/**
 * Stone grain from one pre-baked tileable noise texture: a single lookup per fragment instead of evaluating value
 * noise in the shader (that cost an integrated GPU a pixel-ratio step). R: three octaves of grain, 32 units per tile;
 * G: one smooth octave, 16 units per tile.
 */
const NOISE_GLSL = /* glsl */ `
  uniform sampler2D tGrain;
  float vn(vec2 p) { return texture2D(tGrain, p / 16.0).g; }
  float grain(vec2 p) { return texture2D(tGrain, p / 32.0).r; }
`;

function makeGrain() {
  const N = 256;
  let seed = 7289;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // periodic value noise with `cells` lattice cells across the tile
  const octave = (cells: number) => {
    const lat = Float32Array.from({ length: cells * cells }, rnd);
    const out = new Float32Array(N * N);
    const f = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const gx = (x / N) * cells;
        const gy = (y / N) * cells;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        const fx = f(gx - ix);
        const fy = f(gy - iy);
        const at = (i: number, j: number) => lat[((j + cells) % cells) * cells + ((i + cells) % cells)];
        const a = at(ix, iy);
        const b = at(ix + 1, iy);
        const c = at(ix, iy + 1);
        const d = at(ix + 1, iy + 1);
        out[y * N + x] = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
      }
    return out;
  };
  const o1 = octave(32);
  const o2 = octave(64);
  const o3 = octave(256);
  const o4 = octave(16);
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = Math.round((o1[i] * 0.55 + o2[i] * 0.3 + o3[i] * 0.15) * 255);
    data[i * 4 + 1] = Math.round(o4[i] * 255);
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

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
     vH = transformed.y;
     if (transformed.y > 0.0) transformed.y *= 1.0 - uFlat;
     vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
     vWNormal = normalize(mat3(modelMatrix) * ${withNormal ? 'objectNormal' : 'vec3(0.0, 1.0, 0.0)'});`,
  );
}

type Uniforms = {
  uLevel: { value: number };
  uFlat: { value: number };
  uGrid: { value: number };
  uMap: { value: number };
  uClose: { value: number };
};

/** Per frame: the intro level and the plateau grid, from the shared state. */
function applyState(u: Uniforms, maxH: number) {
  const b = STATE.build;
  u.uLevel.value = b >= 1 ? 1e4 : -0.001 + b * maxH;
  u.uFlat.value = STATE.flat;
  u.uGrid.value = STATE.grid;
  u.uMap.value = STATE.map;
  u.uClose.value = STATE.follow;
}

export default function SiteModel({ grid }: { grid: number }) {
  const geo = useMemo(() => buildSite(grid), [grid]);
  const maxH = geo.layers * STEP + STEP;

  const { top, skirt, topDepth, skirtDepth, uniforms } = useMemo(() => {
    const uniforms = {
      tGrain: { value: makeGrain() },
      uLevel: { value: 0 },
      uFlat: { value: 0 },
      uGrid: { value: 0 },
      uMap: { value: 0 },
      uClose: { value: 0 },
      uPaper: { value: new THREE.Color('#f3f1ea') },
      uStone: { value: new THREE.Color('#c4bdae') },
      uInk: { value: new THREE.Color('#1c2220') },
      uS1: { value: new THREE.Color('#d8d3c7') },
      uS2: { value: new THREE.Color('#beb7a8') },
      uS3: { value: new THREE.Color('#968f80') },
    };

    const top = new THREE.MeshLambertMaterial({ vertexColors: true });
    top.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      patchVertex(shader, true);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'attribute float aOcc;\nvarying float vOcc;\nvoid main() {\n  vOcc = aOcc;');
      shader.fragmentShader =
        `uniform float uGrid; uniform float uMap; uniform float uClose; uniform float uFlat; uniform vec3 uStone; uniform vec3 uInk; uniform vec3 uPaper;
         varying vec3 vWPos; varying vec3 vWNormal; varying float vOcc; varying float vH;
         ${NOISE_GLSL}\n` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
           // stone grain: a few percent of value, coarser on the treads than the cut faces
           float gr = grain(vWPos.xz * 0.42);
           // In the close flight view, distinguish the flat treads from the cut faces.
           // Interpolated vertex normals alone spread a single edge across several metres.
           float level = vH / ${STEP.toFixed(2)};
           float bevel = abs(fract(level + 0.5) - 0.5);
           float cut = smoothstep(0.007, 0.055 + fwidth(level), bevel);
           float riser = mix(1.0 - smoothstep(0.6, 0.92, vWNormal.y), cut, uClose);
           vec3 face = normalize(vec3(vWNormal.x * cut, mix(1.0, 0.32, cut), vWNormal.z * cut));
           diffuseColor.rgb *= 0.95 + 0.08 * gr;
           // risers read as cut stone: horizontal tool marks and a darker body
           float phase = vH * 11.0 + vn(vWPos.xz * 0.8) * 3.0;
           float chisel = 0.5 + 0.5 * sin(phase) * (1.0 - smoothstep(1.0, 3.14, fwidth(phase)));
           vec3 stone = uStone * (0.95 + 0.05 * chisel) * (0.94 + 0.1 * gr);
           diffuseColor.rgb = mix(diffuseColor.rgb, stone, riser * 0.88);
           // a graphite hairline where each riser meets the tread above it
           float lip = smoothstep(0.86, 0.93, vWNormal.y) * (1.0 - smoothstep(0.93, 0.985, vWNormal.y));
           diffuseColor.rgb = mix(diffuseColor.rgb, uInk, lip * 0.4 * step(0.5, vH));
           // survey grid on the plateau, aligned to the record's origin (the take-off point): 10 m and 50 m
           // uniform branches: the grid and the map cost nothing while they are off
           if (uGrid > 0.001) {
             float plate = 1.0 - smoothstep(0.05, 0.6, vH);
             vec2 g = vWPos.xz / 10.0;
             vec2 fw = max(fwidth(g), vec2(1e-4));
             vec2 a = abs(fract(g - 0.5) - 0.5) / fw;
             float minor = (1.0 - min(min(a.x, a.y), 1.0)) * (1.0 - smoothstep(0.12, 0.45, max(fw.x, fw.y)));
             vec2 G = vWPos.xz / 50.0;
             vec2 FW = max(fwidth(G), vec2(1e-4));
             vec2 b = abs(fract(G - 0.5) - 0.5) / (FW * 1.6);
             float major = (1.0 - min(min(b.x, b.y), 1.0)) * (1.0 - smoothstep(0.1, 0.4, max(FW.x, FW.y)));
             diffuseColor.rgb = mix(diffuseColor.rgb, uInk, max(minor * 0.1, major * 0.2) * plate * uGrid);
           }
           // map mode: the model becomes its own contour map. Paper on the treads, ink on the risers (each riser is
           // one contour), every fifth contour heavier, a little hill-shade kept from the baked occlusion.
           if (uMap > 0.001) {
             float idx = 1.0 - smoothstep(0.03, 0.09, abs(fract(vH / ${(STEP * 5).toFixed(2)} + 0.5) - 0.5));
             float contour = riser * (0.45 + 0.4 * idx);
             vec3 paper = uPaper * mix(0.97, 1.0, vOcc);
             vec3 mapped = mix(paper, uInk, contour);
             diffuseColor.rgb = mix(diffuseColor.rgb, mapped, uMap);
           }`,
          )
          .replace(
            '#include <normal_fragment_begin>',
            `#include <normal_fragment_begin>
             normal = normalize(mix(normal, mat3(viewMatrix) * face, uClose * 0.65));
             // pressed flat, the sheet is lit as a sheet; a trace of the old relief stays as printed hill-shade
             normal = normalize(mix(normal, mat3(viewMatrix) * vec3(0.0, 1.0, 0.0), uFlat * 0.85));`,
          )
          .replace(
            '#include <shadowmap_pars_fragment>',
            `#include <shadowmap_pars_fragment>
             #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
             // Linear comparison sampling already filters four depth texels. One lookup keeps a
             // cut-paper edge on the matte terrain. Other surfaces retain the studio's softer shadow.
             float terraceShadow(sampler2DShadow map, vec2 mapSize, float intensity, float bias, float radius, vec4 coord) {
               vec3 uvz = coord.xyz / coord.w;
               #ifdef USE_REVERSED_DEPTH_BUFFER
                 uvz.z -= bias;
               #else
                 uvz.z += bias;
               #endif
               if (any(lessThan(uvz.xy, vec2(0.0))) || any(greaterThan(uvz, vec3(1.0)))) return 1.0;
               return mix(1.0, texture(map, uvz), intensity);
             }
             #define getShadow terraceShadow
             #endif`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
           // the map flattens the light: paper reads as paper from any side
           totalEmissiveRadiance += diffuseColor.rgb * 0.38 * uMap;`,
          );
    };

    const skirt = new THREE.MeshStandardMaterial({ color: '#c9c5b9', roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    skirt.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      patchVertex(shader, false);
      shader.fragmentShader =
        `uniform vec3 uS1; uniform vec3 uS2; uniform vec3 uS3; uniform vec3 uStone; uniform float uMap; uniform vec3 uPaper;
         varying vec3 vWPos; varying vec3 vWNormal;
         float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
         ${NOISE_GLSL}\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float yy = vWPos.y + ${BASE.toFixed(1)};
           float along = vWPos.x + vWPos.z;
           // strata: a few broad sediment beds of uneven thickness that dip gently, with fine laminae inside each
           float wave = 1.6 * sin(along * 0.018) + 0.6 * sin(along * 0.061 + 1.3);
           float q = (yy + wave) / 5.2;
           float bed = floor(q);
           float r = h1(bed + 3.0);
           vec3 c = mix(uS1, uS2, smoothstep(0.35, 0.65, r));
           c = mix(c, uS3, step(0.84, r) * 0.85);
           float lam = 0.5 + 0.5 * sin((yy + wave * 0.6) * 9.0 + vn(vec2(along * 0.05, yy)) * 2.0);
           c *= 0.985 + 0.02 * lam;
           // the seam between beds is a slightly recessed dark line
           float seam = 1.0 - smoothstep(0.0, 0.05, min(fract(q), 1.0 - fract(q)));
           c *= 1.0 - 0.1 * seam;
           c *= 0.95 + 0.08 * grain(vec2(along * 0.35, yy * 0.9));
           // darker toward the foot, where it meets the base
           c *= mix(0.84, 1.0, smoothstep(0.0, ${(BASE * 0.6).toFixed(1)}, yy));
           // above the plateau the wall carries the riser colour of the terraces it cuts through
           c = mix(c, uStone, step(${BASE.toFixed(1)} + 0.02, yy) * 0.75);
           c = mix(c, uPaper * 0.93, uMap * 0.6);
           diffuseColor.rgb = c;`,
        );
    };

    const depthPatch = (m: THREE.MeshDepthMaterial) => {
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = 'uniform float uLevel;\nuniform float uFlat;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           if (transformed.y > uLevel) transformed.y = uLevel;
           if (transformed.y > 0.0) transformed.y *= 1.0 - uFlat;`,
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
      uniforms.tGrain.value.dispose();
    },
    [geo, top, skirt, topDepth, skirtDepth, contact, uniforms],
  );

  useFrame(() => applyState(uniforms, maxH));

  return (
    <group>
      <mesh geometry={geo.top} material={top} customDepthMaterial={topDepth} castShadow receiveShadow />
      <mesh geometry={geo.skirt} material={skirt} customDepthMaterial={skirtDepth} castShadow receiveShadow />
      {/* a graphite base, slightly larger than the block, as an architectural model is mounted */}
      <mesh position={[CENTER.x, -BASE - PLINTH / 2, CENTER.z]} castShadow receiveShadow>
        <boxGeometry args={[SIZE + 14, PLINTH, SIZE + 14]} />
        <meshStandardMaterial color="#2c302e" roughness={0.62} metalness={0} />
      </mesh>
      <mesh position={[CENTER.x, -BASE - PLINTH + 0.05, CENTER.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
        <planeGeometry args={[SIZE * 1.6, SIZE * 1.6]} />
        <meshBasicMaterial map={contact} transparent opacity={0.34} depthWrite={false} />
      </mesh>
      <mesh position={[CENTER.x, -BASE - PLINTH, CENTER.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6000, 6000]} />
        <shadowMaterial opacity={0.11} />
      </mesh>
    </group>
  );
}
