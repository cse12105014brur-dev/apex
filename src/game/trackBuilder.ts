import * as THREE from 'three';
import { MinimapPoint } from './types';
import { ProceduralTextureSet } from './textures';
import { BIOME_CONFIGS, BiomeVisualConfig, LevelConfig, TrackHarmonics } from './levels';

export interface TrackSample {
  t: number; // 0..1
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  curvature: number;
}

export interface BoostPad {
  t: number;
  lateralOffset: number;
  position: THREE.Vector3;
  radius: number;
}

export interface CircuitTrack {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  roadWidth: number;
  barrierHalfWidth: number;
  totalLength: number;
  boostPads: BoostPad[];
  minimapPoints: MinimapPoint[];
  minimapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  startLightMats: THREE.MeshStandardMaterial[];
  floodlightMats: THREE.MeshStandardMaterial[];
  setFloodlights: (on: boolean) => void;
  setStartLights: (litRedCount: number, isGreen: boolean) => void;
  sampleAtProgress: (t: number, outPos: THREE.Vector3, outTan: THREE.Vector3, outRight: THREE.Vector3) => void;
  findClosestSampleIndex: (pos: THREE.Vector3, hintIndex?: number) => number;
  projectToMinimap: (x: number, z: number) => MinimapPoint;
  dispose: () => void;
}

const CURB_WIDTH = 1.35;
const SAMPLE_COUNT = 520;

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateCircuitControlPoints(h: TrackHarmonics): THREE.Vector3[] {
  const numPts = 28;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < numPts; i++) {
    const theta = (i / numPts) * Math.PI * 2;
    const r =
      h.baseRadius +
      h.amp1 * Math.cos(h.freq1 * theta + h.phase1) +
      h.amp2 * Math.sin(h.freq2 * theta + h.phase2) +
      h.amp3 * Math.cos(h.freq3 * theta + h.phase3);
    const safeR = Math.max(85, r);
    const x = Math.cos(theta) * safeR * h.scaleX;
    const z = Math.sin(theta) * safeR * h.scaleZ;
    // Smooth rolling elevation (starts near y=0 around theta=0 so grid & grandstand sit cleanly)
    const startFlatten = 1 - Math.exp(-Math.pow(Math.sin(theta * 0.5), 2) * 14);
    const rawElev =
      h.elevAmp1 * (0.5 + 0.5 * Math.sin(h.elevFreq1 * theta + h.phase1 * 0.5)) +
      h.elevAmp2 * Math.sin(h.elevFreq2 * theta + h.phase2);
    const y = Math.max(0, rawElev * startFlatten);
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

function createBiomeCurbTexture(primary: string, secondary: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 128, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 125, 128, 3);
  ctx.fillRect(0, 253, 128, 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createBiomeBarrierTexture(accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(28, 0, 14, 256);
  ctx.fillRect(68, 0, 14, 256);
  ctx.fillStyle = accent;
  ctx.fillRect(92, 0, 36, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(92, 128, 36, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSkyscraperTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1222';
  ctx.fillRect(0, 0, 256, 512);

  const rand = seededRand(8871);
  for (let y = 12; y < 500; y += 16) {
    for (let x = 10; x < 246; x += 20) {
      const lit = rand();
      if (lit > 0.34) {
        ctx.fillStyle =
          lit > 0.88 ? '#38bdf8' : lit > 0.72 ? '#fbbf24' : lit > 0.55 ? '#e2e8f0' : '#60a5fa';
        ctx.fillRect(x, y, 12, 9);
      } else {
        ctx.fillStyle = '#141d33';
        ctx.fillRect(x, y, 12, 9);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildRibbonGeometry(
  samples: TrackSample[],
  offsetLeft: number,
  offsetRight: number,
  yOffset: number,
  uvVRepeat: number,
): THREE.BufferGeometry {
  const n = samples.length;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const normals = new Float32Array((n + 1) * 2 * 3);
  const uvs = new Float32Array((n + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const vCoord = (i / n) * uvVRepeat;

    const lx = s.point.x + s.right.x * offsetLeft;
    const ly = s.point.y + yOffset;
    const lz = s.point.z + s.right.z * offsetLeft;

    const rx = s.point.x + s.right.x * offsetRight;
    const ry = s.point.y + yOffset;
    const rz = s.point.z + s.right.z * offsetRight;

    const vi = i * 2;
    positions[vi * 3] = lx;
    positions[vi * 3 + 1] = ly;
    positions[vi * 3 + 2] = lz;

    positions[(vi + 1) * 3] = rx;
    positions[(vi + 1) * 3 + 1] = ry;
    positions[(vi + 1) * 3 + 2] = rz;

    normals[vi * 3] = 0;
    normals[vi * 3 + 1] = 1;
    normals[vi * 3 + 2] = 0;
    normals[(vi + 1) * 3] = 0;
    normals[(vi + 1) * 3 + 1] = 1;
    normals[(vi + 1) * 3 + 2] = 0;

    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = vCoord;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = vCoord;

    if (i < n) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWallGeometry(
  samples: TrackSample[],
  lateralOffset: number,
  height: number,
  baseYOffset: number,
  uvVRepeat: number,
  flipSide: boolean,
): THREE.BufferGeometry {
  const n = samples.length;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const uvs = new Float32Array((n + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const vCoord = (i / n) * uvVRepeat;

    const x = s.point.x + s.right.x * lateralOffset;
    const y0 = s.point.y + baseYOffset;
    const y1 = y0 + height;
    const z = s.point.z + s.right.z * lateralOffset;

    const vi = i * 2;
    positions[vi * 3] = x;
    positions[vi * 3 + 1] = y0;
    positions[vi * 3 + 2] = z;

    positions[(vi + 1) * 3] = x;
    positions[(vi + 1) * 3 + 1] = y1;
    positions[(vi + 1) * 3 + 2] = z;

    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = vCoord;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = vCoord;

    if (i < n) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      if (flipSide) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addBiomeScenery(
  group: THREE.Group,
  biome: BiomeVisualConfig,
  cx: number,
  cz: number,
  barrierHalfWidth: number,
  groundHeightAt: (x: number, z: number) => { y: number; distToTrack: number },
  rand: () => number,
  disposables: { dispose: () => void }[],
): void {
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  const placeInstancedPairs = (
    count: number,
    minClearance: number,
    maxY: number,
    meshes: THREE.InstancedMesh[],
    scaleFn: () => [number, number, number],
    colorFn?: (idx: number) => void,
    yEmbed = -0.15,
  ) => {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 10) {
      attempts++;
      const x = cx + (rand() - 0.5) * 900;
      const z = cz + (rand() - 0.5) * 900;
      const { y, distToTrack } = groundHeightAt(x, z);
      if (distToTrack < barrierHalfWidth + minClearance) continue;
      if (y > maxY || y < -1.8) continue;

      const [sx, sy, sz] = scaleFn();
      dummy.position.set(x, y + yEmbed, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      for (const m of meshes) {
        m.setMatrixAt(placed, dummy.matrix);
      }
      if (colorFn) colorFn(placed);
      placed++;
    }
    for (const m of meshes) {
      m.count = placed;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    }
  };

  switch (biome.propStyle) {
    case 'pine': {
      const trunkGeo = new THREE.CylinderGeometry(0.26, 0.44, 2.8, 7);
      trunkGeo.translate(0, 1.4, 0);
      const lowerGeo = new THREE.ConeGeometry(2.6, 5.4, 8);
      lowerGeo.translate(0, 4.9, 0);
      const upperGeo = new THREE.ConeGeometry(1.85, 4.6, 8);
      upperGeo.translate(0, 8.1, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3526, roughness: 0.94 });
      const lowMat = new THREE.MeshStandardMaterial({ color: 0x1e4229, roughness: 0.86 });
      const highMat = new THREE.MeshStandardMaterial({ color: 0x2a5735, roughness: 0.84 });
      const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, 260);
      const lInst = new THREE.InstancedMesh(lowerGeo, lowMat, 260);
      const uInst = new THREE.InstancedMesh(upperGeo, highMat, 260);
      tInst.castShadow = true;
      lInst.castShadow = true;
      uInst.castShadow = true;
      placeInstancedPairs(
        260,
        14,
        36,
        [tInst, lInst, uInst],
        () => {
          const s = 0.85 + rand() * 0.5;
          return [s, s * (0.9 + rand() * 0.28), s];
        },
        (i) => {
          tint.setHSL(0.35 + (rand() - 0.5) * 0.05, 0.36, 0.22 + rand() * 0.12);
          lInst.setColorAt(i, tint);
          tint.offsetHSL(0, 0.03, 0.06);
          uInst.setColorAt(i, tint);
        },
      );
      disposables.push(trunkGeo, lowerGeo, upperGeo, trunkMat, lowMat, highMat);
      break;
    }

    case 'mesa_cactus': {
      // Sculpted desert red mesas + tall desert saguaro cacti
      const mesaGeo = new THREE.CylinderGeometry(6.5, 11.5, 16, 7);
      mesaGeo.translate(0, 8, 0);
      const mesaMat = new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.9, flatShading: true });
      const mesaInst = new THREE.InstancedMesh(mesaGeo, mesaMat, 65);
      mesaInst.receiveShadow = true;
      placeInstancedPairs(
        65,
        28,
        80,
        [mesaInst],
        () => [0.8 + rand() * 1.6, 0.7 + rand() * 1.9, 0.8 + rand() * 1.6],
        (i) => {
          tint.setHSL(0.05 + (rand() - 0.5) * 0.03, 0.58, 0.36 + rand() * 0.14);
          mesaInst.setColorAt(i, tint);
        },
        -1.2,
      );

      const stemGeo = new THREE.CylinderGeometry(0.45, 0.52, 5.2, 8);
      stemGeo.translate(0, 2.6, 0);
      const armGeo = new THREE.BoxGeometry(2.3, 0.65, 0.65);
      armGeo.translate(0, 3.3, 0);
      const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f6e34, roughness: 0.85 });
      const sInst = new THREE.InstancedMesh(stemGeo, cactusMat, 170);
      const aInst = new THREE.InstancedMesh(armGeo, cactusMat, 170);
      sInst.castShadow = true;
      placeInstancedPairs(
        170,
        11,
        28,
        [sInst, aInst],
        () => {
          const s = 0.7 + rand() * 0.65;
          return [s, s * (0.9 + rand() * 0.3), s];
        },
      );
      disposables.push(mesaGeo, mesaMat, stemGeo, armGeo, cactusMat);
      break;
    }

    case 'skyscraper': {
      // Midnight Metropolis glowing skyline towers with procedural window textures + neon roof trims
      const bldgTex = createSkyscraperTexture();
      const towerGeo = new THREE.BoxGeometry(16, 56, 16);
      towerGeo.translate(0, 28, 0);
      const crownGeo = new THREE.BoxGeometry(16.4, 1.4, 16.4);
      crownGeo.translate(0, 56.2, 0);

      const towerMat = new THREE.MeshStandardMaterial({
        map: bldgTex,
        emissiveMap: bldgTex,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.78,
        roughness: 0.32,
        metalness: 0.65,
      });
      const crownMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x06b6d4,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      });
      const bInst = new THREE.InstancedMesh(towerGeo, towerMat, 140);
      const cInst = new THREE.InstancedMesh(crownGeo, crownMat, 140);
      placeInstancedPairs(
        140,
        22,
        45,
        [bInst, cInst],
        () => [0.75 + rand() * 1.15, 0.55 + rand() * 1.85, 0.75 + rand() * 1.15],
        (i) => {
          tint.setHex(i % 3 === 0 ? 0x06b6d4 : i % 3 === 1 ? 0xf59e0b : 0xec4899);
          cInst.setColorAt(i, tint);
        },
        -1.5,
      );
      disposables.push(bldgTex, towerGeo, crownGeo, towerMat, crownMat);
      break;
    }

    case 'palm': {
      // Coastal Riviera palm trees (slender trunk + wide tropical crown)
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 7.6, 8);
      trunkGeo.translate(0, 3.8, 0);
      const crownGeo = new THREE.ConeGeometry(3.8, 2.2, 7);
      crownGeo.translate(0, 7.8, 0);
      const crownTopGeo = new THREE.ConeGeometry(2.6, 1.6, 7);
      crownTopGeo.translate(0, 8.7, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7a3e, roughness: 0.75 });
      const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, 220);
      const cInst = new THREE.InstancedMesh(crownGeo, leafMat, 220);
      const ctInst = new THREE.InstancedMesh(crownTopGeo, leafMat, 220);
      tInst.castShadow = true;
      cInst.castShadow = true;
      placeInstancedPairs(
        220,
        12,
        32,
        [tInst, cInst, ctInst],
        () => {
          const s = 0.8 + rand() * 0.5;
          return [s, s * (0.9 + rand() * 0.35), s];
        },
        (i) => {
          tint.setHSL(0.32 + (rand() - 0.5) * 0.05, 0.5, 0.28 + rand() * 0.12);
          cInst.setColorAt(i, tint);
          ctInst.setColorAt(i, tint);
        },
      );
      disposables.push(trunkGeo, crownGeo, crownTopGeo, trunkMat, leafMat);
      break;
    }

    case 'ice_spire': {
      // Glacial crystalline blue/white spires + frosted polar rocks
      const spireGeo = new THREE.ConeGeometry(3.8, 18, 6);
      spireGeo.translate(0, 9, 0);
      const baseIceGeo = new THREE.OctahedronGeometry(4.2, 0);
      baseIceGeo.translate(0, 2.2, 0);
      const iceMat = new THREE.MeshPhysicalMaterial({
        color: 0xbbe8ff,
        roughness: 0.18,
        metalness: 0.15,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
        flatShading: true,
      });
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xe2f1fb, roughness: 0.8, flatShading: true });
      const spInst = new THREE.InstancedMesh(spireGeo, iceMat, 145);
      const bInst = new THREE.InstancedMesh(baseIceGeo, snowMat, 145);
      spInst.castShadow = true;
      placeInstancedPairs(
        145,
        15,
        65,
        [spInst, bInst],
        () => [0.7 + rand() * 1.25, 0.65 + rand() * 1.75, 0.7 + rand() * 1.25],
        (i) => {
          tint.setHSL(0.55 + (rand() - 0.5) * 0.04, 0.65, 0.72 + rand() * 0.16);
          spInst.setColorAt(i, tint);
        },
      );
      disposables.push(spireGeo, baseIceGeo, iceMat, snowMat);
      break;
    }

    case 'volcanic_spire': {
      // Jagged basalt volcanic pillars + glowing molten crystal vents
      const spireGeo = new THREE.ConeGeometry(4.2, 19, 5);
      spireGeo.translate(0, 9.5, 0);
      const glowGeo = new THREE.OctahedronGeometry(1.7, 0);
      glowGeo.translate(0, 2.4, 0);
      const basaltMat = new THREE.MeshStandardMaterial({
        color: 0x262020,
        roughness: 0.88,
        metalness: 0.15,
        flatShading: true,
      });
      const magmaMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xff4500,
        emissiveIntensity: 2.3,
        roughness: 0.3,
      });
      const spInst = new THREE.InstancedMesh(spireGeo, basaltMat, 140);
      const mInst = new THREE.InstancedMesh(glowGeo, magmaMat, 140);
      spInst.castShadow = true;
      placeInstancedPairs(
        140,
        15,
        65,
        [spInst, mInst],
        () => [0.75 + rand() * 1.35, 0.7 + rand() * 1.8, 0.75 + rand() * 1.35],
      );
      disposables.push(spireGeo, glowGeo, basaltMat, magmaMat);
      break;
    }

    case 'sakura': {
      // Japanese Sakura cherry blossom trees (dark wood trunk + layered pink canopies)
      const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 3.8, 8);
      trunkGeo.translate(0, 1.9, 0);
      const bloom1Geo = new THREE.DodecahedronGeometry(3.1, 1);
      bloom1Geo.scale(1.15, 0.72, 1.15);
      bloom1Geo.translate(0, 5.1, 0);
      const bloom2Geo = new THREE.DodecahedronGeometry(2.2, 1);
      bloom2Geo.scale(1.1, 0.75, 1.1);
      bloom2Geo.translate(0.9, 6.4, 0.4);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a26, roughness: 0.92 });
      const bloomMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.78 });
      const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, 240);
      const b1Inst = new THREE.InstancedMesh(bloom1Geo, bloomMat, 240);
      const b2Inst = new THREE.InstancedMesh(bloom2Geo, bloomMat, 240);
      tInst.castShadow = true;
      b1Inst.castShadow = true;
      placeInstancedPairs(
        240,
        13,
        36,
        [tInst, b1Inst, b2Inst],
        () => {
          const s = 0.8 + rand() * 0.55;
          return [s, s * (0.9 + rand() * 0.25), s];
        },
        (i) => {
          tint.setHSL(0.94 + (rand() - 0.5) * 0.04, 0.78, 0.76 + rand() * 0.14);
          b1Inst.setColorAt(i, tint);
          tint.offsetHSL(0.01, 0.05, 0.05);
          b2Inst.setColorAt(i, tint);
        },
      );
      disposables.push(trunkGeo, bloom1Geo, bloom2Geo, trunkMat, bloomMat);
      break;
    }

    case 'jungle': {
      // Broad-canopy tropical rainforest trees
      const trunkGeo = new THREE.CylinderGeometry(0.35, 0.65, 6.2, 7);
      trunkGeo.translate(0, 3.1, 0);
      const canopy1Geo = new THREE.CylinderGeometry(3.2, 4.8, 2.6, 8);
      canopy1Geo.translate(0, 6.8, 0);
      const canopy2Geo = new THREE.DodecahedronGeometry(3.1, 1);
      canopy2Geo.scale(1.2, 0.65, 1.2);
      canopy2Geo.translate(0, 8.6, 0);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2e22, roughness: 0.95 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x155e36, roughness: 0.82 });
      const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, 250);
      const c1Inst = new THREE.InstancedMesh(canopy1Geo, leafMat, 250);
      const c2Inst = new THREE.InstancedMesh(canopy2Geo, leafMat, 250);
      tInst.castShadow = true;
      c1Inst.castShadow = true;
      placeInstancedPairs(
        250,
        13,
        38,
        [tInst, c1Inst, c2Inst],
        () => {
          const s = 0.85 + rand() * 0.6;
          return [s, s * (0.95 + rand() * 0.35), s];
        },
        (i) => {
          tint.setHSL(0.38 + (rand() - 0.5) * 0.06, 0.52, 0.18 + rand() * 0.12);
          c1Inst.setColorAt(i, tint);
          tint.offsetHSL(-0.02, 0.08, 0.06);
          c2Inst.setColorAt(i, tint);
        },
      );
      disposables.push(trunkGeo, canopy1Geo, canopy2Geo, trunkMat, leafMat);
      break;
    }

    case 'monolith': {
      // Australian Outback red rock monoliths + dry eucalyptus scrub
      const monoGeo = new THREE.DodecahedronGeometry(7.2, 0);
      monoGeo.scale(1.4, 0.95, 1.1);
      monoGeo.translate(0, 5.2, 0);
      const monoMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.9, flatShading: true });
      const mInst = new THREE.InstancedMesh(monoGeo, monoMat, 80);
      mInst.receiveShadow = true;
      placeInstancedPairs(
        80,
        24,
        75,
        [mInst],
        () => [0.8 + rand() * 1.8, 0.7 + rand() * 1.6, 0.8 + rand() * 1.8],
        (i) => {
          tint.setHSL(0.04 + (rand() - 0.5) * 0.025, 0.65, 0.32 + rand() * 0.12);
          mInst.setColorAt(i, tint);
        },
        -1.5,
      );

      const scrubTrunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 3.0, 6);
      scrubTrunkGeo.translate(0, 1.5, 0);
      const scrubCrownGeo = new THREE.DodecahedronGeometry(2.1, 0);
      scrubCrownGeo.scale(1.2, 0.65, 1.2);
      scrubCrownGeo.translate(0, 3.4, 0);
      const stMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.92 });
      const scMat = new THREE.MeshStandardMaterial({ color: 0x6b7c42, roughness: 0.88 });
      const stInst = new THREE.InstancedMesh(scrubTrunkGeo, stMat, 160);
      const scInst = new THREE.InstancedMesh(scrubCrownGeo, scMat, 160);
      placeInstancedPairs(
        160,
        11,
        30,
        [stInst, scInst],
        () => {
          const s = 0.7 + rand() * 0.6;
          return [s, s, s];
        },
      );
      disposables.push(monoGeo, monoMat, scrubTrunkGeo, scrubCrownGeo, stMat, scMat);
      break;
    }

    case 'solar_pylon': {
      // Futuristic twilight salt-flat light pylons & solar reflector towers
      const baseGeo = new THREE.CylinderGeometry(0.65, 1.15, 14, 6);
      baseGeo.translate(0, 7, 0);
      const ringGeo = new THREE.TorusGeometry(2.2, 0.24, 8, 16);
      ringGeo.rotateX(Math.PI / 2);
      ringGeo.translate(0, 12.8, 0);
      const orbGeo = new THREE.OctahedronGeometry(1.1, 0);
      orbGeo.translate(0, 14.8, 0);

      const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xc4b5fd,
        emissive: 0x8b5cf6,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      });
      const bInst = new THREE.InstancedMesh(baseGeo, metalMat, 120);
      const rInst = new THREE.InstancedMesh(ringGeo, glowMat, 120);
      const oInst = new THREE.InstancedMesh(orbGeo, glowMat, 120);
      placeInstancedPairs(
        120,
        16,
        55,
        [bInst, rInst, oInst],
        () => {
          const s = 0.75 + rand() * 0.85;
          return [s, s * (0.85 + rand() * 0.5), s];
        },
        (i) => {
          tint.setHex(i % 2 === 0 ? 0xa78bfa : 0x38bdf8);
          rInst.setColorAt(i, tint);
          oInst.setColorAt(i, tint);
        },
      );
      disposables.push(baseGeo, ringGeo, orbGeo, metalMat, glowMat);
      break;
    }
  }
}

export function buildCircuitTrack(textures: ProceduralTextureSet, level: LevelConfig): CircuitTrack {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const biome = BIOME_CONFIGS[level.biome];
  const roadWidth = level.harmonics.roadWidth;
  const halfRoad = roadWidth * 0.5;
  const barrierHalfWidth = halfRoad + CURB_WIDTH + 3.8;
  const rand = seededRand(level.harmonics.seed);

  const curvePts = generateCircuitControlPoints(level.harmonics);
  const curve = new THREE.CatmullRomCurve3(curvePts, true, 'catmullrom', 0.5);
  const totalLength = curve.getLength();

  const worldUp = new THREE.Vector3(0, 1, 0);
  const samples: TrackSample[] = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
    samples.push({ t, point, tangent, right, up, curvature: 0 });
  }

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = samples[(i + 2) % SAMPLE_COUNT];
    const dTan = next.tangent.clone().sub(prev.tangent);
    samples[i].curvature = dTan.dot(samples[i].right);
  }

  // Minimap bounds
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of samples) {
    if (s.point.x < minX) minX = s.point.x;
    if (s.point.x > maxX) maxX = s.point.x;
    if (s.point.z < minZ) minZ = s.point.z;
    if (s.point.z > maxZ) maxZ = s.point.z;
  }
  const pad = 28;
  minX -= pad;
  maxX += pad;
  minZ -= pad;
  maxZ += pad;

  const projectToMinimap = (x: number, z: number): MinimapPoint => {
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const span = Math.max(spanX, spanZ);
    const offsetX = (span - spanX) * 0.5;
    const offsetZ = (span - spanZ) * 0.5;
    return {
      x: ((x - minX + offsetX) / span) * 100,
      y: ((maxZ - z + offsetZ) / span) * 100,
    };
  };

  const minimapPoints: MinimapPoint[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    minimapPoints.push(projectToMinimap(samples[i].point.x, samples[i].point.z));
  }

  // 1. Main Asphalt Ribbon
  const roadGeo = buildRibbonGeometry(samples, -halfRoad, halfRoad, 0.04, Math.round(totalLength / 14));
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltAlbedo,
    roughnessMap: textures.asphaltRoughness,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.045,
    roughness: level.biome === 'metropolis' || level.biome === 'arctic' ? 0.62 : 0.85,
    metalness: level.biome === 'metropolis' ? 0.16 : 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadGeo, roadMat);

  // 2. Biome-Themed FIA Apex Curbs
  const curbTex = createBiomeCurbTexture(biome.curbPrimary, biome.curbSecondary);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.72,
    metalness: 0.05,
  });
  const leftCurbGeo = buildRibbonGeometry(samples, -(halfRoad + CURB_WIDTH), -halfRoad, 0.055, Math.round(totalLength / 4.2));
  const rightCurbGeo = buildRibbonGeometry(samples, halfRoad, halfRoad + CURB_WIDTH, 0.055, Math.round(totalLength / 4.2));
  const leftCurb = new THREE.Mesh(leftCurbGeo, curbMat);
  const rightCurb = new THREE.Mesh(rightCurbGeo, curbMat);
  leftCurb.receiveShadow = true;
  rightCurb.receiveShadow = true;
  group.add(leftCurb, rightCurb);
  disposables.push(curbTex, curbMat, leftCurbGeo, rightCurbGeo);

  // 3. Runoff Shoulder Belt
  const runoffMat = new THREE.MeshStandardMaterial({
    color: biome.runoffColor,
    roughness: 0.92,
    metalness: 0.02,
  });
  const leftRunoffGeo = buildRibbonGeometry(samples, -barrierHalfWidth - 1.4, -(halfRoad + CURB_WIDTH - 0.1), 0.0, Math.round(totalLength / 18));
  const rightRunoffGeo = buildRibbonGeometry(samples, halfRoad + CURB_WIDTH - 0.1, barrierHalfWidth + 1.4, 0.0, Math.round(totalLength / 18));
  const leftRunoff = new THREE.Mesh(leftRunoffGeo, runoffMat);
  const rightRunoff = new THREE.Mesh(rightRunoffGeo, runoffMat);
  leftRunoff.receiveShadow = true;
  rightRunoff.receiveShadow = true;
  group.add(leftRunoff, rightRunoff);
  disposables.push(leftRunoffGeo, rightRunoffGeo, runoffMat);

  // 4. Continuous Metallic Crash Barriers with Biome Accent Rail
  const barrierTex = createBiomeBarrierTexture(biome.barrierAccent);
  const barrierMat = new THREE.MeshStandardMaterial({
    map: barrierTex,
    roughness: 0.42,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const leftWallGeo = buildWallGeometry(samples, -barrierHalfWidth, 1.35, -0.1, Math.round(totalLength / 10), false);
  const rightWallGeo = buildWallGeometry(samples, barrierHalfWidth, 1.35, -0.1, Math.round(totalLength / 10), true);
  const leftWall = new THREE.Mesh(leftWallGeo, barrierMat);
  const rightWall = new THREE.Mesh(rightWallGeo, barrierMat);
  leftWall.castShadow = true;
  rightWall.castShadow = true;
  leftWall.receiveShadow = true;
  rightWall.receiveShadow = true;
  group.add(leftWall, rightWall);
  disposables.push(barrierTex, barrierMat, leftWallGeo, rightWallGeo);

  // 5. Checkered Start / Finish Line Decal
  const startSample = samples[0];
  const startHeading = Math.atan2(startSample.tangent.x, startSample.tangent.z);
  const startStripGeo = new THREE.PlaneGeometry(roadWidth - 0.6, 3.6);
  startStripGeo.rotateX(-Math.PI / 2);
  const startStripMat = new THREE.MeshStandardMaterial({
    map: textures.startLineAlbedo,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const startStrip = new THREE.Mesh(startStripGeo, startStripMat);
  startStrip.position.copy(startSample.point).add(new THREE.Vector3(0, 0.065, 0));
  startStrip.rotation.y = startHeading;
  startStrip.receiveShadow = true;
  group.add(startStrip);
  disposables.push(startStripGeo, startStripMat);

  // 6. Grand Start/Finish Gantry Arch with 5 Live Race Lights
  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startSample.point);
  gantryGroup.rotation.y = startHeading;

  const gantrySteelMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.78, roughness: 0.32 });
  const gantryAccentMat = new THREE.MeshStandardMaterial({
    color: biome.archGlow,
    emissive: biome.archGlow,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const pillarGeo = new THREE.BoxGeometry(1.1, 10.5, 1.4);
  const beamGeo = new THREE.BoxGeometry(roadWidth + 6.8, 2.2, 1.8);
  const stripeGeo = new THREE.BoxGeometry(roadWidth + 6.9, 0.34, 1.9);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, gantrySteelMat);
    pillar.position.set(side * (halfRoad + 3.2), 5.25, 0);
    pillar.castShadow = true;
    gantryGroup.add(pillar);
  }
  const topBeam = new THREE.Mesh(beamGeo, gantrySteelMat);
  topBeam.position.set(0, 9.8, 0);
  topBeam.castShadow = true;
  gantryGroup.add(topBeam);

  const topStripe = new THREE.Mesh(stripeGeo, gantryAccentMat);
  topStripe.position.set(0, 10.85, 0);
  gantryGroup.add(topStripe);

  const lightBoxGeo = new THREE.BoxGeometry(0.95, 1.15, 0.45);
  const bulbGeo = new THREE.SphereGeometry(0.28, 12, 12);
  const startLightMats: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < 5; i++) {
    const xPos = (i - 2) * 1.65;
    const pod = new THREE.Mesh(lightBoxGeo, gantrySteelMat);
    pod.position.set(xPos, 8.2, -0.5);
    gantryGroup.add(pod);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x262626,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    startLightMats.push(bulbMat);
    disposables.push(bulbMat);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(xPos, 8.2, -0.74);
    gantryGroup.add(bulb);
  }
  group.add(gantryGroup);
  disposables.push(gantrySteelMat, gantryAccentMat, pillarGeo, beamGeo, stripeGeo, lightBoxGeo, bulbGeo);

  // 7. Overhead Sector Timing Arches
  const sectorFractions = [0.25, 0.52, 0.78];
  const archPillarGeo = new THREE.BoxGeometry(0.75, 8.5, 0.85);
  const archBeamGeo = new THREE.BoxGeometry(roadWidth + 5.6, 1.35, 1.0);
  const archGlowMat = new THREE.MeshStandardMaterial({
    color: biome.archGlow,
    emissive: biome.archGlow,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const archStripGeo = new THREE.BoxGeometry(roadWidth + 5.7, 0.24, 1.06);

  for (const frac of sectorFractions) {
    const s = samples[Math.floor(frac * SAMPLE_COUNT) % SAMPLE_COUNT];
    const arch = new THREE.Group();
    arch.position.copy(s.point);
    arch.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(archPillarGeo, gantrySteelMat);
      p.position.set(side * (halfRoad + 2.6), 4.25, 0);
      p.castShadow = true;
      arch.add(p);
    }
    const b = new THREE.Mesh(archBeamGeo, gantrySteelMat);
    b.position.set(0, 8.3, 0);
    arch.add(b);
    const glow = new THREE.Mesh(archStripGeo, archGlowMat);
    glow.position.set(0, 7.65, 0);
    arch.add(glow);
    group.add(arch);
  }
  disposables.push(archPillarGeo, archBeamGeo, archStripGeo, archGlowMat);

  // 8. Start-Line Grandstand positioned cleanly outside the start straight
  const standConcreteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.1 });
  const standRoofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.4 });
  const seatMat = new THREE.MeshStandardMaterial({ color: biome.archGlow, roughness: 0.65 });
  disposables.push(standConcreteMat, standRoofMat, seatMat);

  const stand = new THREE.Group();
  const standAnchor = startSample.point.clone().addScaledVector(startSample.right, -(barrierHalfWidth + 10.5));
  stand.position.copy(standAnchor);
  stand.rotation.y = startHeading;

  const baseGeo = new THREE.BoxGeometry(10.5, 2.0, 44);
  const stepGeo = new THREE.BoxGeometry(2.1, 1.0, 43);
  const roofGeo = new THREE.BoxGeometry(11.5, 0.45, 45);
  const colGeo = new THREE.BoxGeometry(0.65, 9.2, 0.65);
  disposables.push(baseGeo, stepGeo, roofGeo, colGeo);

  const base = new THREE.Mesh(baseGeo, standConcreteMat);
  base.position.set(0, 1.0, 0);
  base.castShadow = true;
  stand.add(base);
  for (let tier = 0; tier < 4; tier++) {
    const step = new THREE.Mesh(stepGeo, tier % 2 === 0 ? seatMat : standRoofMat);
    step.position.set(3.2 - tier * 2.1, 2.3 + tier * 1.05, 0);
    stand.add(step);
  }
  const roof = new THREE.Mesh(roofGeo, standRoofMat);
  roof.position.set(-0.2, 9.6, 0);
  roof.rotation.z = -0.12;
  stand.add(roof);
  for (const pz of [-20, 0, 20]) {
    const col = new THREE.Mesh(colGeo, gantrySteelMat);
    col.position.set(-4.6, 4.6, pz);
    stand.add(col);
  }
  group.add(stand);

  // 9. Floodlight Towers
  const floodlightMats: THREE.MeshStandardMaterial[] = [];
  const poleGeo = new THREE.CylinderGeometry(0.24, 0.38, 16, 8);
  const headGeo = new THREE.BoxGeometry(2.6, 0.85, 0.9);
  const lampPanelGeo = new THREE.PlaneGeometry(2.3, 0.65);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  floodlightMats.push(lampMat);
  disposables.push(poleGeo, headGeo, lampPanelGeo, lampMat);

  for (let i = 0; i < 16; i++) {
    const idx = Math.floor((i / 16) * SAMPLE_COUNT);
    const s = samples[idx];
    const side = i % 2 === 0 ? 1 : -1;
    const tower = new THREE.Group();
    const pos = s.point.clone().addScaledVector(s.right, side * (barrierHalfWidth + 3.2));
    tower.position.copy(pos);
    tower.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

    const pole = new THREE.Mesh(poleGeo, gantrySteelMat);
    pole.position.y = 8;
    tower.add(pole);
    const head = new THREE.Mesh(headGeo, gantrySteelMat);
    head.position.set(-side * 1.1, 16.0, 0);
    head.rotation.z = side * 0.35;
    tower.add(head);
    const lamp = new THREE.Mesh(lampPanelGeo, lampMat);
    lamp.position.set(-side * 1.1, 15.54, 0);
    lamp.rotation.x = Math.PI / 2;
    lamp.rotation.y = side * -0.35;
    tower.add(lamp);
    group.add(tower);
  }

  // 10. Nitro Boost Pads distributed around the circuit
  const boostPads: BoostPad[] = [];
  const boostPadGeo = new THREE.PlaneGeometry(4.2, 11.5);
  boostPadGeo.rotateX(-Math.PI / 2);
  const boostPadMat = new THREE.MeshStandardMaterial({
    map: textures.boostPadAlbedo,
    emissiveMap: textures.boostPadAlbedo,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  disposables.push(boostPadGeo, boostPadMat);

  for (let i = 0; i < level.boostPadCount; i++) {
    const frac = (i + 0.45) / level.boostPadCount;
    const lateral = i % 3 === 0 ? 0 : i % 3 === 1 ? -2.4 : 2.4;
    const s = samples[Math.floor(frac * SAMPLE_COUNT) % SAMPLE_COUNT];
    const padPos = s.point.clone().addScaledVector(s.right, lateral);
    padPos.y += 0.075;

    const padMesh = new THREE.Mesh(boostPadGeo, boostPadMat);
    padMesh.position.copy(padPos);
    padMesh.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    group.add(padMesh);

    boostPads.push({ t: frac, lateralOffset: lateral, position: padPos, radius: 4.8 });
  }

  // 11. Expansive Biome Terrain Mesh (carved smoothly around circuit)
  const terrainSize = 1550;
  const terrainSegs = 120;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  terrainGeo.translate(cx, 0, cz);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const vertColors = new Float32Array(posAttr.count * 3);

  const coarseSamples: TrackSample[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    coarseSamples.push(samples[i]);
  }

  const isFlatGround = level.biome === 'saltflats' || level.biome === 'metropolis';
  const hasWaterBasin = Boolean(biome.liquidPlane);
  const seedShift = (level.id * 1.37) % 10;

  const groundHeightAt = (x: number, z: number): { y: number; distToTrack: number } => {
    let minD2 = Infinity;
    let nearestY = 0;
    for (let i = 0; i < coarseSamples.length; i++) {
      const p = coarseSamples[i].point;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) {
        minD2 = d2;
        nearestY = p.y;
      }
    }
    const dist = Math.sqrt(minD2);
    const radialDist = Math.hypot(x - cx, z - cz);

    let naturalY = 0;
    if (isFlatGround) {
      const distantRidge = Math.max(0, (radialDist - 420) * 0.25) * (0.7 + 0.3 * Math.sin(Math.atan2(z - cz, x - cx) * 6 + seedShift));
      naturalY = Math.sin(x * 0.008 + seedShift) * Math.cos(z * 0.008) * 1.8 + distantRidge;
    } else if (hasWaterBasin) {
      const hill =
        Math.sin(x * 0.0075 + seedShift) * Math.cos(z * 0.0075) * 24 +
        Math.sin(x * 0.019 - z * 0.015) * 9;
      naturalY = hill - 2.5;
    } else {
      const hill =
        Math.sin(x * 0.0082 + seedShift) * Math.cos(z * 0.0074 - seedShift) * 26 +
        Math.sin(x * 0.02 - z * 0.017) * 11 +
        Math.cos(x * 0.0038 + z * 0.0044) * 34;
      const perimeterMountain =
        Math.max(0, (radialDist - 360) * 0.34) *
        (0.75 + 0.35 * Math.sin(Math.atan2(z - cz, x - cx) * 7 + seedShift));
      naturalY = Math.max(-3.5, hill + perimeterMountain + 3.5);
    }

    const blend = THREE.MathUtils.smoothstep(dist, barrierHalfWidth + 3.5, barrierHalfWidth + 46);
    const finalY = THREE.MathUtils.lerp(nearestY - 0.32, naturalY, blend);
    return { y: finalY, distToTrack: dist };
  };

  const [lowR, lowG, lowB] = biome.terrainLow;
  const [midR, midG, midB] = biome.terrainMid;
  const [hiR, hiG, hiB] = biome.terrainHigh;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const { y } = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const shade = 0.88 + 0.12 * Math.sin(x * 0.028 + seedShift) * Math.cos(z * 0.028);
    let r = lowR;
    let g = lowG;
    let b = lowB;
    if (y > 46) {
      r = hiR;
      g = hiG;
      b = hiB;
    } else if (y > 18) {
      const t = (y - 18) / 28;
      r = THREE.MathUtils.lerp(midR, hiR, t);
      g = THREE.MathUtils.lerp(midG, hiG, t);
      b = THREE.MathUtils.lerp(midB, hiB, t);
    } else if (y > 2) {
      const t = (y - 2) / 16;
      r = THREE.MathUtils.lerp(lowR, midR, t);
      g = THREE.MathUtils.lerp(lowG, midG, t);
      b = THREE.MathUtils.lerp(lowB, midB, t);
    }
    vertColors[i * 3] = Math.min(1, r * shade);
    vertColors[i * 3 + 1] = Math.min(1, g * shade);
    vertColors[i * 3 + 2] = Math.min(1, b * shade);
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(vertColors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    bumpMap: textures.grassBump,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: level.biome === 'arctic' || level.biome === 'saltflats' ? 0.58 : 0.92,
    metalness: level.biome === 'saltflats' ? 0.14 : 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 12. Optional Coastal Ocean or Volcanic Molten Lava Floor Plane
  if (biome.liquidPlane) {
    const liqGeo = new THREE.PlaneGeometry(1650, 1650);
    liqGeo.rotateX(-Math.PI / 2);
    const liqMat = new THREE.MeshStandardMaterial({
      color: biome.liquidPlane.color,
      emissive: biome.liquidPlane.emissive,
      emissiveIntensity: biome.liquidPlane.emissiveIntensity,
      roughness: biome.liquidPlane.roughness,
      metalness: biome.liquidPlane.metalness,
    });
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.position.set(cx, biome.liquidPlane.y, cz);
    group.add(liqMesh);
    disposables.push(liqGeo, liqMat);
  }

  // 13. Biome-Specific Instanced 3D Scenery
  addBiomeScenery(group, biome, cx, cz, barrierHalfWidth, groundHeightAt, rand, disposables);

  // Track sampling utilities
  const sampleAtProgress = (
    rawT: number,
    outPos: THREE.Vector3,
    outTan: THREE.Vector3,
    outRight: THREE.Vector3,
  ): void => {
    const t = ((rawT % 1) + 1) % 1;
    const f = t * SAMPLE_COUNT;
    const i0 = Math.floor(f) % SAMPLE_COUNT;
    const i1 = (i0 + 1) % SAMPLE_COUNT;
    const alpha = f - Math.floor(f);
    const s0 = samples[i0];
    const s1 = samples[i1];
    outPos.lerpVectors(s0.point, s1.point, alpha);
    outTan.lerpVectors(s0.tangent, s1.tangent, alpha).normalize();
    outRight.lerpVectors(s0.right, s1.right, alpha).normalize();
  };

  const findClosestSampleIndex = (pos: THREE.Vector3, hintIndex?: number): number => {
    let bestIdx = 0;
    let bestD2 = Infinity;
    if (hintIndex !== undefined) {
      const windowRadius = 28;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (hintIndex + offset + SAMPLE_COUNT) % SAMPLE_COUNT;
        const p = samples[idx].point;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
      if (bestD2 < 900) return bestIdx;
    }
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const p = samples[i].point;
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  return {
    group,
    curve,
    samples,
    roadWidth,
    barrierHalfWidth,
    totalLength,
    boostPads,
    minimapPoints,
    minimapBounds: { minX, maxX, minZ, maxZ },
    startLightMats,
    floodlightMats,
    setFloodlights: (on: boolean) => {
      for (const m of floodlightMats) {
        m.emissiveIntensity = on ? 3.2 : 0.25;
      }
    },
    setStartLights: (litRedCount: number, isGreen: boolean) => {
      for (let i = 0; i < startLightMats.length; i++) {
        const m = startLightMats[i];
        if (isGreen) {
          m.color.setHex(0x22c55e);
          m.emissive.setHex(0x22c55e);
          m.emissiveIntensity = 3.2;
        } else if (i < litRedCount) {
          m.color.setHex(0xef4444);
          m.emissive.setHex(0xef4444);
          m.emissiveIntensity = 3.0;
        } else {
          m.color.setHex(0x262626);
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    },
    sampleAtProgress,
    findClosestSampleIndex,
    projectToMinimap,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
