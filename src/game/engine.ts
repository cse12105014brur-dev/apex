import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ATMOSPHERE_PRESETS,
  AtmosphereId,
  CAR_LIVERIES,
  CameraMode,
  CarLivery,
  GamePhase,
  HudSnapshot,
  InputState,
  MinimapPoint,
  MinimapRacer,
  RaceStanding,
} from './types';
import { BIOME_CONFIGS, getLevelById, LevelConfig } from './levels';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { createSharedCarGeometries, createSupercar, SharedCarGeometries, SupercarInstance } from './carModel';
import { buildCircuitTrack, CircuitTrack } from './trackBuilder';
import { RacingAudioEngine } from './audio';

const MAX_BASE_SPEED = 86; // m/s (~310 km/h)
const MAX_BOOST_SPEED = 104; // m/s (~374 km/h)
const SPEED_TO_KMH = 3.6;

interface RacerState {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  car: SupercarInstance;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  lateralVel: number;
  steerAngle: number;
  wheelRotation: number;
  pitch: number;
  roll: number;
  brakeIntensity: number;
  sampleIdx: number;
  prevT: number;
  lap: number;
  totalProgress: number;
  lapStartTime: number;
  bestLap: number | null;
  lastLap: number | null;
  finishTime: number | null;
  nitro: number;
  isBoosting: boolean;
  isDrifting: boolean;
  driftTime: number;
  driftScore: number;
  boostPadCooldown: number;
  aiTargetLane: number;
  aiLaneTimer: number;
  aiSkillOffset: number;
  aiAggression: number;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isSpark: boolean;
}

const AI_ROSTER: { name: string; livery: CarLivery; skillOffset: number; lane: number }[] = [
  { name: 'V. Rossi', livery: CAR_LIVERIES[1], skillOffset: 0.04, lane: -3.2 },
  { name: 'K. Sato', livery: CAR_LIVERIES[2], skillOffset: 0.01, lane: 3.2 },
  { name: 'L. Vance', livery: CAR_LIVERIES[3], skillOffset: -0.02, lane: -3.2 },
  { name: 'M. Lindqvist', livery: CAR_LIVERIES[4], skillOffset: -0.05, lane: 3.2 },
  {
    name: 'E. Moretti',
    livery: {
      id: 'solar',
      name: 'Solar Yellow',
      paintHex: 0xeab308,
      accentHex: 0x18181b,
      swatch: '#eab308',
      accentSwatch: '#18181b',
      rimHex: 0x18181b,
    },
    skillOffset: -0.08,
    lane: -3.2,
  },
];

// Reusable scratch objects — zero GC inside render loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _sunDir = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  dispose: () => void;
} {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x1c2b4a) },
    uHorizonColor: { value: new THREE.Color(0xe88b58) },
    uBottomColor: { value: new THREE.Color(0x2a1f24) },
    uSunColor: { value: new THREE.Color(0xffd09b) },
    uSunDir: { value: new THREE.Vector3(0.6, 0.25, -0.7).normalize() },
  };

  const geo = new THREE.SphereGeometry(950, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 col;
        if (h >= 0.0) {
          float t = pow(clamp(h, 0.0, 1.0), 0.52);
          col = mix(uHorizonColor, uTopColor, t);
        } else {
          float t = clamp(-h * 3.0, 0.0, 1.0);
          col = mix(uHorizonColor, uBottomColor, t);
        }

        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 10.0) * 0.45;
        float corona = pow(sunDot, 160.0) * 1.1;
        float disc = smoothstep(0.9982, 0.9994, sunDot) * 1.8;
        col += uSunColor * (halo + corona + disc);

        float band = exp(-abs(h - 0.07) * 14.0) * (0.06 + 0.04 * sin(dir.x * 8.0 + dir.z * 5.0));
        col += uHorizonColor * band;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return {
    mesh,
    uniforms,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export class RacingEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private textures: ProceduralTextureSet;
  private sharedCarGeos: SharedCarGeometries;
  private track: CircuitTrack;
  private skyDome: ReturnType<typeof createSkyDome>;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private audio: RacingAudioEngine;

  // Particle system
  private particles: Particle[] = [];
  private particlePoints: THREE.Points;
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private particleCursor = 0;

  // Racers
  private racers: RacerState[] = [];
  private player: RacerState;

  // Active level & game state
  private currentLevel: LevelConfig;
  private currentSunOffset = new THREE.Vector3(180, 72, -160);
  private phase: GamePhase = 'title';
  private atmosphere: AtmosphereId = 'biome';
  private cameraMode: CameraMode = 'chase';
  private playerLivery: CarLivery = CAR_LIVERIES[0];
  private input: InputState = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    nitro: false,
  };

  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private raceTimer = 0;
  private countdownTimer = 0;
  private lastCountdownStep = -1;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private prevGear = 1;
  private currentBanner: { text: string; accent: 'red' | 'amber' | 'cyan' | 'emerald'; timer: number } | null = null;
  private smoothedCamPos = new THREE.Vector3();
  private smoothedCamLook = new THREE.Vector3();
  private camInitialized = false;
  private hudEmitAccum = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextLost: () => void;

  constructor(
    container: HTMLElement,
    initialLevelId: number,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLost: () => void,
  ) {
    this.container = container;
    this.currentLevel = getLevelById(initialLevelId);
    this.onHudUpdate = onHudUpdate;
    this.onContextLost = onContextLost;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new RacingAudioEngine();

    // 1. Renderer setup with ACESFilmic & software-GL guard
    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    this.renderer = renderer;
    renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    // 2. Scene, Studio PBR Environment & Fog
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xc97b58, 0.00145);
    this.scene = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = this.envRT.texture;
    pmrem.dispose();

    // 3. Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(64, aspect, 0.25, 1450);

    // 4. Procedural Sky Dome
    this.skyDome = createSkyDome();
    scene.add(this.skyDome.mesh);

    // 5. Outdoor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x7c9ad6, 0x3b2c26, 1.05);
    scene.add(this.hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffb36b, 3.1);
    sunLight.position.set(180, 72, -160);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 420;
    const d = 52;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);
    scene.add(sunLight.target);
    this.sunLight = sunLight;

    // 6. Procedural Textures, Circuit Track & Shared Car Geometries
    this.textures = createProceduralTextures(renderer);
    this.track = buildCircuitTrack(this.textures, this.currentLevel);
    scene.add(this.track.group);

    this.sharedCarGeos = createSharedCarGeometries();

    // 7. Pooled Particle System
    const maxParticles = 240;
    this.particlePositions = new Float32Array(maxParticles * 3);
    this.particleColors = new Float32Array(maxParticles * 3);
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        isSpark: false,
      });
      this.particlePositions[i * 3 + 1] = -100;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 1.55,
      map: this.textures.particleSoft,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    scene.add(this.particlePoints);

    // 8. Spawn Player + 5 AI Supercars
    this.player = this.spawnRacers();
    this.positionGrid();

    // Apply native biome atmosphere
    this.applyAtmosphere();

    if (!this.isSoftwareGl) {
      renderer.compile(scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTimestamp = performance.now();
    this.emitHud();
    this.tick();
  }

  public getMinimapTrackPoints(): MinimapPoint[] {
    return this.track.minimapPoints;
  }

  public loadLevel(levelId: number, startImmediately = false): MinimapPoint[] {
    const nextLevel = getLevelById(levelId);
    this.currentLevel = nextLevel;

    // Tear down old track cleanly
    this.scene.remove(this.track.group);
    this.track.dispose();

    // Build new level's unique circuit & biome environment
    this.track = buildCircuitTrack(this.textures, nextLevel);
    this.scene.add(this.track.group);

    // Reset to biome's native signature lighting so every level showcases its unique atmosphere
    this.atmosphere = 'biome';
    this.applyAtmosphere();

    // Clear residual particles
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      this.particlePositions[i * 3 + 1] = -100;
    }
    this.particlePoints.geometry.attributes.position.needsUpdate = true;

    this.positionGrid();
    this.camInitialized = false;

    if (startImmediately) {
      this.startRace();
    } else {
      this.phase = 'title';
      this.currentBanner = null;
      this.track.setStartLights(0, false);
      this.audio.updateContinuous({
        active: false,
        rpmRatio: 0,
        throttle: 0,
        driftAmount: 0,
        boosting: false,
        speedRatio: 0,
      });
      this.emitHud();
    }

    return this.track.minimapPoints;
  }

  public setInput(next: Partial<InputState>): void {
    Object.assign(this.input, next);
  }

  public clearInputs(): void {
    this.input.throttle = false;
    this.input.brake = false;
    this.input.left = false;
    this.input.right = false;
    this.input.drift = false;
    this.input.nitro = false;
  }

  public setLivery(livery: CarLivery): void {
    this.playerLivery = livery;
    this.player.color = livery.swatch;
    this.player.car.setLivery(livery);
  }

  public setAtmosphere(id: AtmosphereId): void {
    this.atmosphere = id;
    this.applyAtmosphere();
  }

  private applyAtmosphere(): void {
    const biome = BIOME_CONFIGS[this.currentLevel.biome];
    if (this.atmosphere === 'biome') {
      // Blend biome signature palette with level's timeOfDay shift for extra per-level variety!
      const tod = this.currentLevel.timeOfDay;
      const topCol = new THREE.Color(biome.skyTop);
      const horCol = new THREE.Color(biome.skyHorizon);
      const botCol = new THREE.Color(biome.skyBottom);
      const sunCol = new THREE.Color(biome.sunColor);
      const fogCol = new THREE.Color(biome.fogColor);

      let sunInt = biome.sunIntensity;
      let hemiInt = biome.hemiIntensity;
      let headlights = biome.headlightsOn;
      let floodlights = biome.floodlightsOn;
      let exposure = biome.exposure;
      let sunY = biome.sunPosition[1];

      if (tod === 'night' && this.currentLevel.biome !== 'metropolis') {
        topCol.lerp(new THREE.Color(0x050814), 0.72);
        horCol.lerp(new THREE.Color(0x16223c), 0.65);
        botCol.lerp(new THREE.Color(0x060812), 0.7);
        fogCol.lerp(new THREE.Color(0x0e182e), 0.68);
        sunCol.lerp(new THREE.Color(0x8cb4ff), 0.6);
        sunInt *= 0.56;
        hemiInt *= 0.78;
        headlights = true;
        floodlights = true;
        exposure = Math.max(exposure, 1.24);
      } else if (tod === 'dawn') {
        horCol.lerp(new THREE.Color(0xf6a992), 0.35);
        sunCol.lerp(new THREE.Color(0xffcfb0), 0.35);
        sunY = Math.min(sunY, 74);
        headlights = true;
      } else if (tod === 'twilight') {
        topCol.lerp(new THREE.Color(0x16143a), 0.48);
        horCol.lerp(new THREE.Color(0xc26e8a), 0.38);
        fogCol.lerp(new THREE.Color(0x6e4c6b), 0.4);
        sunY = Math.min(sunY, 64);
        headlights = true;
        floodlights = true;
      } else if (tod === 'day' && this.currentLevel.biome !== 'volcanic' && this.currentLevel.biome !== 'metropolis') {
        sunY = Math.max(sunY, 155);
        sunInt *= 1.06;
      }

      this.skyDome.uniforms.uTopColor.value.copy(topCol);
      this.skyDome.uniforms.uHorizonColor.value.copy(horCol);
      this.skyDome.uniforms.uBottomColor.value.copy(botCol);
      this.skyDome.uniforms.uSunColor.value.copy(sunCol);
      this.currentSunOffset.set(biome.sunPosition[0], sunY, biome.sunPosition[2]);
      this.skyDome.uniforms.uSunDir.value.copy(this.currentSunOffset).normalize();

      this.sunLight.color.copy(sunCol);
      this.sunLight.intensity = sunInt;
      this.hemiLight.color.setHex(biome.hemiSky);
      this.hemiLight.groundColor.setHex(biome.hemiGround);
      this.hemiLight.intensity = hemiInt;

      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(fogCol);
        this.scene.fog.density = biome.fogDensity;
      }
      this.renderer.toneMappingExposure = exposure;
      this.track.setFloodlights(floodlights);
      for (const r of this.racers) {
        r.car.setHeadlights(headlights);
      }
      return;
    }

    const p = ATMOSPHERE_PRESETS[this.atmosphere];
    this.skyDome.uniforms.uTopColor.value.setHex(p.skyTop);
    this.skyDome.uniforms.uHorizonColor.value.setHex(p.skyHorizon);
    this.skyDome.uniforms.uBottomColor.value.setHex(p.skyBottom);
    this.skyDome.uniforms.uSunColor.value.setHex(p.sunColor);
    this.currentSunOffset.set(p.sunPosition[0], p.sunPosition[1], p.sunPosition[2]);
    this.skyDome.uniforms.uSunDir.value.copy(this.currentSunOffset).normalize();

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(p.fogColor);
      this.scene.fog.density = p.fogDensity;
    }
    this.renderer.toneMappingExposure = p.exposure;
    this.track.setFloodlights(p.floodlightsOn);
    for (const r of this.racers) {
      r.car.setHeadlights(p.headlightsOn);
    }
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'hood', 'far'];
    const idx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[idx];
    this.emitHud();
    return this.cameraMode;
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    return this.audio.toggleMute();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public startRace(): void {
    this.audio.unlock();
    this.positionGrid();
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownStep = 4;
    this.raceTimer = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.currentBanner = null;
    this.camInitialized = false;
    this.track.setStartLights(0, false);
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'racing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'racing';
    if (paused) {
      this.audio.updateContinuous({
        active: false,
        rpmRatio: 0,
        throttle: 0,
        driftAmount: 0,
        boosting: false,
        speedRatio: 0,
      });
    }
    this.emitHud();
  }

  public returnToTitle(): void {
    this.positionGrid();
    this.phase = 'title';
    this.currentBanner = null;
    this.track.setStartLights(0, false);
    this.audio.updateContinuous({
      active: false,
      rpmRatio: 0,
      throttle: 0,
      driftAmount: 0,
      boosting: false,
      speedRatio: 0,
    });
    this.emitHud();
  }

  public resetPlayerToTrack(): void {
    if (this.phase !== 'racing') return;
    const s = this.track.samples[this.player.sampleIdx];
    this.player.position.copy(s.point);
    this.player.yaw = Math.atan2(s.tangent.x, s.tangent.z);
    this.player.speed = Math.min(this.player.speed, 14);
    this.player.lateralVel = 0;
    this.showBanner('BACK ON TRACK', 'cyan', 1.2);
  }

  private spawnRacers(): RacerState {
    const playerCar = createSupercar(this.sharedCarGeos, this.textures, this.playerLivery, true);
    this.scene.add(playerCar.root);

    const playerState: RacerState = {
      id: 'player',
      name: 'YOU',
      color: this.playerLivery.swatch,
      isPlayer: true,
      car: playerCar,
      position: new THREE.Vector3(),
      yaw: 0,
      speed: 0,
      lateralVel: 0,
      steerAngle: 0,
      wheelRotation: 0,
      pitch: 0,
      roll: 0,
      brakeIntensity: 0,
      sampleIdx: 0,
      prevT: 0.99,
      lap: 1,
      totalProgress: 0,
      lapStartTime: 0,
      bestLap: null,
      lastLap: null,
      finishTime: null,
      nitro: 100,
      isBoosting: false,
      isDrifting: false,
      driftTime: 0,
      driftScore: 0,
      boostPadCooldown: 0,
      aiTargetLane: 0,
      aiLaneTimer: 0,
      aiSkillOffset: 0,
      aiAggression: 0,
    };
    this.racers.push(playerState);

    AI_ROSTER.forEach((ai, idx) => {
      const car = createSupercar(this.sharedCarGeos, this.textures, ai.livery, false);
      this.scene.add(car.root);
      this.racers.push({
        id: `ai-${idx}`,
        name: ai.name,
        color: ai.livery.swatch,
        isPlayer: false,
        car,
        position: new THREE.Vector3(),
        yaw: 0,
        speed: 0,
        lateralVel: 0,
        steerAngle: 0,
        wheelRotation: 0,
        pitch: 0,
        roll: 0,
        brakeIntensity: 0,
        sampleIdx: 0,
        prevT: 0.99,
        lap: 1,
        totalProgress: 0,
        lapStartTime: 0,
        bestLap: null,
        lastLap: null,
        finishTime: null,
        nitro: 100,
        isBoosting: false,
        isDrifting: false,
        driftTime: 0,
        driftScore: 0,
        boostPadCooldown: 0,
        aiTargetLane: ai.lane,
        aiLaneTimer: 2 + idx * 0.7,
        aiSkillOffset: ai.skillOffset,
        aiAggression: 0.5 + (idx % 3) * 0.2,
      });
    });

    return playerState;
  }

  private positionGrid(): void {
    const gridOrder = [
      this.racers[1],
      this.racers[2],
      this.racers[0], // Player starts P3 for exciting launch battles
      this.racers[3],
      this.racers[4],
      this.racers[5],
    ];

    gridOrder.forEach((racer, slot) => {
      const distBehindMeters = 9.5 + slot * 7.2;
      const tOffset = distBehindMeters / this.track.totalLength;
      const t = (1.0 - tOffset + 1.0) % 1.0;
      const lane = slot % 2 === 0 ? -3.1 : 3.1;

      this.track.sampleAtProgress(t, _v1, _v2, _v3);
      racer.position.copy(_v1).addScaledVector(_v3, lane);
      racer.yaw = Math.atan2(_v2.x, _v2.z);
      racer.speed = 0;
      racer.lateralVel = 0;
      racer.steerAngle = 0;
      racer.pitch = 0;
      racer.roll = 0;
      racer.brakeIntensity = 0;
      racer.sampleIdx = this.track.findClosestSampleIndex(racer.position);
      racer.prevT = t;
      racer.lap = 1;
      racer.totalProgress = -tOffset;
      racer.lapStartTime = 0;
      racer.bestLap = null;
      racer.lastLap = null;
      racer.finishTime = null;
      racer.nitro = 100;
      racer.isBoosting = false;
      racer.isDrifting = false;
      racer.driftTime = 0;
      racer.driftScore = 0;
      racer.boostPadCooldown = 0;
      racer.aiTargetLane = lane;

      racer.car.root.position.copy(racer.position);
      racer.car.root.rotation.set(0, racer.yaw, 0);
      racer.car.updateVisuals({
        steerAngle: 0,
        wheelRotation: racer.wheelRotation,
        brakeIntensity: 0.25,
        pitch: 0,
        roll: 0,
        boosting: false,
        time: this.elapsedTime,
      });
    });
  }

  private showBanner(text: string, accent: 'red' | 'amber' | 'cyan' | 'emerald', duration = 1.6): void {
    this.currentBanner = { text, accent, timer: duration };
  }

  private spawnParticle(pos: THREE.Vector3, vel: THREE.Vector3, isSpark: boolean): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.life = 0;
    p.maxLife = isSpark ? 0.26 + Math.random() * 0.2 : 0.45 + Math.random() * 0.35;
    p.isSpark = isSpark;
  }

  private updateParticles(dt: number): void {
    const posArr = this.particlePositions;
    const colArr = this.particleColors;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        posArr[i * 3 + 1] = -100;
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      if (p.isSpark) {
        p.vel.y -= 18 * dt;
      } else {
        p.vel.multiplyScalar(Math.max(0, 1 - 2.6 * dt));
        p.vel.y += 1.6 * dt;
      }
      const fade = 1 - p.life / p.maxLife;
      posArr[i * 3] = p.pos.x;
      posArr[i * 3 + 1] = p.pos.y;
      posArr[i * 3 + 2] = p.pos.z;

      if (p.isSpark) {
        colArr[i * 3] = 1.0 * fade;
        colArr[i * 3 + 1] = 0.65 * fade;
        colArr[i * 3 + 2] = 0.15 * fade;
      } else {
        const g = 0.78 * fade;
        colArr[i * 3] = g;
        colArr[i * 3 + 1] = g;
        colArr[i * 3 + 2] = g * 1.04;
      }
    }
    this.particlePoints.geometry.attributes.position.needsUpdate = true;
    this.particlePoints.geometry.attributes.color.needsUpdate = true;
  }

  private computeGearAndRpm(speedMs: number): { gear: number; rpmRatio: number } {
    if (speedMs < -0.5) return { gear: 0, rpmRatio: Math.min(1, Math.abs(speedMs) / 22) };
    const kmh = Math.max(0, speedMs * SPEED_TO_KMH);
    const gearMax = [0, 72, 118, 166, 214, 264, 315, 385];
    let gear = 1;
    for (let g = 1; g <= 7; g++) {
      if (kmh <= gearMax[g] || g === 7) {
        gear = g;
        break;
      }
    }
    const low = gear === 1 ? 0 : gearMax[gear - 1] * 0.74;
    const high = gearMax[gear];
    const rpmRatio = THREE.MathUtils.clamp((kmh - low) / Math.max(1, high - low), 0.16, 1.0);
    return { gear, rpmRatio };
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const steerInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
    const throttle = this.input.throttle ? 1 : 0;
    const brake = this.input.brake ? 1 : 0;
    const wantsDrift = this.input.drift && p.speed > 18 && Math.abs(steerInput) > 0.1;
    const wantsNitro = this.input.nitro && p.nitro > 2 && throttle > 0 && p.speed > 10;

    p.isBoosting = wantsNitro;
    if (p.isBoosting) {
      p.nitro = Math.max(0, p.nitro - 26 * dt);
    } else {
      p.nitro = Math.min(100, p.nitro + (p.isDrifting ? 18 : 2.8) * dt);
    }

    p.sampleIdx = this.track.findClosestSampleIndex(p.position, p.sampleIdx);
    const sample = this.track.samples[p.sampleIdx];
    _v1.subVectors(p.position, sample.point);
    const lateralDist = _v1.dot(sample.right);
    const onAsphalt = Math.abs(lateralDist) <= this.track.roadWidth * 0.5 + 1.25;

    const topSpeed = (p.isBoosting ? MAX_BOOST_SPEED : MAX_BASE_SPEED) * (onAsphalt ? 1.0 : 0.68);
    let accel = 0;
    if (throttle > 0) {
      const speedFrac = THREE.MathUtils.clamp(p.speed / topSpeed, 0, 1);
      const baseAccel = p.isBoosting ? 46 : 31;
      accel = baseAccel * (1.0 - speedFrac * 0.62);
    }
    if (brake > 0) {
      accel -= p.speed > 1.5 ? 54 : 18;
    }

    const drag = (onAsphalt ? 0.0024 : 0.011) * p.speed * Math.abs(p.speed) + (onAsphalt ? 0.22 : 1.1) * p.speed;
    p.speed += (accel - drag) * dt;
    p.speed = THREE.MathUtils.clamp(p.speed, -18, topSpeed + (p.isBoosting ? 4 : 0));
    if (throttle === 0 && brake === 0 && Math.abs(p.speed) < 0.25) {
      p.speed = 0;
    }

    const speedFactor = THREE.MathUtils.clamp(Math.abs(p.speed) / 14, 0, 1);
    const highSpeedStability = THREE.MathUtils.lerp(1.0, 0.52, THREE.MathUtils.clamp(Math.abs(p.speed) / 90, 0, 1));
    const turnRate = (wantsDrift ? 2.55 : 1.95) * speedFactor * highSpeedStability;
    const dirSign = p.speed >= -0.2 ? 1 : -1;

    p.yaw += steerInput * turnRate * dirSign * dt;
    p.steerAngle = THREE.MathUtils.damp(p.steerAngle, steerInput * 0.42, 12, dt);

    const targetLat = wantsDrift ? -steerInput * Math.min(18, p.speed * 0.24) : 0;
    p.lateralVel = THREE.MathUtils.damp(p.lateralVel, targetLat, wantsDrift ? 5.5 : 10.0, dt);

    const wasDrifting = p.isDrifting;
    p.isDrifting = Math.abs(p.lateralVel) > 3.2 && p.speed > 20;
    if (p.isDrifting) {
      p.driftTime += dt;
      p.driftScore += Math.round(Math.abs(p.lateralVel) * dt * 18);
      if (!wasDrifting && p.driftTime > 0.25) {
        this.showBanner('DRIFT BOOST +NITRO', 'amber', 0.9);
      }
    } else {
      p.driftTime = 0;
    }

    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);

    p.position.x += (fwdX * p.speed + rightX * p.lateralVel) * dt;
    p.position.z += (fwdZ * p.speed + rightZ * p.lateralVel) * dt;

    this.constrainToCircuit(p, true);

    if (p.boostPadCooldown > 0) {
      p.boostPadCooldown -= dt;
    } else {
      for (let i = 0; i < this.track.boostPads.length; i++) {
        const pad = this.track.boostPads[i];
        const dx = p.position.x - pad.position.x;
        const dz = p.position.z - pad.position.z;
        if (dx * dx + dz * dz < pad.radius * pad.radius) {
          p.boostPadCooldown = 1.4;
          p.nitro = Math.min(100, p.nitro + 35);
          p.speed = Math.min(MAX_BOOST_SPEED, p.speed + 18);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
          this.audio.playBoostPad();
          this.showBanner('SPEED PAD +35% NITRO', 'cyan', 1.1);
          break;
        }
      }
    }

    const targetPitch = brake > 0 && p.speed > 4 ? 0.045 : p.isBoosting ? -0.04 : throttle > 0 ? -0.022 : 0;
    const targetRoll = -steerInput * Math.min(1, p.speed / 50) * (p.isDrifting ? 0.085 : 0.052);
    p.pitch = THREE.MathUtils.damp(p.pitch, targetPitch, 9, dt);
    p.roll = THREE.MathUtils.damp(p.roll, targetRoll, 9, dt);
    p.brakeIntensity = THREE.MathUtils.damp(p.brakeIntensity, brake > 0 ? 1 : 0, 14, dt);
    p.wheelRotation += (p.speed / 0.36) * dt;

    if ((p.isDrifting || (!onAsphalt && p.speed > 14)) && Math.random() < 0.8) {
      for (const side of [-0.9, 0.9]) {
        _v2.set(
          p.position.x - fwdX * 1.4 + rightX * side,
          p.position.y + 0.22,
          p.position.z - fwdZ * 1.4 + rightZ * side,
        );
        _v3.set((Math.random() - 0.5) * 2.5, 0.9 + Math.random() * 1.2, (Math.random() - 0.5) * 2.5);
        this.spawnParticle(_v2, _v3, false);
      }
    }

    const { gear, rpmRatio } = this.computeGearAndRpm(p.speed);
    if (gear > this.prevGear && p.speed > 10) {
      this.audio.playGearShift();
    }
    this.prevGear = gear;

    this.audio.updateContinuous({
      active: true,
      rpmRatio,
      throttle,
      driftAmount: p.isDrifting ? Math.min(1, Math.abs(p.lateralVel) / 10) : 0,
      boosting: p.isBoosting,
      speedRatio: Math.abs(p.speed) / MAX_BASE_SPEED,
    });

    this.updateLapProgress(p);
  }

  private updateAI(ai: RacerState, dt: number): void {
    ai.sampleIdx = this.track.findClosestSampleIndex(ai.position, ai.sampleIdx);
    const n = this.track.samples.length;

    ai.aiLaneTimer -= dt;
    if (ai.aiLaneTimer <= 0) {
      ai.aiLaneTimer = 2.5 + Math.random() * 3.5;
      ai.aiTargetLane = (Math.random() - 0.5) * (this.track.roadWidth * 0.6);
    }

    const lookAheadIdx = (ai.sampleIdx + 10) % n;
    const farLookIdx = (ai.sampleIdx + 22) % n;
    const targetSample = this.track.samples[lookAheadIdx];
    const farSample = this.track.samples[farLookIdx];

    _v1.copy(targetSample.point).addScaledVector(targetSample.right, ai.aiTargetLane);
    const dx = _v1.x - ai.position.x;
    const dz = _v1.z - ai.position.z;
    const desiredYaw = Math.atan2(dx, dz);

    let yawDiff = desiredYaw - ai.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

    const maxTurn = 2.65 * dt;
    ai.yaw += THREE.MathUtils.clamp(yawDiff, -maxTurn, maxTurn);
    ai.steerAngle = THREE.MathUtils.damp(ai.steerAngle, THREE.MathUtils.clamp(yawDiff * 1.4, -0.4, 0.4), 10, dt);

    const upcomingCurve = Math.abs(targetSample.curvature) + Math.abs(farSample.curvature);
    const cornerSlowdown = THREE.MathUtils.clamp(1.0 - upcomingCurve * 1.45, 0.56, 1.0);
    const gapToPlayer = this.player.totalProgress - ai.totalProgress;
    const rubberBand = THREE.MathUtils.clamp(1.0 + gapToPlayer * 0.2, 0.88, 1.12);
    const levelSkill = THREE.MathUtils.clamp(this.currentLevel.aiBaseSkill + ai.aiSkillOffset, 0.72, 1.08);
    const desiredSpeed = MAX_BASE_SPEED * 0.89 * levelSkill * cornerSlowdown * rubberBand;

    const prevSpeed = ai.speed;
    if (ai.speed < desiredSpeed) {
      ai.speed = Math.min(desiredSpeed, ai.speed + 24 * dt);
    } else {
      ai.speed = Math.max(desiredSpeed, ai.speed - 36 * dt);
    }
    ai.brakeIntensity = THREE.MathUtils.damp(ai.brakeIntensity, ai.speed < prevSpeed - 0.2 ? 0.9 : 0, 10, dt);

    ai.position.x += Math.sin(ai.yaw) * ai.speed * dt;
    ai.position.z += Math.cos(ai.yaw) * ai.speed * dt;
    ai.wheelRotation += (ai.speed / 0.36) * dt;
    ai.roll = THREE.MathUtils.damp(ai.roll, -ai.steerAngle * 0.14, 8, dt);

    this.constrainToCircuit(ai, false);
    this.updateLapProgress(ai);
  }

  private constrainToCircuit(racer: RacerState, isPlayer: boolean): void {
    racer.sampleIdx = this.track.findClosestSampleIndex(racer.position, racer.sampleIdx);
    const s = this.track.samples[racer.sampleIdx];
    const nextS = this.track.samples[(racer.sampleIdx + 1) % this.track.samples.length];

    _v1.subVectors(racer.position, s.point);
    const segLen = Math.max(0.01, s.point.distanceTo(nextS.point));
    const along = THREE.MathUtils.clamp(_v1.dot(s.tangent) / segLen, 0, 1);
    const surfaceY = THREE.MathUtils.lerp(s.point.y, nextS.point.y, along);
    racer.position.y = surfaceY + 0.04;

    const maxLat = this.track.barrierHalfWidth - 1.35;
    const lat = _v1.dot(s.right);
    if (Math.abs(lat) > maxLat) {
      const sign = Math.sign(lat);
      const excess = Math.abs(lat) - maxLat;
      racer.position.addScaledVector(s.right, -sign * excess);
      racer.lateralVel *= -0.35;

      const trackYaw = Math.atan2(s.tangent.x, s.tangent.z);
      let diff = trackYaw - racer.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      racer.yaw += diff * 0.32;

      if (isPlayer && racer.speed > 14) {
        const impact = Math.min(1, racer.speed / 70);
        racer.speed *= 0.84;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.42 * impact);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.032 * impact);
        this.audio.playCollision(impact);

        for (let i = 0; i < 10; i++) {
          _v2.copy(racer.position).addScaledVector(s.right, sign * 0.9);
          _v2.y += 0.45;
          _v3.set(
            (Math.random() - 0.5) * 10 - s.right.x * sign * 5,
            2.5 + Math.random() * 5,
            (Math.random() - 0.5) * 10 - s.right.z * sign * 5,
          );
          this.spawnParticle(_v2, _v3, true);
        }
      } else {
        racer.speed *= 0.92;
      }
    }
  }

  private resolveCarCollisions(): void {
    const minDist = 2.65;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i];
        const b = this.racers[j];
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < minDistSq) {
          const dist = Math.sqrt(d2);
          const overlap = (minDist - dist) * 0.52;
          const nx = dx / dist;
          const nz = dz / dist;

          a.position.x -= nx * overlap;
          a.position.z -= nz * overlap;
          b.position.x += nx * overlap;
          b.position.z += nz * overlap;

          const avgSpeed = (a.speed + b.speed) * 0.5;
          a.speed = THREE.MathUtils.lerp(a.speed, avgSpeed, 0.25);
          b.speed = THREE.MathUtils.lerp(b.speed, avgSpeed, 0.25);

          if (a.isPlayer || b.isPlayer) {
            const rel = Math.min(1, Math.abs(a.speed - b.speed) / 35 + 0.25);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.36 * rel);
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.035 * rel);
            this.audio.playCollision(rel);

            _v2.set((a.position.x + b.position.x) * 0.5, a.position.y + 0.5, (a.position.z + b.position.z) * 0.5);
            for (let k = 0; k < 8; k++) {
              _v3.set((Math.random() - 0.5) * 12, 2 + Math.random() * 5, (Math.random() - 0.5) * 12);
              this.spawnParticle(_v2, _v3, true);
            }
          }
        }
      }
    }
  }

  private updateLapProgress(racer: RacerState): void {
    const t = racer.sampleIdx / this.track.samples.length;
    const totalLaps = this.currentLevel.laps;

    if (racer.prevT > 0.82 && t < 0.18) {
      if (racer.totalProgress >= 0.45) {
        const lapDur = this.raceTimer - racer.lapStartTime;
        racer.lastLap = lapDur;
        if (racer.bestLap === null || lapDur < racer.bestLap) {
          racer.bestLap = lapDur;
        }
        racer.lapStartTime = this.raceTimer;
        racer.lap += 1;

        if (racer.isPlayer) {
          if (racer.lap > totalLaps) {
            racer.finishTime = this.raceTimer;
            this.phase = 'finished';
            this.audio.playLapChime(true);
            this.audio.updateContinuous({
              active: false,
              rpmRatio: 0,
              throttle: 0,
              driftAmount: 0,
              boosting: false,
              speedRatio: 0,
            });
            this.showBanner('CHECKERED FLAG', 'emerald', 3.0);
            this.emitHud();
          } else {
            this.audio.playLapChime(false);
            this.showBanner(
              racer.lap === totalLaps ? 'FINAL LAP' : `LAP ${racer.lap} / ${totalLaps}`,
              racer.lap === totalLaps ? 'red' : 'amber',
              2.0,
            );
          }
        } else if (racer.lap > totalLaps && racer.finishTime === null) {
          racer.finishTime = this.raceTimer;
        }
      }
    }

    racer.prevT = t;
    if (racer.lap === 1 && t > 0.85 && racer.totalProgress < 0.25) {
      racer.totalProgress = t - 1.0;
    } else {
      racer.totalProgress = (racer.lap - 1) + t;
    }
  }

  private syncCarMeshes(): void {
    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      r.car.root.position.copy(r.position);
      r.car.root.rotation.set(0, r.yaw, 0);
      r.car.updateVisuals({
        steerAngle: r.steerAngle,
        wheelRotation: r.wheelRotation,
        brakeIntensity: r.brakeIntensity,
        pitch: r.pitch,
        roll: r.roll,
        boosting: r.isBoosting,
        time: this.elapsedTime,
      });
    }
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      const angle = this.elapsedTime * 0.26 + 0.55;
      const radius = 6.9;
      _camTargetPos.set(
        this.player.position.x + Math.sin(angle) * radius,
        this.player.position.y + 1.85 + Math.sin(this.elapsedTime * 0.4) * 0.22,
        this.player.position.z + Math.cos(angle) * radius,
      );
      _camLookAt.set(
        this.player.position.x,
        this.player.position.y + 0.72,
        this.player.position.z + 0.2,
      );
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 50, 6, dt);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(_camTargetPos);
      this.camera.lookAt(_camLookAt);
      this.skyDome.mesh.position.copy(this.camera.position);
      this.sunLight.target.position.copy(this.player.position);
      this.sunLight.position.copy(this.player.position).add(this.currentSunOffset);
      return;
    }

    const p = this.player;
    const fwdX = Math.sin(p.yaw);
    const fwdZ = Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);
    const speedRatio = THREE.MathUtils.clamp(Math.abs(p.speed) / MAX_BASE_SPEED, 0, 1.25);

    if (this.cameraMode === 'hood') {
      _camTargetPos.set(p.position.x + fwdX * 0.55, p.position.y + 1.18, p.position.z + fwdZ * 0.55);
      _camLookAt.set(p.position.x + fwdX * 26, p.position.y + 1.05, p.position.z + fwdZ * 26);
      const targetFov = 68 + speedRatio * 14 + (p.isBoosting ? 7 : 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(_camTargetPos);
      this.camera.lookAt(_camLookAt);
    } else {
      const isFar = this.cameraMode === 'far';
      const dist = (isFar ? 9.8 : 7.1) + speedRatio * 1.15 + (p.isBoosting ? 1.1 : 0);
      const height = isFar ? 3.8 : 2.65;
      const swing = -p.steerAngle * 1.55;

      _camTargetPos.set(
        p.position.x - fwdX * dist + rightX * swing,
        p.position.y + height,
        p.position.z - fwdZ * dist + rightZ * swing,
      );
      _camLookAt.set(p.position.x + fwdX * 10, p.position.y + 1.15, p.position.z + fwdZ * 10);

      if (!this.camInitialized) {
        this.smoothedCamPos.copy(_camTargetPos);
        this.smoothedCamLook.copy(_camLookAt);
        this.camInitialized = true;
      } else {
        this.smoothedCamPos.x = THREE.MathUtils.damp(this.smoothedCamPos.x, _camTargetPos.x, 11.5, dt);
        this.smoothedCamPos.y = THREE.MathUtils.damp(this.smoothedCamPos.y, _camTargetPos.y, 11.5, dt);
        this.smoothedCamPos.z = THREE.MathUtils.damp(this.smoothedCamPos.z, _camTargetPos.z, 11.5, dt);

        this.smoothedCamLook.x = THREE.MathUtils.damp(this.smoothedCamLook.x, _camLookAt.x, 16, dt);
        this.smoothedCamLook.y = THREE.MathUtils.damp(this.smoothedCamLook.y, _camLookAt.y, 16, dt);
        this.smoothedCamLook.z = THREE.MathUtils.damp(this.smoothedCamLook.z, _camLookAt.z, 16, dt);
      }

      const targetFov = (isFar ? 60 : 62) + speedRatio * 13 + (p.isBoosting ? 8 : 0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();

      this.camera.position.copy(this.smoothedCamPos);
      const boostTremble = p.isBoosting ? 0.045 : 0;
      const totalShake = this.shakeIntensity + boostTremble;
      if (totalShake > 0.002) {
        this.camera.position.x += (Math.random() - 0.5) * totalShake;
        this.camera.position.y += (Math.random() - 0.5) * totalShake * 0.7;
      }
      this.camera.lookAt(this.smoothedCamLook);
    }

    this.skyDome.mesh.position.copy(this.camera.position);
    _sunDir.copy(this.currentSunOffset);
    this.sunLight.target.position.copy(this.player.position);
    this.sunLight.position.copy(this.player.position).add(_sunDir);
  }

  private computeStandings(): RaceStanding[] {
    const sorted = [...this.racers].sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
      if (a.finishTime !== null) return -1;
      if (b.finishTime !== null) return 1;
      return b.totalProgress - a.totalProgress;
    });

    return sorted.map((r, idx) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      isPlayer: r.isPlayer,
      position: idx + 1,
      finishTime: r.finishTime,
      progress: r.totalProgress,
      bestLap: r.bestLap,
    }));
  }

  private emitHud(): void {
    const standings = this.computeStandings();
    const playerStanding = standings.find((s) => s.isPlayer);
    const { gear, rpmRatio } = this.computeGearAndRpm(this.player.speed);

    const s = this.track.samples[this.player.sampleIdx];
    const dotForward = Math.sin(this.player.yaw) * s.tangent.x + Math.cos(this.player.yaw) * s.tangent.z;
    const wrongWay = this.phase === 'racing' && this.player.speed > 5 && dotForward < -0.35;

    const minimapRacers: MinimapRacer[] = this.racers.map((r) => {
      const pt = this.track.projectToMinimap(r.position.x, r.position.z);
      return { id: r.id, x: pt.x, y: pt.y, isPlayer: r.isPlayer, color: r.color };
    });

    this.onHudUpdate({
      phase: this.phase,
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      levelLocation: this.currentLevel.location,
      biome: this.currentLevel.biome,
      biomeName: this.currentLevel.biomeName,
      speedKmh: Math.round(Math.abs(this.player.speed) * SPEED_TO_KMH),
      rpmRatio:
        this.phase === 'countdown' && this.input.throttle
          ? 0.55 + Math.sin(this.elapsedTime * 28) * 0.14
          : rpmRatio,
      gear,
      nitro: Math.round(this.player.nitro),
      isBoosting: this.player.isBoosting,
      isDrifting: this.player.isDrifting,
      driftScore: this.player.driftScore,
      position: playerStanding ? playerStanding.position : 1,
      totalCars: this.racers.length,
      lap: Math.min(this.player.lap, this.currentLevel.laps),
      totalLaps: this.currentLevel.laps,
      lapTime: Math.max(0, this.raceTimer - this.player.lapStartTime),
      totalTime: this.raceTimer,
      bestLap: this.player.bestLap,
      lastLap: this.player.lastLap,
      countdownValue: Math.ceil(this.countdownTimer),
      wrongWay,
      bannerText: this.currentBanner ? this.currentBanner.text : null,
      bannerAccent: this.currentBanner ? this.currentBanner.accent : 'amber',
      minimapRacers,
      standings,
      cameraMode: this.cameraMode,
    });
  }

  private stepSimulation(dt: number): void {
    this.elapsedTime += dt;
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 9, dt);

    if (this.currentBanner) {
      this.currentBanner.timer -= dt;
      if (this.currentBanner.timer <= 0) {
        this.currentBanner = null;
      }
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer);
      if (step !== this.lastCountdownStep) {
        this.lastCountdownStep = step;
        if (step === 3) {
          this.track.setStartLights(2, false);
          this.audio.playCountdownTone(false);
        } else if (step === 2) {
          this.track.setStartLights(4, false);
          this.audio.playCountdownTone(false);
        } else if (step === 1) {
          this.track.setStartLights(5, false);
          this.audio.playCountdownTone(false);
        } else if (step <= 0) {
          this.track.setStartLights(5, true);
          this.audio.playCountdownTone(true);
          this.phase = 'racing';
          this.showBanner('GO!', 'emerald', 1.1);
        }
        this.emitHud();
      }
      this.audio.updateContinuous({
        active: true,
        rpmRatio: this.input.throttle ? 0.62 + Math.sin(this.elapsedTime * 26) * 0.12 : 0.16,
        throttle: this.input.throttle ? 0.85 : 0.05,
        driftAmount: 0,
        boosting: false,
        speedRatio: 0,
      });
    } else if (this.phase === 'racing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.raceTimer += dt;
        this.updatePlayer(dt);
        for (let i = 1; i < this.racers.length; i++) {
          this.updateAI(this.racers[i], dt);
        }
        this.resolveCarCollisions();
      }
    } else if (this.phase === 'finished') {
      this.player.speed = THREE.MathUtils.damp(this.player.speed, 22, 1.5, dt);
      this.updateAI(this.player, dt);
      for (let i = 1; i < this.racers.length; i++) {
        this.updateAI(this.racers[i], dt);
      }
    }

    this.syncCarMeshes();
    this.updateParticles(dt);
    this.updateCamera(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.audio.dispose();
    this.track.dispose();
    this.sharedCarGeos.dispose();
    this.textures.dispose();
    this.skyDome.dispose();
    this.particlePoints.geometry.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
    this.envRT.dispose();
    this.renderer.dispose();
  }
}
