import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  curbAlbedo: THREE.CanvasTexture;
  carbonAlbedo: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  startLineAlbedo: THREE.CanvasTexture;
  boostPadAlbedo: THREE.CanvasTexture;
  grassAlbedo: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleSoft: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(maxAniso, 16);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];

  // 1. High-Res Asphalt Albedo, Roughness & Bump (512x512 tiled cleanly along road)
  const roadSize = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = roadSize;
  albedoCanvas.height = roadSize;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roadSize;
  roughCanvas.height = roadSize;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = roadSize;
  bumpCanvas.height = roadSize;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rand = seededRand(4217);

  // Base dark tarmac
  aCtx.fillStyle = '#24272e';
  aCtx.fillRect(0, 0, roadSize, roadSize);
  rCtx.fillStyle = '#b8b8b8';
  rCtx.fillRect(0, 0, roadSize, roadSize);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, roadSize, roadSize);

  // Subtle darker rubber racing grooves along left/right tire tracks
  const grooveGrad = aCtx.createLinearGradient(0, 0, roadSize, 0);
  grooveGrad.addColorStop(0.0, 'rgba(15,17,22,0.35)');
  grooveGrad.addColorStop(0.18, 'rgba(18,20,26,0.0)');
  grooveGrad.addColorStop(0.32, 'rgba(10,12,16,0.38)');
  grooveGrad.addColorStop(0.5, 'rgba(28,31,38,0.06)');
  grooveGrad.addColorStop(0.68, 'rgba(10,12,16,0.38)');
  grooveGrad.addColorStop(0.82, 'rgba(18,20,26,0.0)');
  grooveGrad.addColorStop(1.0, 'rgba(15,17,22,0.35)');
  aCtx.fillStyle = grooveGrad;
  aCtx.fillRect(0, 0, roadSize, roadSize);

  // Rubber grooves are smoother (lower roughness = shinier specular highlights on tarmac!)
  const roughGroove = rCtx.createLinearGradient(0, 0, roadSize, 0);
  roughGroove.addColorStop(0.0, '#d8d8d8');
  roughGroove.addColorStop(0.32, '#828282');
  roughGroove.addColorStop(0.5, '#c4c4c4');
  roughGroove.addColorStop(0.68, '#828282');
  roughGroove.addColorStop(1.0, '#d8d8d8');
  rCtx.fillStyle = roughGroove;
  rCtx.fillRect(0, 0, roadSize, roadSize);

  // Fine mineral aggregate speckles for photorealistic asphalt grain
  for (let i = 0; i < 16000; i++) {
    const x = Math.floor(rand() * roadSize);
    const y = Math.floor(rand() * roadSize);
    const size = rand() > 0.85 ? 2 : 1;
    const v = 26 + Math.floor(rand() * 34);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    aCtx.fillRect(x, y, size, size);

    const bv = 95 + Math.floor(rand() * 70);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, size, size);
  }

  // Subtle longitudinal tarmac seams
  aCtx.strokeStyle = 'rgba(12,14,18,0.35)';
  aCtx.lineWidth = 2;
  aCtx.beginPath();
  aCtx.moveTo(roadSize * 0.5, 0);
  aCtx.lineTo(roadSize * 0.5, roadSize);
  aCtx.stroke();

  // Crisp FIA white boundary edge lines
  aCtx.fillStyle = '#e5e7eb';
  aCtx.fillRect(14, 0, 10, roadSize);
  aCtx.fillRect(roadSize - 24, 0, 10, roadSize);
  // Subtle red/amber shoulder reflectors inset
  aCtx.fillStyle = 'rgba(245, 158, 11, 0.7)';
  for (let y = 0; y < roadSize; y += 64) {
    aCtx.fillRect(28, y + 8, 4, 18);
    aCtx.fillRect(roadSize - 32, y + 8, 4, 18);
  }

  // Center dashed subtle racing lane guide
  aCtx.fillStyle = 'rgba(226, 232, 240, 0.32)';
  for (let y = 16; y < roadSize; y += 96) {
    aCtx.fillRect(roadSize * 0.5 - 3, y, 6, 44);
  }

  const asphaltAlbedo = configureTexture(new THREE.CanvasTexture(albedoCanvas), maxAniso, true, 1, 1);
  const asphaltRoughness = configureTexture(new THREE.CanvasTexture(roughCanvas), maxAniso, false, 1, 1);
  const asphaltBump = configureTexture(new THREE.CanvasTexture(bumpCanvas), maxAniso, false, 1, 1);
  textures.push(asphaltAlbedo, asphaltRoughness, asphaltBump);

  // 2. FIA Red & White Apex Curb Texture
  const curbCanvas = document.createElement('canvas');
  curbCanvas.width = 128;
  curbCanvas.height = 256;
  const cCtx = curbCanvas.getContext('2d')!;
  cCtx.fillStyle = '#dc2626';
  cCtx.fillRect(0, 0, 128, 128);
  cCtx.fillStyle = '#f1f5f9';
  cCtx.fillRect(0, 128, 128, 128);
  // Concrete grain & tire scuffs
  for (let i = 0; i < 900; i++) {
    const x = rand() * 128;
    const y = rand() * 256;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.08)';
    cCtx.fillRect(x, y, 2, 4);
  }
  // Concrete bevel grooves
  cCtx.fillStyle = 'rgba(0,0,0,0.22)';
  cCtx.fillRect(0, 125, 128, 3);
  cCtx.fillRect(0, 253, 128, 3);
  const curbAlbedo = configureTexture(new THREE.CanvasTexture(curbCanvas), maxAniso, true, 1, 1);
  textures.push(curbAlbedo);

  // 3. Diagonal Carbon Fiber Weave Texture
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = 64;
  cfCanvas.height = 64;
  const cfCtx = cfCanvas.getContext('2d')!;
  const cfBumpCanvas = document.createElement('canvas');
  cfBumpCanvas.width = 64;
  cfBumpCanvas.height = 64;
  const cfBCtx = cfBumpCanvas.getContext('2d')!;

  cfCtx.fillStyle = '#14171d';
  cfCtx.fillRect(0, 0, 64, 64);
  cfBCtx.fillStyle = '#606060';
  cfBCtx.fillRect(0, 0, 64, 64);

  const cell = 8;
  for (let y = 0; y < 64; y += cell) {
    for (let x = 0; x < 64; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 2 === 0;
      cfCtx.fillStyle = diag ? '#252a34' : '#101318';
      cfCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      cfBCtx.fillStyle = diag ? '#b8b8b8' : '#404040';
      cfBCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }
  const carbonAlbedo = configureTexture(new THREE.CanvasTexture(cfCanvas), maxAniso, true, 6, 6);
  const carbonBump = configureTexture(new THREE.CanvasTexture(cfBumpCanvas), maxAniso, false, 6, 6);
  textures.push(carbonAlbedo, carbonBump);

  // 4. Start / Finish Checkered Strip Texture
  const startCanvas = document.createElement('canvas');
  startCanvas.width = 512;
  startCanvas.height = 128;
  const sCtx = startCanvas.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      const isWhite = ((x / sq) + (y / sq)) % 2 === 0;
      sCtx.fillStyle = isWhite ? '#f8fafc' : '#0f172a';
      sCtx.fillRect(x, y, sq, sq);
    }
  }
  const startLineAlbedo = configureTexture(new THREE.CanvasTexture(startCanvas), maxAniso, true, 1, 1);
  textures.push(startLineAlbedo);

  // 5. Boost Pad Emissive Chevron Texture
  const boostCanvas = document.createElement('canvas');
  boostCanvas.width = 256;
  boostCanvas.height = 512;
  const bpCtx = boostCanvas.getContext('2d')!;
  bpCtx.fillStyle = '#091526';
  bpCtx.fillRect(0, 0, 256, 512);
  bpCtx.strokeStyle = '#38bdf8';
  bpCtx.lineWidth = 10;
  bpCtx.strokeRect(10, 10, 236, 492);
  // Glowing forward chevrons
  for (let i = 0; i < 4; i++) {
    const baseY = 120 + i * 110;
    bpCtx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f59e0b';
    bpCtx.beginPath();
    bpCtx.moveTo(128, baseY - 52);
    bpCtx.lineTo(222, baseY + 14);
    bpCtx.lineTo(222, baseY + 46);
    bpCtx.lineTo(128, baseY - 18);
    bpCtx.lineTo(34, baseY + 46);
    bpCtx.lineTo(34, baseY + 14);
    bpCtx.closePath();
    bpCtx.fill();
  }
  const boostPadAlbedo = configureTexture(new THREE.CanvasTexture(boostCanvas), maxAniso, true, 1, 1);
  textures.push(boostPadAlbedo);

  // 6. Alpine Terrain Grass / Rock Ground Texture
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  const gBumpCanvas = document.createElement('canvas');
  gBumpCanvas.width = 512;
  gBumpCanvas.height = 512;
  const gBCtx = gBumpCanvas.getContext('2d')!;

  gCtx.fillStyle = '#2d4528';
  gCtx.fillRect(0, 0, 512, 512);
  gBCtx.fillStyle = '#808080';
  gBCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 1 + rand() * 4;
    const pick = rand();
    if (pick < 0.45) gCtx.fillStyle = '#243a21';
    else if (pick < 0.8) gCtx.fillStyle = '#385430';
    else gCtx.fillStyle = '#4c5938';
    gCtx.fillRect(x, y, r, r * 1.4);

    const b = 90 + Math.floor(rand() * 80);
    gBCtx.fillStyle = `rgb(${b},${b},${b})`;
    gBCtx.fillRect(x, y, r, r);
  }
  const grassAlbedo = configureTexture(new THREE.CanvasTexture(grassCanvas), maxAniso, true, 36, 36);
  const grassBump = configureTexture(new THREE.CanvasTexture(gBumpCanvas), maxAniso, false, 36, 36);
  textures.push(grassAlbedo, grassBump);

  // 7. Radial Contact Shadow Texture (under cars)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 256;
  const shCtx = shadowCanvas.getContext('2d')!;
  shCtx.clearRect(0, 0, 128, 256);
  shCtx.save();
  shCtx.scale(1, 2);
  const rad = shCtx.createRadialGradient(64, 64, 14, 64, 64, 60);
  rad.addColorStop(0.0, 'rgba(0, 0, 0, 0.82)');
  rad.addColorStop(0.55, 'rgba(0, 0, 0, 0.52)');
  rad.addColorStop(0.85, 'rgba(0, 0, 0, 0.16)');
  rad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 128, 128);
  shCtx.restore();
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  textures.push(contactShadow);

  // 8. Soft Particle Sprite (Smoke & Sparks)
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pCtx = pCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 64, 64);
  const particleSoft = new THREE.CanvasTexture(pCanvas);
  particleSoft.colorSpace = THREE.SRGBColorSpace;
  particleSoft.needsUpdate = true;
  textures.push(particleSoft);

  return {
    asphaltAlbedo,
    asphaltRoughness,
    asphaltBump,
    curbAlbedo,
    carbonAlbedo,
    carbonBump,
    startLineAlbedo,
    boostPadAlbedo,
    grassAlbedo,
    grassBump,
    contactShadow,
    particleSoft,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
