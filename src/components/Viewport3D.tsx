import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createUVCheckerTexture } from '../pipeline/pbrTextureEngine';
import type { BuiltAssetBundle } from '../pipeline/pipelineRunner';
import type {
  CameraPreset,
  HdriPreset,
  MeshQualityView,
  ShadingMode,
} from '../types/polygen';

export interface MaterialOverride {
  tintColor?: string;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
}

interface Viewport3DProps {
  bundle: BuiltAssetBundle | null;
  shadingMode: ShadingMode;
  hdriPreset: HdriPreset;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  meshQuality: MeshQualityView;
  explodeAmount: number;
  autoRotate: boolean;
  selectedPartId: string | null;
  hiddenPartIds: string[];
  materialOverrides: Record<string, MaterialOverride>;
  showOverlays: boolean;
  onSelectPart: (partId: string | null) => void;
  onRendererReady?: (info: { maxAnisotropy: number; isSoftwareGl: boolean }) => void;
}

const _camTargetPos = new THREE.Vector3();
const _explodeOffset = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.2)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const HDRI_CONFIGS: Record<
  HdriPreset,
  {
    bg: number;
    fog: number;
    keyColor: number;
    keyIntensity: number;
    skyColor: number;
    groundColor: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    envIntensity: number;
  }
> = {
  studio: {
    bg: 0x1d1f24,
    fog: 0x1d1f24,
    keyColor: 0xfff6eb,
    keyIntensity: 1.65,
    skyColor: 0xd4dae3,
    groundColor: 0x24262b,
    hemiIntensity: 0.7,
    rimColor: 0x89b4fa,
    rimIntensity: 0.9,
    envIntensity: 1.05,
  },
  sunset: {
    bg: 0x221d21,
    fog: 0x221d21,
    keyColor: 0xffb36b,
    keyIntensity: 2.0,
    skyColor: 0xfdba74,
    groundColor: 0x2b2229,
    hemiIntensity: 0.58,
    rimColor: 0x818cf8,
    rimIntensity: 0.85,
    envIntensity: 0.9,
  },
  warehouse: {
    bg: 0x1a1d21,
    fog: 0x1a1d21,
    keyColor: 0xe2e8f0,
    keyIntensity: 1.55,
    skyColor: 0xa1a9b8,
    groundColor: 0x1c1f24,
    hemiIntensity: 0.75,
    rimColor: 0x5680c2,
    rimIntensity: 0.85,
    envIntensity: 1.15,
  },
  noir: {
    bg: 0x121316,
    fog: 0x121316,
    keyColor: 0xf8fafc,
    keyIntensity: 2.25,
    skyColor: 0x525866,
    groundColor: 0x14161a,
    hemiIntensity: 0.28,
    rimColor: 0xe88d2a,
    rimIntensity: 1.3,
    envIntensity: 0.65,
  },
};

export default function Viewport3D({
  bundle,
  shadingMode,
  hdriPreset,
  cameraPreset,
  cameraTrigger,
  meshQuality,
  explodeAmount,
  autoRotate,
  selectedPartId,
  hiddenPartIds,
  materialOverrides,
  showOverlays,
  onSelectPart,
  onRendererReady,
}: Viewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const onSelectPartRef = useRef(onSelectPart);
  onSelectPartRef.current = onSelectPart;

  const stateRef = useRef({
    shadingMode,
    hdriPreset,
    meshQuality,
    explodeAmount,
    autoRotate,
    selectedPartId,
    hiddenPartIds,
    showOverlays,
  });
  stateRef.current = {
    shadingMode,
    hdriPreset,
    meshQuality,
    explodeAmount,
    autoRotate,
    selectedPartId,
    hiddenPartIds,
    showOverlays,
  };

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    rimLight: THREE.DirectionalLight;
    assetHolder: THREE.Group;
    wireOverlayGroup: THREE.Group;
    overlayGroup: THREE.Group;
    selectionBox: THREE.BoxHelper | null;
    clayMat: THREE.MeshStandardMaterial;
    normalMat: THREE.MeshNormalMaterial;
    uvMat: THREE.MeshStandardMaterial;
    wireMat: THREE.LineBasicMaterial;
    requestRender: () => void;
    transitionActive: boolean;
    targetCamPos: THREE.Vector3;
    targetLookAt: THREE.Vector3;
    currentExplode: number;
    isSoftwareGl: boolean;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(HDRI_CONFIGS.studio.bg);
    scene.fog = new THREE.FogExp2(HDRI_CONFIGS.studio.fog, 0.038);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(2.4, 1.75, 2.75);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    onRendererReady?.({ maxAnisotropy, isSoftwareGl });

    // Mandatory RoomEnvironment IBL
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xd4dae3, 0x24262b, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6eb, 1.65);
    keyLight.position.set(4.5, 6.5, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    const d = 2.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x89b4fa, 0.9);
    rimLight.position.set(-4.2, 3.2, -4.5);
    scene.add(rimLight);

    // Contact Shadow & Blender Axis Floor Grid
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    scene.add(shadowPlane);

    const overlayGroup = new THREE.Group();
    const grid = new THREE.GridHelper(24, 48, 0x3b3f4a, 0x2a2d34);
    grid.position.y = 0;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((gm) => {
      gm.transparent = true;
      gm.opacity = 0.65;
      gm.polygonOffset = true;
      gm.polygonOffsetFactor = 2;
      gm.polygonOffsetUnits = 2;
    });
    overlayGroup.add(grid);

    // Blender Signature Red X-Axis & Green Y/Z-Axis Lines
    const xAxisGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-12, 0.003, 0),
      new THREE.Vector3(12, 0.003, 0),
    ]);
    const xAxisLine = new THREE.Line(
      xAxisGeom,
      new THREE.LineBasicMaterial({ color: 0xb94a4a, transparent: true, opacity: 0.85 })
    );
    overlayGroup.add(xAxisLine);

    const zAxisGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.003, -12),
      new THREE.Vector3(0, 0.003, 12),
    ]);
    const zAxisLine = new THREE.Line(
      zAxisGeom,
      new THREE.LineBasicMaterial({ color: 0x5c9c46, transparent: true, opacity: 0.85 })
    );
    overlayGroup.add(zAxisLine);

    scene.add(overlayGroup);

    const assetHolder = new THREE.Group();
    scene.add(assetHolder);

    const wireOverlayGroup = new THREE.Group();
    scene.add(wireOverlayGroup);

    const clayMat = new THREE.MeshStandardMaterial({
      color: 0xc2c5cc,
      roughness: 0.68,
      metalness: 0.06,
    });
    const normalMat = new THREE.MeshNormalMaterial({ flatShading: false });
    const uvTex = createUVCheckerTexture(maxAnisotropy);
    const uvMat = new THREE.MeshStandardMaterial({
      map: uvTex,
      roughness: 0.55,
      metalness: 0.05,
    });
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x111111,
      transparent: true,
      opacity: 0.72,
    });

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.85, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.0;
    controls.maxDistance = 10.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.autoRotate = !isSoftwareGl && stateRef.current.autoRotate;
    controls.autoRotateSpeed = 1.1;
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting Click Selection (ignores orbit drags)
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      _raycaster.setFromCamera(_pointerNdc, camera);
      const targets: THREE.Object3D[] = [];
      assetHolder.children.forEach((grp) => {
        if (grp.visible) {
          grp.children.forEach((mesh) => {
            if (mesh.visible) targets.push(mesh);
          });
        }
      });

      const hits = _raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const hitPartId = hits[0].object.userData.partId as string | undefined;
        onSelectPartRef.current(hitPartId ?? null);
      } else {
        onSelectPartRef.current(null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const delta = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;

        const refs = sceneRefs.current;
        let keepAnimating = false;

        if (refs) {
          if (refs.transitionActive) {
            camera.position.lerp(refs.targetCamPos, 1 - Math.exp(-8 * delta));
            controls.target.lerp(refs.targetLookAt, 1 - Math.exp(-8 * delta));
            if (
              camera.position.distanceTo(refs.targetCamPos) < 0.01 &&
              controls.target.distanceTo(refs.targetLookAt) < 0.01
            ) {
              refs.transitionActive = false;
            } else {
              keepAnimating = true;
            }
          }

          const targetExp = stateRef.current.explodeAmount;
          if (Math.abs(refs.currentExplode - targetExp) > 0.002) {
            refs.currentExplode = THREE.MathUtils.damp(refs.currentExplode, targetExp, 9, delta);
            keepAnimating = true;
          } else {
            refs.currentExplode = targetExp;
          }

          assetHolder.children.forEach((group) => {
            if (!group.visible) return;
            group.children.forEach((child) => {
              const dir = child.userData.explodeDir as [number, number, number] | undefined;
              if (dir) {
                _explodeOffset.set(dir[0], dir[1], dir[2]).multiplyScalar(refs.currentExplode * 0.65);
                child.position.copy(_explodeOffset);
              }
            });
          });

          if (wireOverlayGroup.visible) {
            wireOverlayGroup.children.forEach((line) => {
              const dir = line.userData.explodeDir as [number, number, number] | undefined;
              if (dir) {
                _explodeOffset.set(dir[0], dir[1], dir[2]).multiplyScalar(refs.currentExplode * 0.65);
                line.position.copy(_explodeOffset);
              }
            });
          }

          if (refs.selectionBox) {
            refs.selectionBox.update();
          }

          if (!isSoftwareGl && stateRef.current.autoRotate) {
            controls.autoRotate = true;
            keepAnimating = true;
          } else {
            controls.autoRotate = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || keepAnimating) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    const onControlStart = () => {
      if (sceneRefs.current) {
        sceneRefs.current.transitionActive = false;
      }
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      controls,
      keyLight,
      hemiLight,
      rimLight,
      assetHolder,
      wireOverlayGroup,
      overlayGroup,
      selectionBox: null,
      clayMat,
      normalMat,
      uvMat,
      wireMat,
      requestRender,
      transitionActive: false,
      targetCamPos: new THREE.Vector3(2.4, 1.75, 2.75),
      targetLookAt: new THREE.Vector3(0, 0.85, 0),
      currentExplode: 0,
      isSoftwareGl,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      envTarget.dispose();
      shadowTex.dispose();
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      xAxisGeom.dispose();
      xAxisLine.material.dispose();
      zAxisGeom.dispose();
      zAxisLine.material.dispose();
      clayMat.dispose();
      normalMat.dispose();
      uvTex.dispose();
      uvMat.dispose();
      wireMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Mount asset bundle
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    refs.assetHolder.clear();
    if (refs.selectionBox) {
      refs.scene.remove(refs.selectionBox);
      refs.selectionBox.dispose();
      refs.selectionBox = null;
    }

    if (bundle) {
      refs.assetHolder.add(bundle.optimizedGroup);
      refs.assetHolder.add(bundle.rawGroup);
    }
    refs.requestRender();
  }, [bundle]);

  // Apply shading, lighting, visibility, material overrides & Blender selection box
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const cfg = HDRI_CONFIGS[hdriPreset];
    (refs.scene.background as THREE.Color).setHex(cfg.bg);
    if (refs.scene.fog instanceof THREE.FogExp2) {
      refs.scene.fog.color.setHex(cfg.fog);
    }
    refs.keyLight.color.setHex(cfg.keyColor);
    refs.keyLight.intensity = cfg.keyIntensity;
    refs.hemiLight.color.setHex(cfg.skyColor);
    refs.hemiLight.groundColor.setHex(cfg.groundColor);
    refs.hemiLight.intensity = cfg.hemiIntensity;
    refs.rimLight.color.setHex(cfg.rimColor);
    refs.rimLight.intensity = cfg.rimIntensity;
    refs.overlayGroup.visible = showOverlays;

    if (refs.selectionBox) {
      refs.scene.remove(refs.selectionBox);
      refs.selectionBox.dispose();
      refs.selectionBox = null;
    }

    if (bundle) {
      bundle.optimizedGroup.visible = meshQuality === 'optimized';
      bundle.rawGroup.visible = meshQuality === 'raw';

      const activeGroup =
        meshQuality === 'optimized' ? bundle.optimizedGroup : bundle.rawGroup;

      refs.wireOverlayGroup.children.forEach((c) => {
        if ((c as THREE.LineSegments).geometry) {
          (c as THREE.LineSegments).geometry.dispose();
        }
      });
      refs.wireOverlayGroup.clear();
      refs.wireOverlayGroup.visible = shadingMode === 'wireframe';

      let selectedMesh: THREE.Mesh | null = null;

      activeGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const partId = child.userData.partId as string;
          const isHidden = hiddenPartIds.includes(partId);
          child.visible = !isHidden;

          const baseMat = child.userData.baseMaterial as THREE.MeshPhysicalMaterial;
          const override = materialOverrides[partId];

          if (baseMat && override) {
            if (override.tintColor) {
              baseMat.color.set(override.tintColor);
            } else {
              baseMat.color.set('#ffffff');
            }
            if (typeof override.roughness === 'number') {
              baseMat.roughness = override.roughness;
            }
            if (typeof override.metalness === 'number') {
              baseMat.metalness = override.metalness;
            }
            if (typeof override.clearcoat === 'number') {
              baseMat.clearcoat = override.clearcoat;
            }
          }

          if (shadingMode === 'clay') {
            child.material = refs.clayMat;
          } else if (shadingMode === 'normals') {
            child.material = refs.normalMat;
          } else if (shadingMode === 'uv_checker') {
            child.material = refs.uvMat;
          } else if (baseMat) {
            baseMat.envMapIntensity = cfg.envIntensity;
            child.material = baseMat;
          }

          if (shadingMode === 'wireframe' && !isHidden) {
            const wGeom = new THREE.WireframeGeometry(child.geometry);
            const lines = new THREE.LineSegments(wGeom, refs.wireMat);
            lines.userData = { explodeDir: child.userData.explodeDir };
            refs.wireOverlayGroup.add(lines);
          }

          if (selectedPartId && partId === selectedPartId && !isHidden) {
            selectedMesh = child;
          }
        }
      });

      if (selectedMesh && showOverlays) {
        const boxHelper = new THREE.BoxHelper(selectedMesh, 0xe88d2a);
        refs.scene.add(boxHelper);
        refs.selectionBox = boxHelper;
      }
    }

    refs.requestRender();
  }, [
    bundle,
    shadingMode,
    hdriPreset,
    meshQuality,
    explodeAmount,
    autoRotate,
    selectedPartId,
    hiddenPartIds,
    materialOverrides,
    showOverlays,
  ]);

  // Smooth camera preset transition
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || cameraTrigger === 0) return;

    const presets: Record<CameraPreset, [number, number, number]> = {
      perspective: [2.4, 1.75, 2.75],
      front: [0, 1.0, 3.3],
      side: [3.3, 1.0, 0],
      top: [0.01, 3.8, 0.25],
    };

    _camTargetPos.set(...presets[cameraPreset]);
    refs.targetCamPos.copy(_camTargetPos);
    refs.targetLookAt.set(0, 0.85, 0);
    refs.transitionActive = true;
    refs.requestRender();
  }, [cameraPreset, cameraTrigger]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1D1F24]">
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#181818] text-slate-300 text-sm">
          <div className="max-w-sm border border-[#383838] bg-[#242424] p-6 rounded-lg text-center">
            <p className="font-display text-base font-semibold text-[#E5E5E5] mb-1">
              WebGL Context Interrupted
            </p>
            <p className="text-xs text-[#9B9B9B]">
              Graphics context was suspended by the browser. Restoring viewport automatically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
