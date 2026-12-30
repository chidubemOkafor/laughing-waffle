import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The landing-page hero scene: a stylised golden waffle whose pockets hold
 * "content cells". Cells pop out of their pockets when they are published
 * (random pulses), when the cursor hovers them, and when a click sends a
 * ripple across the surface. Published cells emit data particles that rise
 * into a pair of orbiting "API" rings.
 *
 * The module is framework-free: it creates its own canvas inside `container`
 * and positions the waffle over `anchor`, an element in the page layout, so
 * responsive placement is handled entirely by CSS.
 */

export type WaffleSceneOptions = {
  /** Element whose box the waffle should be centred on and sized to. */
  anchor?: HTMLElement | null;
  reducedMotion?: boolean;
  onReady?: () => void;
};

export type WaffleScene = {
  setPointer(clientX: number, clientY: number): void;
  clearPointer(): void;
  /** Sends a ripple from the given screen point. Returns false if it missed the waffle. */
  ripple(clientX: number, clientY: number): boolean;
  setActive(active: boolean): void;
  relayout(): void;
  dispose(): void;
};

/* ─── Geometry ─────────────────────────────────────────────────────────── */

const GRID_HALF = 7;
const RIM_RADIUS = 6.75;
const RIM_TUBE = 0.42;
const OUTER_RADIUS = RIM_RADIUS + RIM_TUBE;
const RIDGE_WIDTH = 0.2;
const RIDGE_HEIGHT = 0.74;
const RIDGE_TOP = 0.34;
const CELL_SIZE = 0.66;
const CELL_HEIGHT = 1.2;
const CELL_REST_Y = -0.72; // top sits ~0.46 below the ridges, so pockets read as pockets
const CELL_LIMIT = 6.2; // a cell's far corner must sit inside this radius

/* ─── Motion ───────────────────────────────────────────────────────────── */

const MOUSE_RADIUS = 2.3;
const MOUSE_LIFT = 1.0;
const PULSE_LIFT = 1.3;
const RIPPLE_LIFT = 0.95;
const RIPPLE_SPEED = 7.5;
const SPIN_SPEED = 0.05;
const INTRO_DURATION = 2.4;

const PARTICLE_POOL = 360;
const DUST_COUNT = 460;

const ELEVATION = THREE.MathUtils.degToRad(34);
const CAMERA_TARGET = new THREE.Vector3(0, 0.25, 0);

const ACCENTS = {
  coral: new THREE.Color("#ff6b5a"),
  teal: new THREE.Color("#23b8a9"),
  sky: new THREE.Color("#5b8def"),
  amber: new THREE.Color("#f4b740"),
  butter: new THREE.Color("#ffd67a")
};
const PULSE_COLORS = [ACCENTS.coral, ACCENTS.teal, ACCENTS.sky, ACCENTS.coral];

/* ─── Helpers ──────────────────────────────────────────────────────────── */

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smoothstep = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const damp = (lambda: number, dt: number) => 1 - Math.exp(-lambda * dt);
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Rise quickly, then settle back over ~2.4s. */
function pulseEnvelope(age: number) {
  if (age < 0) return 0;
  if (age < 0.42) return easeOutCubic(age / 0.42);
  const fall = 1 - (age - 0.42) / 2.0;
  return fall > 0 ? fall * fall : 0;
}

function makeGlowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(0.6, "rgba(255,255,255,0.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Soft point sprites, normally blended because the page behind is light; size is in world units. */
function makePointsMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 400 } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uScale;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aAlpha < 0.004 ? 0.0 : aSize * uScale / -mv.z;
        vAlpha = aAlpha;
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = 1.0 - smoothstep(0.0, 1.0, d);
        a *= a;
        if (a * vAlpha < 0.002) discard;
        gl_FragColor = vec4(vColor, a * vAlpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
}

/** Ambient dust that drifts upward and twinkles entirely on the GPU. */
function makeDustMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 400 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      attribute float aSpeed;
      attribute vec3 aColor;
      uniform float uScale;
      uniform float uTime;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * aSpeed + 9.0, 26.0) - 9.0;
        p.x += sin(uTime * 0.2 + aPhase) * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uScale / -mv.z;
        float edge = smoothstep(-9.0, -6.0, p.y) * (1.0 - smoothstep(13.0, 17.0, p.y));
        vAlpha = aAlpha * edge * (0.45 + 0.55 * sin(uTime * (0.6 + aSpeed * 3.0) + aPhase));
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = 1.0 - smoothstep(0.0, 1.0, d);
        if (a * vAlpha < 0.002) discard;
        gl_FragColor = vec4(vColor, a * a * max(vAlpha, 0.0));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
}

/* ─── Scene ────────────────────────────────────────────────────────────── */

export function createWaffleScene(container: HTMLElement, options: WaffleSceneOptions = {}): WaffleScene {
  const reducedMotion = Boolean(options.reducedMotion);
  const anchor = options.anchor ?? null;
  const isSmallScreen = window.matchMedia("(max-width: 640px)").matches;

  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  container.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  const maxPixelRatio = Math.min(window.devicePixelRatio || 1, isSmallScreen ? 2 : 1.75);
  let pixelRatio = maxPixelRatio;
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnvironment = new RoomEnvironment();
  const envTexture = pmrem.fromScene(roomEnvironment, 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.42;

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 160);

  /* Lights ---------------------------------------------------------------- */

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a160a, 0.5));

  const key = new THREE.DirectionalLight(0xffe2b8, 3.1);
  key.position.set(9, 11, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 4;
  key.shadow.camera.far = 40;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 2;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xff6b5a, 2.6);
  rim.position.set(-11, 5, -10);
  scene.add(rim);

  /* Hierarchy: tilt (pointer parallax, intro) → spin (slow rotation) ------ */

  const tilt = new THREE.Group();
  const spin = new THREE.Group();
  tilt.add(spin);
  scene.add(tilt);

  /* Materials ------------------------------------------------------------- */

  const ridgeMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ebb46a"),
    roughness: 0.38,
    metalness: 0.06
  });
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#c97a2e"),
    roughness: 0.4,
    metalness: 0.06
  });
  const baseMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#6e3510"),
    roughness: 0.7
  });
  const cellMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.06
  });
  // Per-instance emissive glow (aGlow = colour × intensity).
  cellMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aGlow;\nvarying vec3 vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGlow;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;");
  };

  /* Waffle body ----------------------------------------------------------- */

  const baseGeometry = new THREE.CylinderGeometry(RIM_RADIUS, RIM_RADIUS - 0.35, 1.3, 96, 1);
  const base = new THREE.Mesh(baseGeometry, baseMaterial);
  base.position.y = -0.2 - 0.65;
  base.receiveShadow = true;
  spin.add(base);

  const rimGeometry = new THREE.TorusGeometry(RIM_RADIUS, RIM_TUBE, 28, 180);
  rimGeometry.rotateX(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeometry, rimMaterial);
  rimMesh.position.y = -0.06;
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  spin.add(rimMesh);

  // Lattice ridges, merged into a single draw call.
  const ridgeParts: THREE.BufferGeometry[] = [];
  for (let k = -GRID_HALF - 1; k <= GRID_HALF; k++) {
    const offset = k + 0.5;
    if (Math.abs(offset) >= RIM_RADIUS - 0.15) continue;
    const length = 2 * Math.sqrt(RIM_RADIUS * RIM_RADIUS - offset * offset);
    for (const axis of [0, 1]) {
      const height = RIDGE_HEIGHT - axis * 0.01; // avoid coplanar tops where ridges cross
      const part = new RoundedBoxGeometry(length, height, RIDGE_WIDTH, 2, 0.08);
      if (axis === 1) part.rotateY(Math.PI / 2);
      part.translate(axis === 0 ? 0 : offset, RIDGE_TOP - height / 2 - axis * 0.004, axis === 0 ? offset : 0);
      ridgeParts.push(part);
    }
  }
  const ridgeGeometry = mergeGeometries(ridgeParts);
  ridgeParts.forEach((part) => part.dispose());
  const ridges = new THREE.Mesh(ridgeGeometry, ridgeMaterial);
  ridges.castShadow = true;
  ridges.receiveShadow = true;
  spin.add(ridges);

  /* Cells (one per pocket) ------------------------------------------------ */

  const cellPositions: Array<[number, number]> = [];
  for (let i = -GRID_HALF; i <= GRID_HALF; i++) {
    for (let j = -GRID_HALF; j <= GRID_HALF; j++) {
      const corner = Math.hypot(Math.abs(i) + CELL_SIZE / 2, Math.abs(j) + CELL_SIZE / 2);
      if (corner <= CELL_LIMIT) cellPositions.push([i, j]);
    }
  }
  const cellCount = cellPositions.length;
  const cellX = new Float32Array(cellCount);
  const cellZ = new Float32Array(cellCount);
  const cellDist = new Float32Array(cellCount);
  const cellY = new Float32Array(cellCount);
  const mouseLift = new Float32Array(cellCount);
  const pulseAge = new Float32Array(cellCount).fill(-1);
  const pulseEmitted = new Uint8Array(cellCount);
  const pulseColor: THREE.Color[] = new Array(cellCount).fill(ACCENTS.coral);
  const baseColors: THREE.Color[] = [];

  const pocketLight = new THREE.Color("#c97b2c");
  const pocketToasted = new THREE.Color("#8c4517");
  cellPositions.forEach(([x, z], i) => {
    cellX[i] = x;
    cellZ[i] = z;
    cellDist[i] = Math.hypot(x, z);
    const toast = smoothstep(2.5, 6.2, cellDist[i]) * 0.75 + Math.random() * 0.25;
    baseColors.push(pocketLight.clone().lerp(pocketToasted, toast));
  });

  const cellGeometry = new RoundedBoxGeometry(CELL_SIZE, CELL_HEIGHT, CELL_SIZE, 3, 0.11);
  const glowArray = new Float32Array(cellCount * 3);
  const glowAttribute = new THREE.InstancedBufferAttribute(glowArray, 3);
  glowAttribute.setUsage(THREE.DynamicDrawUsage);
  cellGeometry.setAttribute("aGlow", glowAttribute);

  const cells = new THREE.InstancedMesh(cellGeometry, cellMaterial, cellCount);
  cells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cells.castShadow = true;
  cells.receiveShadow = true;
  for (let i = 0; i < cellCount; i++) cells.setColorAt(i, baseColors[i]);
  cells.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  spin.add(cells);

  /* Butter pat ------------------------------------------------------------ */

  const butterMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#ffe7a8"),
    emissive: new THREE.Color("#ffbe55"),
    emissiveIntensity: 0.12,
    roughness: 0.2,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.1
  });
  const butterGeometry = new RoundedBoxGeometry(2.0, 0.62, 2.0, 5, 0.22);
  const butter = new THREE.Mesh(butterGeometry, butterMaterial);
  butter.castShadow = true;
  tilt.add(butter);

  /* Glow sprites, halos and particles ------------------------------------ */

  const glowTexture = makeGlowTexture();

  // Warm aura beneath the waffle so it sits in light rather than void.
  const auraMaterial = new THREE.MeshBasicMaterial({
    map: glowTexture,
    color: new THREE.Color("#f39a3c"),
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), auraMaterial);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -1.7;
  aura.renderOrder = -1;
  tilt.add(aura);

  // One halo per cell, faded in when the cell glows.
  const haloGeometry = new THREE.BufferGeometry();
  const haloPositions = new Float32Array(cellCount * 3);
  const haloColors = new Float32Array(cellCount * 3);
  const haloAlpha = new Float32Array(cellCount);
  const haloSize = new Float32Array(cellCount);
  haloGeometry.setAttribute("position", new THREE.BufferAttribute(haloPositions, 3).setUsage(THREE.DynamicDrawUsage));
  haloGeometry.setAttribute("aColor", new THREE.BufferAttribute(haloColors, 3).setUsage(THREE.DynamicDrawUsage));
  haloGeometry.setAttribute("aAlpha", new THREE.BufferAttribute(haloAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  haloGeometry.setAttribute("aSize", new THREE.BufferAttribute(haloSize, 1).setUsage(THREE.DynamicDrawUsage));
  const haloMaterial = makePointsMaterial();
  const halos = new THREE.Points(haloGeometry, haloMaterial);
  halos.frustumCulled = false;
  spin.add(halos);

  // Pooled data particles.
  const pPos = new Float32Array(PARTICLE_POOL * 3);
  const pVel = new Float32Array(PARTICLE_POOL * 3);
  const pCol = new Float32Array(PARTICLE_POOL * 3);
  const pAlpha = new Float32Array(PARTICLE_POOL);
  const pSize = new Float32Array(PARTICLE_POOL);
  const pLife = new Float32Array(PARTICLE_POOL);
  const pMaxLife = new Float32Array(PARTICLE_POOL);
  const pBaseAlpha = new Float32Array(PARTICLE_POOL);
  let pCursor = 0;
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  particleGeometry.setAttribute("aColor", new THREE.BufferAttribute(pCol, 3).setUsage(THREE.DynamicDrawUsage));
  particleGeometry.setAttribute("aAlpha", new THREE.BufferAttribute(pAlpha, 1).setUsage(THREE.DynamicDrawUsage));
  particleGeometry.setAttribute("aSize", new THREE.BufferAttribute(pSize, 1).setUsage(THREE.DynamicDrawUsage));
  const particleMaterial = makePointsMaterial();
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  particles.frustumCulled = false;
  spin.add(particles);

  const white = new THREE.Color(1, 1, 1);
  const tmpColor = new THREE.Color();
  function emitParticle(x: number, y: number, z: number, color: THREE.Color, opts: { speed: number; size: number; life: number; alpha: number; spread: number }) {
    const i = pCursor;
    pCursor = (pCursor + 1) % PARTICLE_POOL;
    pPos[i * 3] = x + rand(-0.25, 0.25);
    pPos[i * 3 + 1] = y;
    pPos[i * 3 + 2] = z + rand(-0.25, 0.25);
    pVel[i * 3] = rand(-opts.spread, opts.spread);
    pVel[i * 3 + 1] = opts.speed * rand(0.6, 1.25);
    pVel[i * 3 + 2] = rand(-opts.spread, opts.spread);
    tmpColor.copy(color).lerp(white, rand(0.1, 0.45));
    pCol[i * 3] = tmpColor.r;
    pCol[i * 3 + 1] = tmpColor.g;
    pCol[i * 3 + 2] = tmpColor.b;
    pSize[i] = opts.size * rand(0.6, 1.3);
    pLife[i] = 0;
    pMaxLife[i] = opts.life * rand(0.75, 1.25);
    pBaseAlpha[i] = opts.alpha;
  }

  // Ambient dust (world space, outside the tilt so it doesn't wobble).
  const dustGeometry = new THREE.BufferGeometry();
  const dPos = new Float32Array(DUST_COUNT * 3);
  const dCol = new Float32Array(DUST_COUNT * 3);
  const dSize = new Float32Array(DUST_COUNT);
  const dAlpha = new Float32Array(DUST_COUNT);
  const dPhase = new Float32Array(DUST_COUNT);
  const dSpeed = new Float32Array(DUST_COUNT);
  const dustPalette = [new THREE.Color("#fff4e0"), ACCENTS.amber, ACCENTS.coral, ACCENTS.sky, new THREE.Color("#fff4e0")];
  for (let i = 0; i < DUST_COUNT; i++) {
    dPos[i * 3] = rand(-30, 30);
    dPos[i * 3 + 1] = rand(-9, 17);
    dPos[i * 3 + 2] = rand(-26, 10);
    const c = dustPalette[Math.floor(Math.random() * dustPalette.length)];
    dCol[i * 3] = c.r;
    dCol[i * 3 + 1] = c.g;
    dCol[i * 3 + 2] = c.b;
    dSize[i] = rand(0.05, 0.17);
    dAlpha[i] = rand(0.25, 0.85);
    dPhase[i] = rand(0, Math.PI * 2);
    dSpeed[i] = rand(0.05, 0.3);
  }
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  dustGeometry.setAttribute("aColor", new THREE.BufferAttribute(dCol, 3));
  dustGeometry.setAttribute("aSize", new THREE.BufferAttribute(dSize, 1));
  dustGeometry.setAttribute("aAlpha", new THREE.BufferAttribute(dAlpha, 1));
  dustGeometry.setAttribute("aPhase", new THREE.BufferAttribute(dPhase, 1));
  dustGeometry.setAttribute("aSpeed", new THREE.BufferAttribute(dSpeed, 1));
  const dustMaterial = makeDustMaterial();
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  scene.add(dust);

  /* Orbit rings with travelling "requests" ------------------------------- */

  type Orbit = { group: THREE.Group; travellers: THREE.Object3D[]; radius: number; speed: number };
  const orbits: Orbit[] = [];
  function addOrbit(radius: number, color: THREE.Color, opacity: number, rotX: number, rotZ: number, speed: number, travellerColors: THREE.Color[]) {
    const group = new THREE.Group();
    group.rotation.set(rotX, 0, rotZ);
    group.position.y = 0.3;
    const points: THREE.Vector3[] = [];
    const segments = 240;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    const line = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
    );
    group.add(line);
    const travellers = travellerColors.map((c) => {
      const holder = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshBasicMaterial({ color: c.clone().lerp(white, 0.5) })
      );
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: c,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          blending: THREE.NormalBlending
        })
      );
      glow.scale.setScalar(1.5);
      holder.add(core, glow);
      group.add(holder);
      return holder;
    });
    tilt.add(group);
    orbits.push({ group, travellers, radius, speed });
  }
  addOrbit(8.7, ACCENTS.amber, 0.24, 0.0, 0.0, 0.32, [ACCENTS.coral, ACCENTS.amber]);
  addOrbit(9.9, ACCENTS.sky, 0.2, 0.16, 0.3, -0.2, [ACCENTS.teal]);

  /* State ----------------------------------------------------------------- */

  type Ripple = { x: number; z: number; t0: number; amp: number; color: THREE.Color };
  const ripples: Ripple[] = [];
  let rippleColorIndex = 0;

  let elapsed = 0;
  let lastFrame = 0;
  let active = false;
  let readyFired = false;
  let nextPulseAt = 0.9;
  let nextSparkleAt = 0;
  let nextAutoRippleAt = 9;
  let lastInteractionAt = -100;

  let pointerClient: { x: number; y: number } | null = null;
  let pointerStrength = 0;
  const pointerNdc = new THREE.Vector2();
  const smoothedNdc = new THREE.Vector2();
  const pointerLocal = new THREE.Vector3();
  const smoothedLocal = new THREE.Vector3();
  let hasSmoothedLocal = false;

  const raycaster = new THREE.Raycaster();
  const hitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -RIDGE_TOP);
  const inverse = new THREE.Matrix4();
  const localRay = new THREE.Ray();
  const ndc = new THREE.Vector2();

  function clientToNdc(clientX: number, clientY: number, out: THREE.Vector2) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    out.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    return true;
  }

  function clientToLocal(clientX: number, clientY: number, out: THREE.Vector3) {
    if (!clientToNdc(clientX, clientY, ndc)) return false;
    raycaster.setFromCamera(ndc, camera);
    spin.updateWorldMatrix(true, false);
    inverse.copy(spin.matrixWorld).invert();
    localRay.copy(raycaster.ray).applyMatrix4(inverse);
    return localRay.intersectPlane(hitPlane, out) !== null;
  }

  function addRipple(x: number, z: number, amp: number) {
    const palette = [ACCENTS.coral, ACCENTS.teal, ACCENTS.sky, ACCENTS.amber];
    ripples.push({ x, z, t0: elapsed, amp, color: palette[rippleColorIndex++ % palette.length] });
    if (ripples.length > 6) ripples.shift();
  }

  function triggerPulse() {
    for (let attempt = 0; attempt < 10; attempt++) {
      const i = Math.floor(Math.random() * cellCount);
      if (pulseAge[i] >= 0) continue;
      pulseAge[i] = 0;
      pulseEmitted[i] = 0;
      pulseColor[i] = PULSE_COLORS[Math.floor(Math.random() * PULSE_COLORS.length)];
      return;
    }
  }

  /* Layout ---------------------------------------------------------------- */

  function layout() {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    // Where should the waffle sit, and how big? Read it from the anchor's box.
    let fx = 0.5;
    let fy = 0.5;
    let widthFrac = 0.6;
    let heightFrac = 0.7;
    const canvasRect = container.getBoundingClientRect();
    if (anchor && canvasRect.width > 0) {
      const a = anchor.getBoundingClientRect();
      if (a.width > 0 && a.height > 0) {
        fx = (a.left + a.width / 2 - canvasRect.left) / canvasRect.width;
        fy = (a.top + a.height / 2 - canvasRect.top) / canvasRect.height;
        widthFrac = a.width / canvasRect.width;
        heightFrac = a.height / canvasRect.height;
      }
    }

    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanH = tanV * camera.aspect;
    const byWidth = OUTER_RADIUS / (widthFrac * tanH);
    const projectedHeight = 2 * OUTER_RADIUS * Math.sin(ELEVATION) + 3.2;
    const byHeight = projectedHeight / (2 * tanV * heightFrac);
    const distance = Math.max(byWidth, byHeight);

    camera.position
      .set(0, Math.sin(ELEVATION) * distance, Math.cos(ELEVATION) * distance)
      .add(CAMERA_TARGET);
    camera.lookAt(CAMERA_TARGET);
    camera.setViewOffset(width, height, (0.5 - fx) * width, (0.5 - fy) * height, width, height);
    camera.updateProjectionMatrix();

    const scale = (height * pixelRatio) / (2 * tanV);
    haloMaterial.uniforms.uScale.value = scale;
    particleMaterial.uniforms.uScale.value = scale;
    dustMaterial.uniforms.uScale.value = scale;
  }

  /* Update ---------------------------------------------------------------- */

  const dummy = new THREE.Object3D();
  const glow = new THREE.Color();
  const glowNormalized = new THREE.Color();

  function update(dt: number) {
    const t = elapsed;

    // Intro: the waffle rises, settles and spins into place.
    const intro = reducedMotion ? 1 : easeOutCubic(clamp01(t / INTRO_DURATION));
    tilt.position.y = (1 - intro) * -2.2;
    tilt.scale.setScalar(0.86 + 0.14 * intro);

    // Pointer parallax.
    if (pointerClient) clientToNdc(pointerClient.x, pointerClient.y, pointerNdc);
    else pointerNdc.multiplyScalar(1 - damp(2, dt));
    smoothedNdc.lerp(pointerNdc, damp(3, dt));
    tilt.rotation.x = -smoothedNdc.y * 0.06;
    tilt.rotation.z = -smoothedNdc.x * 0.05;
    spin.rotation.y = (reducedMotion ? 0.35 : t * SPIN_SPEED + 0.35) - (1 - intro) * 0.9;

    // Pointer → waffle-local hover point.
    let pointerHit = false;
    if (pointerClient && !reducedMotion) {
      pointerHit = clientToLocal(pointerClient.x, pointerClient.y, pointerLocal);
      if (pointerHit && Math.hypot(pointerLocal.x, pointerLocal.z) > OUTER_RADIUS + 1.5) pointerHit = false;
    }
    if (pointerHit) {
      if (!hasSmoothedLocal) smoothedLocal.copy(pointerLocal);
      smoothedLocal.lerp(pointerLocal, damp(14, dt));
      hasSmoothedLocal = true;
      lastInteractionAt = t;
    }
    pointerStrength += ((pointerHit ? 1 : 0) - pointerStrength) * damp(pointerHit ? 6 : 3, dt);

    // Schedulers.
    if (!reducedMotion) {
      if (t >= nextPulseAt) {
        triggerPulse();
        nextPulseAt = t + rand(0.28, 0.7);
      }
      if (t >= nextSparkleAt) {
        const i = Math.floor(Math.random() * cellCount);
        emitParticle(cellX[i], cellY[i] + CELL_HEIGHT / 2, cellZ[i], ACCENTS.butter, {
          speed: 0.9,
          size: 0.16,
          life: 3.4,
          alpha: 0.55,
          spread: 0.08
        });
        nextSparkleAt = t + 0.08;
      }
      if (t >= nextAutoRippleAt) {
        if (t - lastInteractionAt > 6) {
          const i = Math.floor(Math.random() * cellCount);
          addRipple(cellX[i] * 0.5, cellZ[i] * 0.5, 0.55);
        }
        nextAutoRippleAt = t + rand(7, 11);
      }
      for (let r = ripples.length - 1; r >= 0; r--) {
        if (t - ripples[r].t0 > 3.2) ripples.splice(r, 1);
      }
    }

    // Cells.
    const px = smoothedLocal.x;
    const pz = smoothedLocal.z;
    const mouseRadiusSq = MOUSE_RADIUS * MOUSE_RADIUS;
    const colorAttr = cells.instanceColor!;
    for (let i = 0; i < cellCount; i++) {
      const x = cellX[i];
      const z = cellZ[i];
      let y = CELL_REST_Y;
      let gr = 0;
      let gg = 0;
      let gb = 0;

      if (!reducedMotion) {
        y += Math.sin(cellDist[i] * 1.05 - t * 1.4) * 0.06 + Math.sin(x * 0.6 + t * 0.8) * Math.cos(z * 0.55 - t * 0.6) * 0.045;
      }

      // Hover lift.
      let target = 0;
      if (pointerStrength > 0.001) {
        const dx = x - px;
        const dz = z - pz;
        const s = (dx * dx + dz * dz) / mouseRadiusSq;
        if (s < 1) {
          const k = 1 - s;
          target = k * k * MOUSE_LIFT * pointerStrength;
        }
      }
      mouseLift[i] += (target - mouseLift[i]) * damp(10, dt);
      y += mouseLift[i];
      const hover = mouseLift[i] / MOUSE_LIFT;
      gr += ACCENTS.amber.r * hover * 0.7;
      gg += ACCENTS.amber.g * hover * 0.7;
      gb += ACCENTS.amber.b * hover * 0.7;

      // Publish pulse.
      if (pulseAge[i] >= 0) {
        pulseAge[i] += dt;
        const e = pulseEnvelope(pulseAge[i]);
        if (e <= 0 && pulseAge[i] > 0.5) {
          pulseAge[i] = -1;
        } else {
          y += e * PULSE_LIFT;
          const c = pulseColor[i];
          gr += c.r * e * 2.2;
          gg += c.g * e * 2.2;
          gb += c.b * e * 2.2;
          if (!pulseEmitted[i] && pulseAge[i] > 0.32 && !reducedMotion) {
            pulseEmitted[i] = 1;
            const top = y + CELL_HEIGHT / 2 + 0.05;
            for (let p = 0; p < 16; p++) {
              emitParticle(x, top, z, c, { speed: 2.4, size: 0.42, life: 2.8, alpha: 1, spread: 0.38 });
            }
          }
        }
      }

      // Ripples.
      for (let r = 0; r < ripples.length; r++) {
        const ripple = ripples[r];
        const age = t - ripple.t0;
        if (age < 0) continue;
        const dist = Math.hypot(x - ripple.x, z - ripple.z);
        const off = dist - age * RIPPLE_SPEED;
        const w = Math.exp(-off * off * 1.25) * ripple.amp * Math.exp(-age * 0.7);
        if (w < 0.002) continue;
        y += w * RIPPLE_LIFT;
        gr += ripple.color.r * w * 1.3;
        gg += ripple.color.g * w * 1.3;
        gb += ripple.color.b * w * 1.3;
      }

      cellY[i] = y;
      dummy.position.set(x, y, z);
      dummy.updateMatrix();
      cells.setMatrixAt(i, dummy.matrix);

      const intensity = Math.max(gr, gg, gb);
      glowArray[i * 3] = gr * 1.25;
      glowArray[i * 3 + 1] = gg * 1.25;
      glowArray[i * 3 + 2] = gb * 1.25;

      if (intensity > 0.001) glowNormalized.setRGB(gr / intensity, gg / intensity, gb / intensity);
      else glowNormalized.setRGB(1, 1, 1);
      glow.copy(baseColors[i]).lerp(glowNormalized, Math.min(1, intensity) * 0.85);
      colorAttr.setXYZ(i, glow.r, glow.g, glow.b);

      haloPositions[i * 3] = x;
      haloPositions[i * 3 + 1] = y + CELL_HEIGHT / 2 + 0.25;
      haloPositions[i * 3 + 2] = z;
      haloColors[i * 3] = glowNormalized.r;
      haloColors[i * 3 + 1] = glowNormalized.g;
      haloColors[i * 3 + 2] = glowNormalized.b;
      haloAlpha[i] = Math.min(1, intensity) * 0.9;
      haloSize[i] = 2.6 + Math.min(intensity, 1.5) * 1.6;
    }
    cells.instanceMatrix.needsUpdate = true;
    colorAttr.needsUpdate = true;
    glowAttribute.needsUpdate = true;
    haloGeometry.attributes.position.needsUpdate = true;
    haloGeometry.attributes.aColor.needsUpdate = true;
    haloGeometry.attributes.aAlpha.needsUpdate = true;
    haloGeometry.attributes.aSize.needsUpdate = true;

    // Particles.
    if (!reducedMotion) {
      const drag = 1 - 0.32 * dt;
      for (let i = 0; i < PARTICLE_POOL; i++) {
        if (pMaxLife[i] <= 0) continue;
        pLife[i] += dt;
        const life = pLife[i] / pMaxLife[i];
        if (life >= 1) {
          pMaxLife[i] = 0;
          pAlpha[i] = 0;
          continue;
        }
        const ix = i * 3;
        // Gentle swirl around the waffle's axis.
        const swirl = 0.18 * dt;
        const vx = pVel[ix] - pPos[ix + 2] * swirl;
        const vz = pVel[ix + 2] + pPos[ix] * swirl;
        pVel[ix] = vx * drag;
        pVel[ix + 1] *= drag;
        pVel[ix + 2] = vz * drag;
        pPos[ix] += pVel[ix] * dt;
        pPos[ix + 1] += pVel[ix + 1] * dt;
        pPos[ix + 2] += pVel[ix + 2] * dt;
        pAlpha[i] = pBaseAlpha[i] * smoothstep(0, 0.08, life) * (1 - smoothstep(0.4, 1, life));
      }
      particleGeometry.attributes.position.needsUpdate = true;
      particleGeometry.attributes.aAlpha.needsUpdate = true;
      particleGeometry.attributes.aColor.needsUpdate = true;
      particleGeometry.attributes.aSize.needsUpdate = true;
    }

    // Butter floats above the centre.
    butter.position.y = 2.15 + (reducedMotion ? 0 : Math.sin(t * 1.1) * 0.14);
    butter.rotation.y = reducedMotion ? 0.6 : t * 0.3 + 0.6;
    butter.rotation.x = reducedMotion ? 0 : Math.sin(t * 0.7) * 0.06;
    butter.rotation.z = reducedMotion ? 0 : Math.cos(t * 0.6) * 0.05;

    // Orbits.
    for (const orbit of orbits) {
      orbit.travellers.forEach((holder, index) => {
        const angle = t * orbit.speed + (index / orbit.travellers.length) * Math.PI * 2 + 0.6;
        holder.position.set(Math.cos(angle) * orbit.radius, 0, Math.sin(angle) * orbit.radius);
      });
    }

    dustMaterial.uniforms.uTime.value = reducedMotion ? 4 : t;
  }

  /* Loop ------------------------------------------------------------------ */

  function render() {
    renderer.render(scene, camera);
    if (!readyFired) {
      readyFired = true;
      options.onReady?.();
    }
  }

  // Adaptive resolution: trade sharpness for smoothness on weaker GPUs.
  let sampleFrames = 0;
  let sampleTime = 0;
  function adaptResolution(rawDt: number) {
    sampleFrames++;
    sampleTime += rawDt;
    if (sampleTime < 1.2) return;
    const fps = sampleFrames / sampleTime;
    sampleFrames = 0;
    sampleTime = 0;
    let next = pixelRatio;
    if (fps < 48 && pixelRatio > 0.6) next = Math.max(0.6, pixelRatio - 0.2);
    else if (fps > 58 && pixelRatio < maxPixelRatio) next = Math.min(maxPixelRatio, pixelRatio + 0.1);
    if (Math.abs(next - pixelRatio) > 0.01) {
      pixelRatio = next;
      renderer.setPixelRatio(pixelRatio);
      layout();
    }
  }

  function frame(now: number) {
    const rawDt = lastFrame ? (now - lastFrame) / 1000 : 1 / 60;
    const dt = Math.min(rawDt, 1 / 20);
    lastFrame = now;
    elapsed += dt;
    if (elapsed > 1.5) adaptResolution(rawDt);
    update(dt);
    render();
  }

  function renderStill() {
    update(0);
    render();
  }

  if (reducedMotion) {
    // A composed still: a handful of cells mid-pulse.
    for (let n = 0; n < 6; n++) {
      triggerPulse();
    }
    for (let i = 0; i < cellCount; i++) if (pulseAge[i] >= 0) pulseAge[i] = 0.42;
  } else {
    // Welcome ripple from the centre once the waffle has risen.
    ripples.push({ x: 0, z: 0, t0: 0.55, amp: 1.05, color: ACCENTS.amber });
  }

  layout();

  const resizeObserver = new ResizeObserver(() => {
    layout();
    if (!active) renderStill();
  });
  resizeObserver.observe(container);
  if (anchor) resizeObserver.observe(anchor);

  return {
    setPointer(clientX, clientY) {
      pointerClient = { x: clientX, y: clientY };
    },
    clearPointer() {
      pointerClient = null;
    },
    ripple(clientX, clientY) {
      if (reducedMotion) return false;
      const local = new THREE.Vector3();
      if (!clientToLocal(clientX, clientY, local)) return false;
      if (Math.hypot(local.x, local.z) > OUTER_RADIUS + 2) return false;
      addRipple(local.x, local.z, 1.1);
      lastInteractionAt = elapsed;
      return true;
    },
    setActive(next) {
      if (reducedMotion) {
        if (next) renderStill();
        return;
      }
      if (next === active) return;
      active = next;
      lastFrame = 0;
      sampleFrames = 0;
      sampleTime = 0;
      renderer.setAnimationLoop(active ? frame : null);
    },
    relayout() {
      layout();
      if (!active) renderStill();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      scene.traverse((object) => {
        const disposable = object as THREE.Object3D & {
          geometry?: THREE.BufferGeometry;
          material?: THREE.Material | THREE.Material[];
        };
        disposable.geometry?.dispose();
        const material = disposable.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
      glowTexture.dispose();
      envTexture.dispose();
      roomEnvironment.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    }
  };
}
