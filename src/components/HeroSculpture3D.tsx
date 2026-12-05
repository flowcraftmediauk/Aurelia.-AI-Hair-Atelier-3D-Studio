import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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

export default function HeroSculpture3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 420;
    const height = container.clientHeight || 520;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 30);
    camera.position.set(0, 0.1, 5.2);

    const hemi = new THREE.HemisphereLight(0xfff6ec, 0x8f7763, 1.0);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff2e0, 2.1);
    key.position.set(3, 4, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xd9a875, 1.8);
    rim.position.set(-3, -1, -2);
    scene.add(rim);

    // 5-part sculptural brushed-brass & silk halo group
    const group = new THREE.Group();
    scene.add(group);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcba67c,
      metalness: 0.94,
      roughness: 0.16,
      anisotropy: 0.85,
      clearcoat: 0.45,
    });

    const silkRibbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xb98d64,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.95,
      clearcoatRoughness: 0.14,
      sheen: 1.0,
      sheenColor: new THREE.Color(0xf6e3ca),
    });

    const outerRingGeo = new THREE.TorusGeometry(1.75, 0.018, 16, 100);
    const outerRing = new THREE.Mesh(outerRingGeo, brassMat);
    outerRing.rotation.set(0.32, 0.2, 0);
    group.add(outerRing);

    const innerArcGeo = new THREE.TorusGeometry(1.42, 0.013, 14, 90, Math.PI * 1.35);
    const innerArc = new THREE.Mesh(innerArcGeo, brassMat);
    innerArc.rotation.set(-0.22, 0.35, 0.45);
    group.add(innerArc);

    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.45, -1.1, 0.35),
      new THREE.Vector3(-1.65, 0.2, 0.65),
      new THREE.Vector3(-0.35, 1.65, 0.45),
      new THREE.Vector3(1.45, 0.95, -0.3),
      new THREE.Vector3(1.55, -0.85, -0.45),
    ]);
    const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 64, 0.036, 14, false);
    const ribbonMesh = new THREE.Mesh(ribbonGeo, silkRibbonMat);
    group.add(ribbonMesh);

    const pearlGeo = new THREE.SphereGeometry(0.065, 24, 24);
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6efe6,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
      iridescence: 0.7,
    });
    const pearlA = new THREE.Mesh(pearlGeo, pearlMat);
    pearlA.position.set(1.45, 0.95, 0.25);
    group.add(pearlA);

    const pearlB = new THREE.Mesh(pearlGeo, pearlMat);
    pearlB.scale.setScalar(0.7);
    pearlB.position.set(-1.52, -0.78, 0.45);
    group.add(pearlB);

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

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
      const t = clock.getElapsedTime();

      const targetRotY = pointerRef.current.x * 0.25 + Math.sin(t * 0.35) * 0.14;
      const targetRotX = -pointerRef.current.y * 0.18 + Math.cos(t * 0.28) * 0.08;
      group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetRotY, 4, delta);
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetRotX, 4, delta);
      outerRing.rotation.z = t * 0.12;
      innerArc.rotation.z = 0.45 - t * 0.09;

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
      window.removeEventListener('pointermove', handlePointerMove);
      resizeObserver.disconnect();
      envTexture.dispose();
      outerRingGeo.dispose();
      innerArcGeo.dispose();
      ribbonGeo.dispose();
      pearlGeo.dispose();
      brassMat.dispose();
      silkRibbonMat.dispose();
      pearlMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full pointer-events-none" aria-hidden="true" />;
}
