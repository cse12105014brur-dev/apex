import * as THREE from 'three';
import { CarLivery } from './types';
import { ProceduralTextureSet } from './textures';

export interface SupercarInstance {
  root: THREE.Group;
  bodyTiltGroup: THREE.Group;
  frontWheelPivots: [THREE.Group, THREE.Group];
  wheelSpinGroups: THREE.Group[];
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  headlightBeam: THREE.Mesh;
  nitroFlames: [THREE.Mesh, THREE.Mesh];
  paintMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  setLivery: (livery: CarLivery) => void;
  setHeadlights: (on: boolean) => void;
  updateVisuals: (params: {
    steerAngle: number;
    wheelRotation: number;
    brakeIntensity: number;
    pitch: number;
    roll: number;
    boosting: boolean;
    time: number;
  }) => void;
}

export interface SharedCarGeometries {
  chassisGeo: THREE.BufferGeometry;
  cabinGeo: THREE.BufferGeometry;
  hoodStripeGeo: THREE.BufferGeometry;
  fenderGeo: THREE.BufferGeometry;
  splitterGeo: THREE.BufferGeometry;
  skirtGeo: THREE.BufferGeometry;
  diffuserGeo: THREE.BufferGeometry;
  diffuserFinGeo: THREE.BufferGeometry;
  wingBladeGeo: THREE.BufferGeometry;
  wingEndplateGeo: THREE.BufferGeometry;
  wingPylonGeo: THREE.BufferGeometry;
  mirrorArmGeo: THREE.BufferGeometry;
  mirrorCapGeo: THREE.BufferGeometry;
  louverGeo: THREE.BufferGeometry;
  exhaustGeo: THREE.BufferGeometry;
  flameGeo: THREE.BufferGeometry;
  tireGeo: THREE.BufferGeometry;
  rimOuterGeo: THREE.BufferGeometry;
  rimHubGeo: THREE.BufferGeometry;
  spokeGeo: THREE.BufferGeometry;
  rotorGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
  headlightGeo: THREE.BufferGeometry;
  taillightGeo: THREE.BufferGeometry;
  headlightBeamGeo: THREE.BufferGeometry;
  shadowPlaneGeo: THREE.BufferGeometry;
  dispose: () => void;
}

export function createSharedCarGeometries(): SharedCarGeometries {
  // 1. Sculpted wedge lower chassis via ExtrudeGeometry (profile in Z-Y, extruded across X)
  // Profile coordinates: x = Z (length, -2.25 rear to +2.35 front), y = height above ground
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.22, 0.24);
  bodyShape.lineTo(2.28, 0.20);
  bodyShape.lineTo(2.34, 0.34);
  bodyShape.quadraticCurveTo(2.15, 0.56, 1.55, 0.66);
  bodyShape.lineTo(0.85, 0.74);
  bodyShape.lineTo(-0.95, 0.82);
  bodyShape.quadraticCurveTo(-1.85, 0.80, -2.22, 0.70);
  bodyShape.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 10,
  });
  // Rotate so shape's X becomes +Z (forward), shape's Y stays +Y, extrude depth becomes X
  chassisGeo.translate(0, 0, -0.86);
  chassisGeo.rotateY(-Math.PI / 2);
  chassisGeo.computeVertexNormals();

  // 2. Sculpted aerodynamic cockpit / greenhouse canopy
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.25, 0.72);
  cabinShape.lineTo(1.08, 0.68);
  cabinShape.quadraticCurveTo(0.58, 1.14, -0.08, 1.17);
  cabinShape.lineTo(-0.56, 1.14);
  cabinShape.quadraticCurveTo(-1.05, 0.96, -1.25, 0.72);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 10,
  });
  cabinGeo.translate(0, 0, -0.56);
  cabinGeo.rotateY(-Math.PI / 2);
  cabinGeo.computeVertexNormals();

  // 3. Center racing livery stripe flush along hood and rear deck
  const hoodStripeGeo = new THREE.BoxGeometry(0.28, 0.03, 1.55);

  // 4. Muscular widebody wheel-arch fenders
  const fenderGeo = new THREE.BoxGeometry(0.24, 0.42, 1.12);

  // 5. Carbon aero splitter, side skirts, Venturi diffuser
  const splitterGeo = new THREE.BoxGeometry(2.04, 0.06, 0.65);
  const skirtGeo = new THREE.BoxGeometry(0.16, 0.10, 2.35);
  const diffuserGeo = new THREE.BoxGeometry(1.78, 0.22, 0.44);
  const diffuserFinGeo = new THREE.BoxGeometry(0.035, 0.20, 0.42);

  // 6. GT Rear Wing
  const wingBladeGeo = new THREE.BoxGeometry(1.94, 0.055, 0.34);
  const wingEndplateGeo = new THREE.BoxGeometry(0.045, 0.26, 0.46);
  const wingPylonGeo = new THREE.BoxGeometry(0.045, 0.38, 0.18);

  // 7. Side Mirrors & Engine Louvers
  const mirrorArmGeo = new THREE.BoxGeometry(0.22, 0.035, 0.06);
  const mirrorCapGeo = new THREE.BoxGeometry(0.18, 0.09, 0.14);
  const louverGeo = new THREE.BoxGeometry(0.86, 0.03, 0.14);

  // 8. Quad Exhaust Pipes & Nitro Flame Cones
  const exhaustGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.26, 14);
  exhaustGeo.rotateX(Math.PI / 2);

  const flameGeo = new THREE.ConeGeometry(0.14, 1.35, 12, 1, true);
  flameGeo.rotateX(-Math.PI / 2); // apex points toward -Z (behind car)
  flameGeo.translate(0, 0, -0.68);

  // 9. Articulated Wheel Sub-components (Radius = 0.36m, Width = 0.30m)
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.30, 22);
  tireGeo.rotateZ(Math.PI / 2);

  const rimOuterGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.31, 18);
  rimOuterGeo.rotateZ(Math.PI / 2);

  const rimHubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.32, 12);
  rimHubGeo.rotateZ(Math.PI / 2);

  const spokeGeo = new THREE.BoxGeometry(0.315, 0.44, 0.045);

  const rotorGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.05, 16);
  rotorGeo.rotateZ(Math.PI / 2);

  const caliperGeo = new THREE.BoxGeometry(0.09, 0.18, 0.11);

  // 10. LED Headlights, Tail Light Bar, Ground Headlight Beam & Contact Shadow
  const headlightGeo = new THREE.BoxGeometry(0.46, 0.075, 0.12);
  const taillightGeo = new THREE.BoxGeometry(1.78, 0.075, 0.07);

  const headlightBeamGeo = new THREE.PlaneGeometry(5.2, 16.0);
  headlightBeamGeo.rotateX(-Math.PI / 2);

  const shadowPlaneGeo = new THREE.PlaneGeometry(2.65, 5.25);
  shadowPlaneGeo.rotateX(-Math.PI / 2);

  const allGeos = [
    chassisGeo,
    cabinGeo,
    hoodStripeGeo,
    fenderGeo,
    splitterGeo,
    skirtGeo,
    diffuserGeo,
    diffuserFinGeo,
    wingBladeGeo,
    wingEndplateGeo,
    wingPylonGeo,
    mirrorArmGeo,
    mirrorCapGeo,
    louverGeo,
    exhaustGeo,
    flameGeo,
    tireGeo,
    rimOuterGeo,
    rimHubGeo,
    spokeGeo,
    rotorGeo,
    caliperGeo,
    headlightGeo,
    taillightGeo,
    headlightBeamGeo,
    shadowPlaneGeo,
  ];

  return {
    chassisGeo,
    cabinGeo,
    hoodStripeGeo,
    fenderGeo,
    splitterGeo,
    skirtGeo,
    diffuserGeo,
    diffuserFinGeo,
    wingBladeGeo,
    wingEndplateGeo,
    wingPylonGeo,
    mirrorArmGeo,
    mirrorCapGeo,
    louverGeo,
    exhaustGeo,
    flameGeo,
    tireGeo,
    rimOuterGeo,
    rimHubGeo,
    spokeGeo,
    rotorGeo,
    caliperGeo,
    headlightGeo,
    taillightGeo,
    headlightBeamGeo,
    shadowPlaneGeo,
    dispose: () => {
      allGeos.forEach((g) => g.dispose());
    },
  };
}

export function createSupercar(
  geos: SharedCarGeometries,
  textures: ProceduralTextureSet,
  livery: CarLivery,
  isPlayer: boolean,
): SupercarInstance {
  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  // Materials — high roughness/metalness contrast across adjacent car surfaces
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: livery.paintHex,
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.35,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: livery.accentHex,
    metalness: 0.45,
    roughness: 0.25,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.25,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.8,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: textures.carbonAlbedo,
    bumpMap: textures.carbonBump,
    bumpScale: 0.015,
    roughness: 0.46,
    metalness: 0.25,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.88,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: livery.rimHex,
    metalness: 0.92,
    roughness: 0.18,
    envMapIntensity: 1.3,
  });

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0xb4bcc8,
    metalness: 0.95,
    roughness: 0.16,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.35,
    roughness: 0.35,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xdbeafe,
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.1,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 1. Primary Sculpted Chassis
  const chassis = new THREE.Mesh(geos.chassisGeo, paintMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyTiltGroup.add(chassis);

  // 2. Aerodynamic Tinted Canopy / Greenhouse
  const cabin = new THREE.Mesh(geos.cabinGeo, glassMat);
  cabin.castShadow = true;
  bodyTiltGroup.add(cabin);

  // 3. Livery Hood Accent Stripe
  const hoodStripe = new THREE.Mesh(geos.hoodStripeGeo, accentMat);
  hoodStripe.position.set(0, 0.725, 1.32);
  hoodStripe.rotation.x = 0.13;
  bodyTiltGroup.add(hoodStripe);

  // 4. Muscular Widebody Fenders (4 corners)
  const fenderCoords: [number, number, number][] = [
    [-0.88, 0.48, 1.32],
    [0.88, 0.48, 1.32],
    [-0.92, 0.52, -1.28],
    [0.92, 0.52, -1.28],
  ];
  for (const [fx, fy, fz] of fenderCoords) {
    const f = new THREE.Mesh(geos.fenderGeo, paintMat);
    f.position.set(fx, fy, fz);
    f.castShadow = true;
    bodyTiltGroup.add(f);
  }

  // 5. Carbon Fiber Front Splitter & Side Skirts
  const splitter = new THREE.Mesh(geos.splitterGeo, carbonMat);
  splitter.position.set(0, 0.17, 2.15);
  splitter.castShadow = true;
  bodyTiltGroup.add(splitter);

  // Accent pinstripe along front splitter lip
  const splitterAccent = new THREE.Mesh(
    new THREE.BoxGeometry(2.06, 0.025, 0.05),
    accentMat,
  );
  splitterAccent.position.set(0, 0.17, 2.47);
  bodyTiltGroup.add(splitterAccent);

  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(geos.skirtGeo, carbonMat);
    skirt.position.set(side * 0.98, 0.19, 0.02);
    bodyTiltGroup.add(skirt);
  }

  // 6. Rear Venturi Diffuser + 4 Vertical Strakes
  const diffuser = new THREE.Mesh(geos.diffuserGeo, carbonMat);
  diffuser.position.set(0, 0.23, -2.14);
  bodyTiltGroup.add(diffuser);

  for (const fx of [-0.54, -0.18, 0.18, 0.54]) {
    const fin = new THREE.Mesh(geos.diffuserFinGeo, carbonMat);
    fin.position.set(fx, 0.22, -2.22);
    bodyTiltGroup.add(fin);
  }

  // 7. Rear GT Wing + Twin Swan-Neck Pylons + Endplates
  const wingBlade = new THREE.Mesh(geos.wingBladeGeo, carbonMat);
  wingBlade.position.set(0, 1.18, -2.12);
  wingBlade.rotation.x = 0.08;
  wingBlade.castShadow = true;
  bodyTiltGroup.add(wingBlade);

  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(geos.wingPylonGeo, carbonMat);
    pylon.position.set(side * 0.44, 0.96, -2.02);
    pylon.rotation.x = -0.22;
    bodyTiltGroup.add(pylon);

    const endplate = new THREE.Mesh(geos.wingEndplateGeo, accentMat);
    endplate.position.set(side * 0.98, 1.16, -2.12);
    endplate.castShadow = true;
    bodyTiltGroup.add(endplate);
  }

  // 8. Twin Aero Side Mirrors
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(geos.mirrorArmGeo, carbonMat);
    arm.position.set(side * 0.88, 0.84, 0.64);
    bodyTiltGroup.add(arm);

    const cap = new THREE.Mesh(geos.mirrorCapGeo, paintMat);
    cap.position.set(side * 1.0, 0.88, 0.61);
    bodyTiltGroup.add(cap);
  }

  // 9. Rear Engine Bay Louvers
  for (let i = 0; i < 4; i++) {
    const louver = new THREE.Mesh(geos.louverGeo, carbonMat);
    louver.position.set(0, 0.875 - i * 0.015, -1.25 - i * 0.18);
    louver.rotation.x = -0.14;
    bodyTiltGroup.add(louver);
  }

  // 10. Quad Titanium Exhaust Tips + Twin Nitro Afterburner Flames
  for (const ex of [-0.46, -0.30, 0.30, 0.46]) {
    const pipe = new THREE.Mesh(geos.exhaustGeo, exhaustMat);
    pipe.position.set(ex, 0.32, -2.26);
    bodyTiltGroup.add(pipe);
  }

  const leftFlame = new THREE.Mesh(geos.flameGeo, flameMat);
  leftFlame.position.set(-0.38, 0.32, -2.36);
  leftFlame.visible = false;
  bodyTiltGroup.add(leftFlame);

  const rightFlame = new THREE.Mesh(geos.flameGeo, flameMat);
  rightFlame.position.set(0.38, 0.32, -2.36);
  rightFlame.visible = false;
  bodyTiltGroup.add(rightFlame);

  // 11. LED Headlight Blades & Full-Width Tail Light Bar
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(geos.headlightGeo, headlightMat);
    hl.position.set(side * 0.66, 0.50, 2.26);
    hl.rotation.y = side * -0.22;
    bodyTiltGroup.add(hl);
  }

  const tailBar = new THREE.Mesh(geos.taillightGeo, brakeLightMat);
  tailBar.position.set(0, 0.68, -2.31);
  bodyTiltGroup.add(tailBar);

  // Subtle ground projection glow for night headlights (cheap, clean, no shadow-map cost)
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 128;
  beamCanvas.height = 256;
  const bCtx = beamCanvas.getContext('2d')!;
  const grad = bCtx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(219, 234, 254, 0.34)');
  grad.addColorStop(0.45, 'rgba(191, 219, 254, 0.14)');
  grad.addColorStop(1.0, 'rgba(191, 219, 254, 0.0)');
  bCtx.fillStyle = grad;
  bCtx.beginPath();
  bCtx.moveTo(42, 256);
  bCtx.lineTo(86, 256);
  bCtx.lineTo(126, 0);
  bCtx.lineTo(2, 0);
  bCtx.closePath();
  bCtx.fill();
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  beamTex.colorSpace = THREE.SRGBColorSpace;
  const headlightBeamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    transparent: true,
    opacity: isPlayer ? 0.72 : 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const headlightBeam = new THREE.Mesh(geos.headlightBeamGeo, headlightBeamMat);
  headlightBeam.position.set(0, 0.08, 10.1);
  headlightBeam.visible = true;
  root.add(headlightBeam);

  // 12. 4 Independent Articulated Wheel Assemblies (bottom-center flush at y=0 via radius=0.36)
  const wheelCoords: { x: number; y: number; z: number; isFront: boolean }[] = [
    { x: -0.94, y: 0.36, z: 1.32, isFront: true },
    { x: 0.94, y: 0.36, z: 1.32, isFront: true },
    { x: -0.98, y: 0.36, z: -1.28, isFront: false },
    { x: 0.98, y: 0.36, z: -1.28, isFront: false },
  ];

  const frontWheelPivots: THREE.Group[] = [];
  const wheelSpinGroups: THREE.Group[] = [];

  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, wc.y, wc.z);
    root.add(pivot);

    // Non-spinning brake caliper mounted to knuckle
    const caliper = new THREE.Mesh(geos.caliperGeo, caliperMat);
    caliper.position.set(wc.x < 0 ? 0.06 : -0.06, 0.04, -0.14);
    pivot.add(caliper);

    const spinGroup = new THREE.Group();
    pivot.add(spinGroup);

    const tire = new THREE.Mesh(geos.tireGeo, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    const rimOuter = new THREE.Mesh(geos.rimOuterGeo, rimMat);
    spinGroup.add(rimOuter);

    const rimHub = new THREE.Mesh(geos.rimHubGeo, exhaustMat);
    spinGroup.add(rimHub);

    const rotor = new THREE.Mesh(geos.rotorGeo, exhaustMat);
    spinGroup.add(rotor);

    // 3 intersecting spoke bars (6-spoke star alloy look)
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(geos.spokeGeo, rimMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      spinGroup.add(spoke);
    }

    if (wc.isFront) {
      frontWheelPivots.push(pivot);
    }
    wheelSpinGroups.push(spinGroup);
  }

  // 13. Soft Radial Contact Shadow directly beneath car
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shadowPlane = new THREE.Mesh(geos.shadowPlaneGeo, shadowMat);
  shadowPlane.position.set(0, 0.03, 0.02);
  root.add(shadowPlane);

  return {
    root,
    bodyTiltGroup,
    frontWheelPivots: [frontWheelPivots[0], frontWheelPivots[1]],
    wheelSpinGroups,
    brakeLightMat,
    headlightMat,
    headlightBeam,
    nitroFlames: [leftFlame, rightFlame],
    paintMat,
    accentMat,
    rimMat,
    setLivery: (next: CarLivery) => {
      paintMat.color.setHex(next.paintHex);
      accentMat.color.setHex(next.accentHex);
      rimMat.color.setHex(next.rimHex);
    },
    setHeadlights: (on: boolean) => {
      headlightMat.emissiveIntensity = on ? 2.6 : 0.7;
      headlightBeam.visible = on;
    },
    updateVisuals: ({ steerAngle, wheelRotation, brakeIntensity, pitch, roll, boosting, time }) => {
      frontWheelPivots[0].rotation.y = steerAngle;
      frontWheelPivots[1].rotation.y = steerAngle;
      for (let i = 0; i < wheelSpinGroups.length; i++) {
        wheelSpinGroups[i].rotation.x = wheelRotation;
      }
      bodyTiltGroup.rotation.x = pitch;
      bodyTiltGroup.rotation.z = roll;
      brakeLightMat.emissiveIntensity = 1.2 + brakeIntensity * 3.6;

      if (boosting) {
        const flicker = 0.85 + Math.sin(time * 55) * 0.25;
        leftFlame.visible = true;
        rightFlame.visible = true;
        leftFlame.scale.set(1.0, 1.0, flicker);
        rightFlame.scale.set(1.0, 1.0, 0.85 + Math.cos(time * 62) * 0.25);
      } else {
        leftFlame.visible = false;
        rightFlame.visible = false;
      }
    },
  };
}
