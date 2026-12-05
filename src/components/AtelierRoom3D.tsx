import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

type RoomStationId = 'overview' | 'mirror' | 'color-bar';

const ROOM_STATIONS: Array<{
  id: RoomStationId;
  label: string;
  caption: string;
  pos: [number, number, number];
  target: [number, number, number];
}> = [
  {
    id: 'overview',
    label: 'Suite Overview',
    caption: 'Travertine arches, herringbone oak, and daylight-calibrated stations.',
    pos: [4.6, 2.7, 5.2],
    target: [0, 1.2, -0.4],
  },
  {
    id: 'mirror',
    label: 'Styling Chair',
    caption: 'Caramel leather & brushed brass chairs facing arched walnut consoles.',
    pos: [1.8, 1.75, 2.3],
    target: [-0.9, 1.35, -1.6],
  },
  {
    id: 'color-bar',
    label: 'Apothecary Bar',
    caption: 'Botanical peptides, acidic glosses, and spectrophotometric mixing.',
    pos: [-2.6, 1.85, 2.1],
    target: [1.1, 1.25, -1.3],
  },
];

const _tmpPos = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();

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

function createHerringboneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d6c3ac';
    ctx.fillRect(0, 0, 512, 512);
    const plankW = 64;
    const plankH = 16;
    for (let y = 0; y < 512; y += plankH) {
      for (let x = 0; x < 512; x += plankW) {
        const shift = ((y / plankH) % 2) * (plankW / 2);
        const shade = (Math.random() - 0.5) * 16;
        ctx.fillStyle = `rgb(${210 + shade}, ${188 + shade}, ${160 + shade})`;
        ctx.fillRect(x + shift, y, plankW - 2, plankH - 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export default function AtelierRoom3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeStation, setActiveStation] = useState<RoomStationId>('overview');
  const cameraMoveRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(4.6, 2.7, 5.2),
    target: new THREE.Vector3(0, 1.2, -0.4),
  });

  const handleSelectStation = (station: (typeof ROOM_STATIONS)[number]) => {
    setActiveStation(station.id);
    cameraMoveRef.current.pos.set(...station.pos);
    cameraMoveRef.current.target.set(...station.target);
    cameraMoveRef.current.active = true;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xebe2d7);
    scene.fog = new THREE.FogExp2(0xebe2d7, 0.045);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 45);
    camera.position.set(4.6, 2.7, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.2, -0.4);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.2;
    controls.maxDistance = 8.2;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = 0.35;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 0.35;
    controls.addEventListener('start', () => {
      cameraMoveRef.current.active = false;
    });

    // Studio Lighting
    const hemi = new THREE.HemisphereLight(0xfff8f0, 0x9b8672, 0.95);
    scene.add(hemi);

    const sunKey = new THREE.DirectionalLight(0xfff0dc, 2.2);
    sunKey.position.set(4.5, 6.2, 4.5);
    sunKey.castShadow = !isSoftwareGl;
    sunKey.shadow.mapSize.set(1024, 1024);
    sunKey.shadow.camera.left = -4.5;
    sunKey.shadow.camera.right = 4.5;
    sunKey.shadow.camera.top = 4.5;
    sunKey.shadow.camera.bottom = -4.5;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.02;
    scene.add(sunKey);

    const warmSpot = new THREE.PointLight(0xf6c992, 1.6, 8, 2);
    warmSpot.position.set(0, 3.1, -0.8);
    scene.add(warmSpot);

    const floorTex = createHerringboneTexture();
    floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // Shared Materials
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.62,
      metalness: 0.04,
    });
    const limewashMat = new THREE.MeshStandardMaterial({
      color: 0xe6ddd2,
      roughness: 0.88,
      metalness: 0.01,
    });
    const travertineMat = new THREE.MeshStandardMaterial({
      color: 0xd9cdbf,
      roughness: 0.72,
      metalness: 0.03,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x5c3e2b,
      roughness: 0.45,
      metalness: 0.06,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8a47c,
      metalness: 0.94,
      roughness: 0.18,
      anisotropy: 0.85,
    });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: 0x8f5634,
      roughness: 0.48,
      metalness: 0.02,
      clearcoat: 0.25,
    });
    const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4eee6,
      metalness: 0.96,
      roughness: 0.04,
      clearcoat: 1.0,
    });
    const amberGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x9b5424,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 1.0,
    });

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    // Herringbone Floor Platform
    const floorGeo = new THREE.CylinderGeometry(4.6, 4.6, 0.12, 64);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.06;
    floorMesh.receiveShadow = !isSoftwareGl;
    roomGroup.add(floorMesh);

    // Curved Limewash Back Wall
    const wallGeo = new THREE.CylinderGeometry(3.8, 3.8, 3.4, 48, 1, true, Math.PI * 0.65, Math.PI * 0.7);
    const wallMatDouble = limewashMat.clone();
    wallMatDouble.side = THREE.BackSide;
    const wallMesh = new THREE.Mesh(wallGeo, wallMatDouble);
    wallMesh.position.y = 1.7;
    wallMesh.receiveShadow = !isSoftwareGl;
    roomGroup.add(wallMesh);

    // Helper: Build Arched Mirror + Floating Walnut Vanity
    const mirrorArchShape = new THREE.Shape();
    mirrorArchShape.moveTo(-0.55, 0);
    mirrorArchShape.lineTo(0.55, 0);
    mirrorArchShape.lineTo(0.55, 1.35);
    mirrorArchShape.absarc(0, 1.35, 0.55, 0, Math.PI, false);
    mirrorArchShape.closePath();

    const mirrorSlabGeo = new THREE.ExtrudeGeometry(mirrorArchShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });

    const innerMirrorGeo = new THREE.ShapeGeometry(mirrorArchShape);
    const consoleGeo = new THREE.BoxGeometry(1.18, 0.18, 0.42);
    const bottleGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.16, 16);

    const chairSeatShape = new THREE.Shape();
    chairSeatShape.moveTo(-0.28, -0.22);
    chairSeatShape.quadraticCurveTo(0, -0.28, 0.28, -0.22);
    chairSeatShape.quadraticCurveTo(0.32, 0.18, 0.22, 0.24);
    chairSeatShape.quadraticCurveTo(0, 0.28, -0.22, 0.24);
    chairSeatShape.quadraticCurveTo(-0.32, 0.18, -0.28, -0.22);
    const chairCushionGeo = new THREE.ExtrudeGeometry(chairSeatShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 3,
    });
    chairCushionGeo.rotateX(Math.PI / 2);

    const chairBackGeo = new THREE.CylinderGeometry(0.3, 0.28, 0.42, 24, 1, false, -Math.PI * 0.45, Math.PI * 0.9);
    const chairBaseGeo = new THREE.CylinderGeometry(0.035, 0.28, 0.46, 24);

    const stationOffsets: Array<{ x: number; z: number; rotY: number }> = [
      { x: -1.05, z: -2.1, rotY: 0.22 },
      { x: 1.05, z: -2.1, rotY: -0.22 },
    ];

    stationOffsets.forEach((st) => {
      const unit = new THREE.Group();
      unit.position.set(st.x, 0, st.z);
      unit.rotation.y = st.rotY;

      // Travertine Backing Panel
      const panel = new THREE.Mesh(mirrorSlabGeo, travertineMat);
      panel.scale.set(1.15, 1.12, 1);
      panel.position.set(0, 0.55, -0.05);
      panel.castShadow = !isSoftwareGl;
      unit.add(panel);

      // Mirror Brass Trim & Glass
      const mirrorGlass = new THREE.Mesh(innerMirrorGeo, mirrorGlassMat);
      mirrorGlass.position.set(0, 0.68, 0.03);
      unit.add(mirrorGlass);

      // Walnut Console
      const vanity = new THREE.Mesh(consoleGeo, walnutMat);
      vanity.position.set(0, 0.72, 0.24);
      vanity.castShadow = !isSoftwareGl;
      vanity.receiveShadow = !isSoftwareGl;
      unit.add(vanity);

      // Amber Serum Bottles
      for (let b = 0; b < 3; b++) {
        const bottle = new THREE.Mesh(bottleGeo, amberGlassMat);
        bottle.position.set(-0.35 + b * 0.09, 0.89, 0.24);
        bottle.scale.setScalar(0.85 + b * 0.12);
        unit.add(bottle);
      }

      // Sculptural Styling Chair
      const chair = new THREE.Group();
      chair.position.set(0, 0, 1.05);
      const base = new THREE.Mesh(chairBaseGeo, brassMat);
      base.position.y = 0.23;
      base.castShadow = !isSoftwareGl;
      chair.add(base);

      const seat = new THREE.Mesh(chairCushionGeo, leatherMat);
      seat.position.y = 0.52;
      seat.castShadow = !isSoftwareGl;
      chair.add(seat);

      const backrest = new THREE.Mesh(chairBackGeo, leatherMat);
      backrest.position.set(0, 0.75, 0.02);
      backrest.rotation.y = Math.PI;
      backrest.castShadow = !isSoftwareGl;
      chair.add(backrest);

      unit.add(chair);
      roomGroup.add(unit);
    });

    // Brass Tube Pendant Lights
    const pendantGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.68, 16);
    const cordGeo = new THREE.CylinderGeometry(0.005, 0.005, 1.2, 8);
    [-0.35, 0.35].forEach((px, idx) => {
      const p = new THREE.Mesh(pendantGeo, brassMat);
      p.position.set(px, 2.55 - idx * 0.18, -0.5);
      roomGroup.add(p);
      const c = new THREE.Mesh(cordGeo, brassMat);
      c.position.set(px, 3.2 - idx * 0.09, -0.5);
      roomGroup.add(c);
    });

    // Olive Tree Planter with Instanced Leaves
    const potGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.24, 0),
        new THREE.Vector2(0.31, 0.45),
        new THREE.Vector2(0.27, 0.45),
        new THREE.Vector2(0.22, 0.08),
      ],
      28
    );
    const potMat = new THREE.MeshStandardMaterial({ color: 0xc09b7b, roughness: 0.8 });
    const potMesh = new THREE.Mesh(potGeo, potMat);
    potMesh.position.set(-2.45, 0, -0.8);
    potMesh.castShadow = !isSoftwareGl;
    roomGroup.add(potMesh);

    const trunkGeo = new THREE.CylinderGeometry(0.028, 0.045, 1.35, 12);
    const trunkMesh = new THREE.Mesh(trunkGeo, walnutMat);
    trunkMesh.position.set(-2.45, 0.9, -0.8);
    trunkMesh.castShadow = !isSoftwareGl;
    roomGroup.add(trunkMesh);

    const leafCount = 36;
    const leafGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x7c8b70, roughness: 0.72 });
    const leafInstanced = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * Math.PI * 2 * 3;
      const r = 0.14 + (i % 4) * 0.08;
      _dummy.position.set(
        -2.45 + Math.cos(a) * r,
        1.45 + (i % 5) * 0.11,
        -0.8 + Math.sin(a) * r
      );
      _dummy.scale.set(1.3, 0.55, 0.8);
      _dummy.rotation.set(0.3, a, 0.2);
      _dummy.updateMatrix();
      leafInstanced.setMatrixAt(i, _dummy.matrix);
    }
    leafInstanced.computeBoundingSphere();
    roomGroup.add(leafInstanced);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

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

    let frameId = 0;
    let disposed = false;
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

      if (cameraMoveRef.current.active) {
        _tmpPos.copy(cameraMoveRef.current.pos);
        _tmpTarget.copy(cameraMoveRef.current.target);
        const alpha = 1 - Math.exp(-5.5 * delta);
        camera.position.lerp(_tmpPos, alpha);
        controls.target.lerp(_tmpTarget, alpha);
        if (camera.position.distanceTo(_tmpPos) < 0.03) {
          cameraMoveRef.current.active = false;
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
      controls.dispose();
      floorTex.dispose();
      envTexture.dispose();
      floorGeo.dispose();
      wallGeo.dispose();
      mirrorSlabGeo.dispose();
      innerMirrorGeo.dispose();
      consoleGeo.dispose();
      bottleGeo.dispose();
      chairCushionGeo.dispose();
      chairBackGeo.dispose();
      chairBaseGeo.dispose();
      pendantGeo.dispose();
      cordGeo.dispose();
      potGeo.dispose();
      trunkGeo.dispose();
      leafGeo.dispose();
      floorMat.dispose();
      limewashMat.dispose();
      wallMatDouble.dispose();
      travertineMat.dispose();
      walnutMat.dispose();
      brassMat.dispose();
      leatherMat.dispose();
      mirrorGlassMat.dispose();
      amberGlassMat.dispose();
      potMat.dispose();
      leafMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const currentStation =
    ROOM_STATIONS.find((s) => s.id === activeStation) ?? ROOM_STATIONS[0];

  return (
    <div className="relative w-full h-[380px] sm:h-[440px] rounded-2xl overflow-hidden bg-[#EBE2D7] border border-[#2A2421]/12">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      <div className="pointer-events-none absolute top-3.5 left-3.5 rounded-xl bg-[#FAF6F1]/94 border border-[#2A2421]/10 px-3.5 py-2 max-w-xs">
        <p className="text-[11px] font-medium text-[#9C7959]">3D Virtual Suite · Mayfair</p>
        <p className="text-xs text-[#2A2421] mt-0.5">{currentStation.caption}</p>
      </div>

      <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-[#FAF6F1]/95 border border-[#2A2421]/12 p-1 rounded-full">
        {ROOM_STATIONS.map((station) => (
          <button
            key={station.id}
            type="button"
            onClick={() => handleSelectStation(station)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeStation === station.id
                ? 'bg-[#2A2421] text-[#FAF6F1]'
                : 'text-[#5C534E] hover:text-[#2A2421]'
            }`}
          >
            {station.label}
          </button>
        ))}
      </div>
    </div>
  );
}
