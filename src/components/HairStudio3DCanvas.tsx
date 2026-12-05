import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Camera, ChevronDown, ChevronUp, RotateCcw, Wind } from 'lucide-react';
import {
  SILHOUETTE_OPTIONS,
  type HairShadePreset,
  type HairSilhouetteId,
} from '../data/salonData';

export interface Active3DLook {
  name: string;
  silhouette: HairSilhouetteId;
  baseHex: string;
  highlightHex: string;
  sheenLevel: number;
  waveFrequency: number;
  waveAmplitude: number;
  finishLabel: string;
}

interface HairStudio3DCanvasProps {
  activeLook: Active3DLook;
  presets: HairShadePreset[];
  onSelectPreset: (preset: HairShadePreset) => void;
  onChangeSilhouette: (silhouette: HairSilhouetteId) => void;
}

type CameraViewId = 'front' | 'profile' | 'crown' | 'macro';
type LightingMoodId = 'daylight' | 'golden' | 'evening';

interface CameraPreset {
  id: CameraViewId;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}

interface PartSpec {
  title: string;
  detail: string;
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'front', label: 'Front', pos: [0, 1.85, 4.4], target: [0, 1.35, 0] },
  { id: 'profile', label: 'Profile', pos: [3.9, 1.9, 1.5], target: [0, 1.35, 0] },
  { id: 'crown', label: 'Crown', pos: [0.3, 4.2, 2.1], target: [0, 1.5, 0] },
  { id: 'macro', label: 'Macro Sheen', pos: [1.3, 2.0, 2.25], target: [0, 1.55, 0] },
];

const LIGHTING_MOODS: Array<{
  id: LightingMoodId;
  label: string;
  bgHex: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  hemiSky: number;
  hemiGround: number;
}> = [
  {
    id: 'daylight',
    label: 'Daylight',
    bgHex: 0xefe7dd,
    keyColor: 0xfff5ea,
    keyIntensity: 2.3,
    rimColor: 0xe6c8a8,
    rimIntensity: 1.5,
    hemiSky: 0xf4f7fb,
    hemiGround: 0x8f7d6b,
  },
  {
    id: 'golden',
    label: 'Golden',
    bgHex: 0xe9dcd0,
    keyColor: 0xffd7a8,
    keyIntensity: 2.6,
    rimColor: 0xf4b572,
    rimIntensity: 2.0,
    hemiSky: 0xf9e8d6,
    hemiGround: 0x765c45,
  },
  {
    id: 'evening',
    label: 'Evening',
    bgHex: 0x26201d,
    keyColor: 0xffdfc0,
    keyIntensity: 2.4,
    rimColor: 0xc99c6d,
    rimIntensity: 2.3,
    hemiSky: 0x5c5350,
    hemiGround: 0x221b17,
  },
];

// Pre-allocated math helpers outside animation loop (zero per-frame GC)
const _tmpVec = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _dummyObj = new THREE.Object3D();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createTravertineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ddd2c4';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 3) {
      const shade = 205 + Math.sin(y * 0.08) * 10 + (Math.random() - 0.5) * 14;
      ctx.fillStyle = `rgba(${Math.round(shade)}, ${Math.round(shade - 9)}, ${Math.round(shade - 20)}, 0.35)`;
      ctx.fillRect(0, y, 512, 2);
    }
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const w = 6 + Math.random() * 34;
      ctx.fillStyle = 'rgba(130, 114, 96, 0.11)';
      ctx.fillRect(x, y, w, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createHairSilkNormalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, 256, 512);
    for (let x = 0; x < 256; x += 2) {
      const nx = Math.round(128 + Math.sin(x * 0.9) * 28);
      ctx.fillStyle = `rgb(${nx}, 128, 250)`;
      ctx.fillRect(x, 0, 1, 512);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(30, 22, 17, 0.55)');
    grad.addColorStop(0.55, 'rgba(30, 22, 17, 0.18)');
    grad.addColorStop(1, 'rgba(30, 22, 17, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface StrandSpec {
  radialAngle: number;
  radiusOffset: number;
  thickness: number;
  heightSpan: number;
  phase: number;
  isHighlight: boolean;
  layerIndex: number;
}

const STRAND_SPECS: StrandSpec[] = [
  { radialAngle: 0, radiusOffset: 0.34, thickness: 0.135, heightSpan: 1.85, phase: 0.0, isHighlight: false, layerIndex: 0 },
  { radialAngle: 0.58, radiusOffset: 0.38, thickness: 0.115, heightSpan: 1.78, phase: 0.7, isHighlight: true, layerIndex: 1 },
  { radialAngle: 1.18, radiusOffset: 0.35, thickness: 0.13, heightSpan: 1.9, phase: 1.4, isHighlight: false, layerIndex: 0 },
  { radialAngle: 1.82, radiusOffset: 0.4, thickness: 0.11, heightSpan: 1.74, phase: 2.1, isHighlight: true, layerIndex: 2 },
  { radialAngle: 2.45, radiusOffset: 0.33, thickness: 0.14, heightSpan: 1.88, phase: 2.9, isHighlight: false, layerIndex: 0 },
  { radialAngle: 3.1, radiusOffset: 0.39, thickness: 0.105, heightSpan: 1.72, phase: 3.5, isHighlight: true, layerIndex: 1 },
  { radialAngle: 3.75, radiusOffset: 0.35, thickness: 0.135, heightSpan: 1.84, phase: 4.1, isHighlight: false, layerIndex: 0 },
  { radialAngle: 4.38, radiusOffset: 0.41, thickness: 0.11, heightSpan: 1.79, phase: 4.8, isHighlight: true, layerIndex: 2 },
  { radialAngle: 5.05, radiusOffset: 0.34, thickness: 0.13, heightSpan: 1.86, phase: 5.4, isHighlight: false, layerIndex: 0 },
  { radialAngle: 5.68, radiusOffset: 0.37, thickness: 0.105, heightSpan: 1.7, phase: 6.0, isHighlight: true, layerIndex: 1 },
];

function buildStrandGeometry(
  spec: StrandSpec,
  silhouette: HairSilhouetteId,
  waveFrequency: number,
  waveAmplitude: number
): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  const steps = 16;

  if (silhouette === 'updo') {
    // Sculpted chignon coil wrapping upward into a couture knot at the back crown
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const startAngle = spec.radialAngle;
      const coilAngle = startAngle + t * Math.PI * 1.45;
      const r = THREE.MathUtils.lerp(0.36, 0.22, t) + Math.sin(t * Math.PI) * 0.12;
      const y =
        2.44 -
        Math.sin(t * Math.PI * 0.65) * 0.55 +
        Math.sin(t * Math.PI * 2 + spec.phase) * 0.08;
      const zOffset = -0.18 * t;
      points.push(new THREE.Vector3(Math.cos(coilAngle) * r, y, Math.sin(coilAngle) * r + zOffset));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const geom = new THREE.TubeGeometry(curve, 44, spec.thickness * 0.96, 14, false);
    geom.computeVertexNormals();
    return geom;
  }

  const lengthScale = silhouette === 'bob' ? 0.56 : silhouette === 'lob' ? 0.78 : 1.0;
  const ampScale = silhouette === 'bob' ? 0.38 : silhouette === 'lob' ? 0.62 : 1.0;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 2.48 - t * spec.heightSpan * lengthScale;
    const taper = Math.sin(t * Math.PI * 0.85 + 0.15);
    const inwardCurl = silhouette === 'bob' && t > 0.65 ? -(t - 0.65) * 0.36 : 0;
    const wave =
      Math.sin(t * Math.PI * waveFrequency + spec.phase) * waveAmplitude * ampScale * taper;
    const twist = spec.radialAngle + t * (silhouette === 'bob' ? 0.22 : 0.55);
    const r = 0.14 + t * spec.radiusOffset * lengthScale + wave + inwardCurl;
    points.push(new THREE.Vector3(Math.cos(twist) * r, y, Math.sin(twist) * r));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const geom = new THREE.TubeGeometry(curve, 44, spec.thickness, 14, false);
  geom.computeVertexNormals();
  return geom;
}

export default function HairStudio3DCanvas({
  activeLook,
  presets,
  onSelectPreset,
  onChangeSilhouette,
}: HairStudio3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraView, setCameraView] = useState<CameraViewId>('front');
  const [lightingMood, setLightingMood] = useState<LightingMoodId>('daylight');
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [breezeActive, setBreezeActive] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [inspectedPart, setInspectedPart] = useState<PartSpec | null>(null);

  const lookRef = useRef<Active3DLook>(activeLook);
  const explodeTargetRef = useRef<number>(0);
  const breezeRef = useRef<boolean>(true);
  const lightingMoodRef = useRef<LightingMoodId>('daylight');
  const snapshotFnRef = useRef<(() => void) | null>(null);
  const cameraTargetPresetRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(0, 1.85, 4.4),
    target: new THREE.Vector3(0, 1.35, 0),
  });
  const rebuildStrandsFnRef = useRef<
    ((sil: HairSilhouetteId, freq: number, amp: number) => void) | null
  >(null);

  useEffect(() => {
    const prev = lookRef.current;
    lookRef.current = activeLook;
    if (
      rebuildStrandsFnRef.current &&
      (prev.silhouette !== activeLook.silhouette ||
        Math.abs(prev.waveFrequency - activeLook.waveFrequency) > 0.01 ||
        Math.abs(prev.waveAmplitude - activeLook.waveAmplitude) > 0.01)
    ) {
      rebuildStrandsFnRef.current(
        activeLook.silhouette,
        activeLook.waveFrequency,
        activeLook.waveAmplitude
      );
    }
  }, [activeLook]);

  useEffect(() => {
    explodeTargetRef.current = explodeAmount;
  }, [explodeAmount]);

  useEffect(() => {
    breezeRef.current = breezeActive;
  }, [breezeActive]);

  useEffect(() => {
    lightingMoodRef.current = lightingMood;
  }, [lightingMood]);

  const handleSelectCamera = (preset: CameraPreset) => {
    setCameraView(preset.id);
    cameraTargetPresetRef.current.pos.set(...preset.pos);
    cameraTargetPresetRef.current.target.set(...preset.target);
    cameraTargetPresetRef.current.active = true;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const initialMood = LIGHTING_MOODS[0];
    scene.background = new THREE.Color(initialMood.bgHex);
    scene.fog = new THREE.FogExp2(initialMood.bgHex, 0.048);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 1.85, 4.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.35, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 7.5;
    controls.minPolarAngle = 0.32;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.55;

    controls.addEventListener('start', () => {
      cameraTargetPresetRef.current.active = false;
    });

    // 3-Point Studio Lighting + RectAreaLight softbox on GPU
    const hemiLight = new THREE.HemisphereLight(initialMood.hemiSky, initialMood.hemiGround, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialMood.keyColor, initialMood.keyIntensity);
    keyLight.position.set(3.5, 5.2, 4.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialMood.rimColor, initialMood.rimIntensity);
    rimLight.position.set(-3.8, 3.2, -3.5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xfff1e0, 2.2, 3.2, 2.0);
      softbox.position.set(-2.8, 2.8, 2.4);
      softbox.lookAt(0, 1.4, 0);
      scene.add(softbox);
    }

    // Textures
    const travertineTex = createTravertineTexture();
    travertineTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const hairNormalTex = createHairSilkNormalTexture();
    const shadowTex = createContactShadowTexture();

    // Ground Contact Shadow Plane
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.004;
    scene.add(contactPlane);

    // Subtle Atelier Floor Disc
    const floorDisc = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 64),
      new THREE.MeshStandardMaterial({
        color: 0xe6ddd3,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.receiveShadow = !isSoftwareGl;
    scene.add(floorDisc);

    // Composite 10+ Part Sculpture Group (pivoted at y=0 bottom-center)
    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    const inspectableMeshes: THREE.Object3D[] = [];

    // Part 1: Stepped Travertine Stone Pedestal (LatheGeometry)
    const plinthPoints = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.08, 0),
      new THREE.Vector2(1.08, 0.11),
      new THREE.Vector2(0.96, 0.14),
      new THREE.Vector2(0.96, 0.22),
      new THREE.Vector2(0.76, 0.25),
      new THREE.Vector2(0.76, 0.31),
      new THREE.Vector2(0, 0.31),
    ];
    const plinthGeo = new THREE.LatheGeometry(plinthPoints, 56);
    const plinthMat = new THREE.MeshStandardMaterial({
      map: travertineTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.castShadow = !isSoftwareGl;
    plinthMesh.receiveShadow = !isSoftwareGl;
    plinthMesh.userData.partSpec = {
      title: 'Travertine Plinth & Brass Collar',
      detail: 'Roman honed travertine pedestal paired with an anisotropic brushed-brass bezel.',
    };
    sculptureGroup.add(plinthMesh);
    inspectableMeshes.push(plinthMesh);

    // Part 2: Brushed Brass Atelier Collar Ring
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8a47c,
      metalness: 0.94,
      roughness: 0.18,
      anisotropy: 0.85,
      clearcoat: 0.4,
    });
    const brassRingGeo = new THREE.TorusGeometry(0.74, 0.032, 20, 64);
    const brassRingMesh = new THREE.Mesh(brassRingGeo, brassMat);
    brassRingMesh.rotation.x = Math.PI / 2;
    brassRingMesh.position.y = 0.32;
    brassRingMesh.castShadow = !isSoftwareGl;
    sculptureGroup.add(brassRingMesh);

    // Part 3: Central Sculptural Column & Ceramic Head Form
    const columnGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.92, 24);
    const columnMesh = new THREE.Mesh(columnGeo, brassMat);
    columnMesh.position.y = 0.77;
    columnMesh.castShadow = !isSoftwareGl;
    sculptureGroup.add(columnMesh);

    const formMat = new THREE.MeshPhysicalMaterial({
      color: 0xeae1d7,
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
    });
    const crownFormGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.2, 0.04),
        new THREE.Vector2(0.28, 0.26),
        new THREE.Vector2(0.35, 0.62),
        new THREE.Vector2(0.32, 0.92),
        new THREE.Vector2(0.18, 1.12),
        new THREE.Vector2(0, 1.18),
      ],
      48
    );
    const crownFormMesh = new THREE.Mesh(crownFormGeo, formMat);
    crownFormMesh.position.y = 1.24;
    crownFormMesh.castShadow = !isSoftwareGl;
    crownFormMesh.receiveShadow = !isSoftwareGl;
    crownFormMesh.userData.partSpec = {
      title: 'Ceramic Proportion Form',
      detail: '3D facial-ratio calibrated bust guiding curtain framing and parietal weight removal.',
    };
    sculptureGroup.add(crownFormMesh);
    inspectableMeshes.push(crownFormMesh);

    // Part 4: Hair Materials (Base & Dimensional Highlight)
    const hairBaseMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(lookRef.current.baseHex),
      roughness: 0.24,
      metalness: 0.05,
      clearcoat: lookRef.current.sheenLevel,
      clearcoatRoughness: 0.16,
      sheen: 1.0,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(lookRef.current.highlightHex),
      anisotropy: 0.72,
      normalMap: hairNormalTex,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });

    const hairHighlightMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(lookRef.current.highlightHex),
      roughness: 0.2,
      metalness: 0.08,
      clearcoat: Math.min(1, lookRef.current.sheenLevel + 0.08),
      clearcoatRoughness: 0.12,
      sheen: 1.0,
      sheenRoughness: 0.25,
      sheenColor: new THREE.Color(0xfff1dc),
      anisotropy: 0.8,
      normalMap: hairNormalTex,
      normalScale: new THREE.Vector2(0.3, 0.3),
    });

    // Part 5: 10 Layered Cascading Hair Strands
    const strandMeshes: Array<{ mesh: THREE.Mesh; spec: StrandSpec }> = [];
    const strandGroup = new THREE.Group();
    sculptureGroup.add(strandGroup);

    for (const spec of STRAND_SPECS) {
      const geo = buildStrandGeometry(
        spec,
        lookRef.current.silhouette,
        lookRef.current.waveFrequency,
        lookRef.current.waveAmplitude
      );
      const mat = spec.isHighlight ? hairHighlightMat : hairBaseMat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      mesh.userData.partSpec = spec.isHighlight
        ? {
            title: 'Dimensional Highlight Ribbon',
            detail: 'Hand-painted micro-ribbon veil adding sunlit contrast and specular depth.',
          }
        : {
            title: 'Cuticle Base Silk Layer',
            detail: 'Primary acidic-gloss cuticle seal calibrated for zero-brass mirror reflection.',
          };
      strandGroup.add(mesh);
      strandMeshes.push({ mesh, spec });
      inspectableMeshes.push(mesh);
    }

    rebuildStrandsFnRef.current = (sil: HairSilhouetteId, freq: number, amp: number) => {
      for (const item of strandMeshes) {
        const nextGeo = buildStrandGeometry(item.spec, sil, freq, amp);
        item.mesh.geometry.dispose();
        item.mesh.geometry = nextGeo;
      }
    };

    // Part 6: Architectural Brass Hairpin Clasp (ExtrudeGeometry with bevels)
    const pinShape = new THREE.Shape();
    pinShape.moveTo(-0.22, -0.05);
    pinShape.quadraticCurveTo(0, 0.22, 0.22, -0.05);
    pinShape.lineTo(0.17, -0.09);
    pinShape.quadraticCurveTo(0, 0.13, -0.17, -0.09);
    pinShape.closePath();

    const pinGeo = new THREE.ExtrudeGeometry(pinShape, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
    pinGeo.center();
    const pinMesh = new THREE.Mesh(pinGeo, brassMat);
    pinMesh.position.set(0.36, 1.98, 0.28);
    pinMesh.rotation.set(0.25, 0.55, -0.4);
    pinMesh.castShadow = !isSoftwareGl;
    pinMesh.userData.partSpec = {
      title: 'Brushed Brass Atelier Clasp',
      detail: 'Signature sculptural hairpin anchoring editorial twists and bridal silhouettes.',
    };
    sculptureGroup.add(pinMesh);
    inspectableMeshes.push(pinMesh);

    // Part 7: Atelier Framing Brass Halo Arch
    const haloGeo = new THREE.TorusGeometry(1.38, 0.014, 14, 96, Math.PI * 1.45);
    const haloMesh = new THREE.Mesh(haloGeo, brassMat);
    haloMesh.position.set(0, 1.62, -0.18);
    haloMesh.rotation.z = -Math.PI * 0.22;
    sculptureGroup.add(haloMesh);

    // Part 8: Instanced Keratin Light-Prism Droplets (42 instances)
    const dropletCount = 42;
    const dropletGeo = new THREE.OctahedronGeometry(0.022, 1);
    const dropletMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6c79c,
      metalness: 0.85,
      roughness: 0.14,
      clearcoat: 1.0,
    });
    const dropletInstanced = new THREE.InstancedMesh(dropletGeo, dropletMat, dropletCount);
    dropletInstanced.frustumCulled = false;
    const dropletSeeds = Array.from({ length: dropletCount }, (_, i) => ({
      angle: (i / dropletCount) * Math.PI * 2,
      radius: 0.82 + (i % 5) * 0.14,
      height: 0.65 + ((i * 0.37) % 1.95),
      speed: 0.25 + (i % 4) * 0.08,
      scale: 0.65 + (i % 4) * 0.25,
    }));
    sculptureGroup.add(dropletInstanced);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Click Raycasting for 3D Part Inspection
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // user was orbiting, not clicking
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(inspectableMeshes, false);
      if (hits.length > 0) {
        const spec = hits[0].object.userData.partSpec as PartSpec | undefined;
        if (spec) setInspectedPart(spec);
      } else {
        setInspectedPart(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Export 3D Snapshot PNG
    snapshotFnRef.current = () => {
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `aurelia-3d-${lookRef.current.silhouette}.png`;
      link.href = dataUrl;
      link.click();
    };

    // ResizeObserver for crisp viewport scaling
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop with Software WebGL pacing
    let frameId = 0;
    let disposed = false;
    let currentExplode = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Smooth color & sheen interpolation
      const targetLook = lookRef.current;
      _tmpColorA.set(targetLook.baseHex);
      _tmpColorB.set(targetLook.highlightHex);
      hairBaseMat.color.lerp(_tmpColorA, 1 - Math.exp(-5 * delta));
      hairBaseMat.sheenColor.lerp(_tmpColorB, 1 - Math.exp(-5 * delta));
      hairHighlightMat.color.lerp(_tmpColorB, 1 - Math.exp(-5 * delta));
      hairBaseMat.clearcoat = THREE.MathUtils.damp(
        hairBaseMat.clearcoat,
        targetLook.sheenLevel,
        5,
        delta
      );

      // Lighting mood interpolation
      const mood = LIGHTING_MOODS.find((m) => m.id === lightingMoodRef.current) ?? LIGHTING_MOODS[0];
      _tmpColorA.setHex(mood.bgHex);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_tmpColorA, 1 - Math.exp(-4 * delta));
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_tmpColorA, 1 - Math.exp(-4 * delta));
      }
      _tmpColorB.setHex(mood.keyColor);
      keyLight.color.lerp(_tmpColorB, 1 - Math.exp(-4 * delta));
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, mood.keyIntensity, 4, delta);
      _tmpColorB.setHex(mood.rimColor);
      rimLight.color.lerp(_tmpColorB, 1 - Math.exp(-4 * delta));
      rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, mood.rimIntensity, 4, delta);
      _tmpColorB.setHex(mood.hemiSky);
      hemiLight.color.lerp(_tmpColorB, 1 - Math.exp(-4 * delta));
      _tmpColorB.setHex(mood.hemiGround);
      hemiLight.groundColor.lerp(_tmpColorB, 1 - Math.exp(-4 * delta));

      // Exploded layer separation + live studio breeze sway
      currentExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 6, delta);
      const breezeScale = breezeRef.current ? 1 : 0;

      for (const { mesh, spec } of strandMeshes) {
        const radialExpand = currentExplode * (0.28 + spec.layerIndex * 0.24);
        const swayX = Math.sin(elapsed * 1.45 + spec.phase) * 0.032 * breezeScale;
        const swayZ = Math.cos(elapsed * 1.15 + spec.phase) * 0.028 * breezeScale;
        mesh.position.set(
          Math.cos(spec.radialAngle) * radialExpand + swayX,
          currentExplode * spec.layerIndex * 0.14,
          Math.sin(spec.radialAngle) * radialExpand + swayZ
        );
        mesh.rotation.y = Math.sin(elapsed * 0.9 + spec.phase) * 0.045 * breezeScale;
      }

      const pinTargetY = targetLook.silhouette === 'updo' ? 2.18 : 1.98;
      pinMesh.position.set(
        0.36 + currentExplode * 0.45,
        pinTargetY + currentExplode * 0.28,
        0.28 + currentExplode * 0.35
      );
      haloMesh.position.z = -0.18 - currentExplode * 0.35;

      // Gentle breathing float on halo & droplets
      haloMesh.rotation.y = Math.sin(elapsed * 0.4) * 0.12;
      for (let i = 0; i < dropletCount; i++) {
        const s = dropletSeeds[i];
        const a = s.angle + elapsed * s.speed * 0.35;
        const r = s.radius + currentExplode * 0.35;
        const y = s.height + Math.sin(elapsed * 1.1 + i) * 0.06;
        _dummyObj.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        _dummyObj.rotation.set(elapsed * 0.6 + i, elapsed * 0.4, 0);
        _dummyObj.scale.setScalar(s.scale);
        _dummyObj.updateMatrix();
        dropletInstanced.setMatrixAt(i, _dummyObj.matrix);
      }
      dropletInstanced.instanceMatrix.needsUpdate = true;

      // Smooth camera preset transition
      if (cameraTargetPresetRef.current.active) {
        _tmpVec.copy(cameraTargetPresetRef.current.pos);
        _tmpTarget.copy(cameraTargetPresetRef.current.target);
        const alpha = 1 - Math.exp(-6 * delta);
        camera.position.lerp(_tmpVec, alpha);
        controls.target.lerp(_tmpTarget, alpha);
        if (camera.position.distanceTo(_tmpVec) < 0.02) {
          cameraTargetPresetRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      travertineTex.dispose();
      hairNormalTex.dispose();
      shadowTex.dispose();
      envTexture.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      brassRingGeo.dispose();
      brassMat.dispose();
      columnGeo.dispose();
      crownFormGeo.dispose();
      formMat.dispose();
      hairBaseMat.dispose();
      hairHighlightMat.dispose();
      pinGeo.dispose();
      haloGeo.dispose();
      dropletGeo.dispose();
      dropletMat.dispose();
      contactPlane.geometry.dispose();
      (contactPlane.material as THREE.Material).dispose();
      floorDisc.geometry.dispose();
      (floorDisc.material as THREE.Material).dispose();
      strandMeshes.forEach(({ mesh }) => mesh.geometry.dispose());
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const isDarkBg = lightingMood === 'evening';
  const activeSilhouetteLabel =
    SILHOUETTE_OPTIONS.find((s) => s.id === activeLook.silhouette)?.label ?? 'Cascading Waves';

  return (
    <div className="relative w-full h-[600px] lg:h-[680px] rounded-[2rem] overflow-hidden border border-[#2A2421]/10 bg-[#EFE7DD]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top HUD Bar (no backdrop-blur over WebGL) */}
      <div
        className={`pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-3 transition-colors duration-300 ${
          isDarkBg ? 'text-[#F5F0EA]' : 'text-[#2A2421]'
        }`}
      >
        <div
          className={`px-4 py-2.5 rounded-2xl border max-w-xs sm:max-w-sm ${
            isDarkBg
              ? 'bg-[#2A2421]/92 border-[#F5F0EA]/15'
              : 'bg-[#FAF6F1]/94 border-[#2A2421]/10'
          }`}
        >
          <p className="text-[11px] text-[#B59272] font-medium">
            {activeSilhouetteLabel} · {activeLook.finishLabel}
          </p>
          <p className="font-serif text-xl lg:text-2xl leading-tight mt-0.5">{activeLook.name}</p>
          <p className="text-[11px] opacity-75 mt-0.5 tabular-nums">
            Sheen {Math.round(activeLook.sheenLevel * 100)}% · Click 3D strands to inspect
          </p>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setBreezeActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              breezeActive
                ? 'bg-[#B59272] text-white border-[#B59272]'
                : isDarkBg
                ? 'bg-[#2A2421]/92 border-[#F5F0EA]/20 text-[#F5F0EA]'
                : 'bg-[#FAF6F1]/94 border-[#2A2421]/15 text-[#2A2421]'
            }`}
            aria-label="Toggle live hair breeze motion"
          >
            <Wind className="w-3.5 h-3.5" />
            {breezeActive ? 'Silk Flow On' : 'Silk Flow Off'}
          </button>

          <button
            type="button"
            onClick={() => snapshotFnRef.current?.()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkBg
                ? 'bg-[#2A2421]/92 border-[#F5F0EA]/20 text-[#F5F0EA] hover:bg-[#3A322E]'
                : 'bg-[#FAF6F1]/94 border-[#2A2421]/15 text-[#2A2421] hover:bg-white'
            }`}
            aria-label="Download 3D snapshot PNG"
          >
            <Camera className="w-3.5 h-3.5" />
            Save Render
          </button>

          <button
            type="button"
            onClick={() => {
              setExplodeAmount(0);
              setInspectedPart(null);
              handleSelectCamera(CAMERA_PRESETS[0]);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkBg
                ? 'bg-[#2A2421]/92 border-[#F5F0EA]/20 text-[#F5F0EA] hover:bg-[#3A322E]'
                : 'bg-[#FAF6F1]/94 border-[#2A2421]/15 text-[#2A2421] hover:bg-white'
            }`}
            aria-label="Reset 3D camera and layers"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Raycast Inspected Part Readout */}
      {inspectedPart && (
        <div className="pointer-events-auto absolute top-28 left-4 max-w-[260px] rounded-2xl bg-[#2A2421]/95 text-[#F5F0EA] border border-[#F5F0EA]/15 px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#E6C79C]">{inspectedPart.title}</p>
            <button
              type="button"
              onClick={() => setInspectedPart(null)}
              className="text-[11px] opacity-70 hover:opacity-100"
              aria-label="Dismiss part note"
            >
              Close
            </button>
          </div>
          <p className="text-xs text-[#E5DDD2] mt-1 leading-relaxed">{inspectedPart.detail}</p>
        </div>
      )}

      {/* WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EFE7DD] text-[#2A2421] p-6 text-center">
          <p className="font-serif text-2xl">3D Viewport Paused</p>
          <p className="text-sm text-[#6F655E] mt-1">
            Restoring graphics context for {activeLook.name}.
          </p>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 w-[min(920px,95%)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-medium bg-[#FAF6F1]/96 text-[#2A2421] border border-[#2A2421]/12 hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Show Studio Controls
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Hide Controls
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full rounded-2xl bg-[#FAF6F1]/96 border border-[#2A2421]/12 px-4 py-3 text-[#2A2421] space-y-2.5">
            {/* Row 1: Haircut Silhouettes + Shade Swatches */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#2A2421]/8">
              <div className="flex items-center gap-1 bg-[#EDE4DA] p-1 rounded-full overflow-x-auto">
                {SILHOUETTE_OPTIONS.map((sil) => (
                  <button
                    key={sil.id}
                    type="button"
                    onClick={() => onChangeSilhouette(sil.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeLook.silhouette === sil.id
                        ? 'bg-[#2A2421] text-[#FAF6F1]'
                        : 'text-[#5C534E] hover:text-[#2A2421]'
                    }`}
                  >
                    {sil.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-[#6F655E] whitespace-nowrap">
                  Shades
                </span>
                <div className="flex items-center gap-1.5">
                  {presets.map((preset) => {
                    const selected =
                      activeLook.baseHex.toLowerCase() === preset.baseHex.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectPreset(preset)}
                        title={preset.name}
                        aria-label={`Select ${preset.name}`}
                        className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                          selected
                            ? 'scale-110 ring-2 ring-[#B59272] ring-offset-2 ring-offset-[#FAF6F1] border-[#2A2421]/40'
                            : 'border-[#2A2421]/20 hover:scale-105'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${preset.baseHex} 35%, ${preset.highlightHex} 100%)`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Row 2: Camera Presets, Lighting Moods, Layer Explode */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 bg-[#EDE4DA] p-1 rounded-full">
                {CAMERA_PRESETS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleSelectCamera(cam)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      cameraView === cam.id
                        ? 'bg-[#2A2421] text-[#FAF6F1]'
                        : 'text-[#5C534E] hover:text-[#2A2421]'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 bg-[#EDE4DA] p-1 rounded-full">
                {LIGHTING_MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setLightingMood(m.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      lightingMood === m.id
                        ? 'bg-[#B59272] text-white'
                        : 'text-[#5C534E] hover:text-[#2A2421]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-[11px] font-medium text-[#5C534E] whitespace-nowrap">
                <span>Layer Split</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={explodeAmount}
                  onChange={(e) => setExplodeAmount(parseFloat(e.target.value))}
                  className="w-24 accent-[#B59272] cursor-pointer"
                  aria-label="Separate hair cuticle and highlight layers"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
