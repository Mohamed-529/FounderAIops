import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  PauseCircle,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Decision, DecisionStatus } from '../types';

export interface LivingDecisionCore3DProps {
  decisions: Decision[];
  selectedDecisionId?: string | null;
  hoveredDecisionId?: string | null;
  onHoverDecision: (decision: Decision | null) => void;
  onSelectDecision: (decision: Decision) => void;
  onOpenDecisionWorkspace?: (decisionId: string) => void;
}

// Reusable module-scope math vector to avoid per-frame GC allocations
const _projVec = new THREE.Vector3();
const _worldPos = new THREE.Vector3();

function getNodeVisualTone(status: DecisionStatus): {
  hex: number;
  ringClass: string;
  textClass: string;
  shortTag: string;
  kind: 'alert' | 'paused' | 'active';
} {
  switch (status) {
    case 'REVALIDATION':
    case 'REJECTED':
      return {
        hex: 0xdc2626,
        ringClass: 'border-[#DC2626]/80 shadow-[0_0_16px_rgba(220,38,38,0.28)]',
        textClass: 'text-[#FCA5A5]',
        shortTag: 'FAIL (Alert)',
        kind: 'alert',
      };
    case 'PAUSED':
    case 'DEFERRED':
      return {
        hex: 0xd97706,
        ringClass: 'border-[#D97706]/80 shadow-[0_0_14px_rgba(217,119,6,0.24)]',
        textClass: 'text-[#FCD34D]',
        shortTag: 'PAUSED',
        kind: 'paused',
      };
    case 'APPROVED':
      return {
        hex: 0x059669,
        ringClass: 'border-[#059669]/80 shadow-[0_0_14px_rgba(5,150,105,0.25)]',
        textClass: 'text-[#6EE7B7]',
        shortTag: 'ACTIVE',
        kind: 'active',
      };
    case 'NEEDS REVIEW':
    case 'OVERRIDDEN':
    default:
      return {
        hex: 0x06b6d4,
        ringClass: 'border-[#06B6D4]/75 shadow-[0_0_14px_rgba(6,182,212,0.24)]',
        textClass: 'text-[#67E8F9]',
        shortTag: 'NEEDS REVIEW',
        kind: 'active',
      };
  }
}

function detectWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof window === 'undefined') return { supported: false, isSoftwareGl: false };
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return { supported: false, isSoftwareGl: false };
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const param = debugExt ? debugExt.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) || '');
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

const LivingDecisionCore3D: React.FC<LivingDecisionCore3DProps> = ({
  decisions,
  selectedDecisionId,
  hoveredDecisionId,
  onHoverDecision,
  onSelectDecision,
  onOpenDecisionWorkspace,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hudRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [webglFailed, setWebglFailed] = useState(false);

  // Interactive camera & kinetic control state
  const [viewMode, setViewMode] = useState<'3d' | 'top'>('3d');
  const [orbitActive, setOrbitActive] = useState(true);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [resetTick, setResetTick] = useState(0);

  const decisionsRef = useRef<Decision[]>(decisions);
  const selectedIdRef = useRef<string | null>(selectedDecisionId ?? null);
  const hoveredIdRef = useRef<string | null>(hoveredDecisionId ?? null);
  const onHoverRef = useRef(onHoverDecision);
  const onSelectRef = useRef(onSelectDecision);
  const viewModeRef = useRef(viewMode);
  const orbitActiveRef = useRef(orbitActive);
  const zoomedInRef = useRef(zoomedIn);
  const resetCounterRef = useRef(resetTick);

  decisionsRef.current = decisions;
  selectedIdRef.current = selectedDecisionId ?? null;
  hoveredIdRef.current = hoveredDecisionId ?? null;
  onHoverRef.current = onHoverDecision;
  onSelectRef.current = onSelectDecision;
  viewModeRef.current = viewMode;
  orbitActiveRef.current = orbitActive;
  zoomedInRef.current = zoomedIn;
  resetCounterRef.current = resetTick;

  const trackedDecisions = decisions.slice(0, 3);
  const decisionSig = trackedDecisions.map((d) => `${d.id}:${d.status}`).join('|');

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probe = detectWebGL();
    if (!probe.supported) {
      setWebglFailed(true);
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const width = Math.max(container.clientWidth || 440, 260);
    const height = Math.max(container.clientHeight || 340, 260);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !probe.isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(probe.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.replaceChildren(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const handleContextRestored = () => {
      setWebglFailed(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0f172a, 0.042);

    // Mandatory studio environment map for crisp metallic and optical glass reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
    camera.position.set(0.15, 2.35, 5.45);
    camera.lookAt(0, 0, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !probe.isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.5;
    controls.maxDistance = 8.2;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 0, 0);

    let userInteracting = false;
    let lastHandledReset = resetCounterRef.current;
    let lastHandledViewMode = viewModeRef.current;
    let lastHandledZoom = zoomedInRef.current;
    let camTransitionActive = false;
    const camGoalPos = new THREE.Vector3(0.15, 2.35, 5.45);

    const onControlStart = () => {
      userInteracting = true;
      camTransitionActive = false;
    };
    const onControlEnd = () => {
      userInteracting = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // 3-Point Warm/Cool Studio Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
    keyLight.position.set(4.5, 6.5, 5.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6366f1, 1.35);
    rimLight.position.set(-5.5, 2.5, -4.5);
    scene.add(rimLight);

    const accentPoint = new THREE.PointLight(0x38bdf8, 0.9, 10);
    accentPoint.position.set(0, 0.4, 0);
    scene.add(accentPoint);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // =========================================================================
    // 1. ARCHITECTURAL RADAR DATUM GRID (Equatorial Slate Reference Plane)
    // =========================================================================
    const radarGroup = new THREE.Group();
    radarGroup.position.y = -0.92;
    rootGroup.add(radarGroup);

    const radarRingMat = track(
      new THREE.LineBasicMaterial({
        color: 0x334155,
        transparent: true,
        opacity: 0.55,
      })
    );
    [1.15, 1.85, 2.55].forEach((radius) => {
      const pts: THREE.Vector3[] = [];
      const segs = 72;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
      }
      const geo = track(new THREE.BufferGeometry().setFromPoints(pts));
      radarGroup.add(new THREE.Line(geo, radarRingMat));
    });

    // Subtle radial azimuth crosshairs on radar datum
    const crosshairPts: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      crosshairPts.push(
        new THREE.Vector3(Math.cos(a) * 0.72, 0.002, Math.sin(a) * 0.72),
        new THREE.Vector3(Math.cos(a) * 2.55, 0.002, Math.sin(a) * 2.55)
      );
    }
    const crosshairGeo = track(new THREE.BufferGeometry().setFromPoints(crosshairPts));
    const crosshairMat = track(
      new THREE.LineBasicMaterial({
        color: 0x1e293b,
        transparent: true,
        opacity: 0.85,
      })
    );
    radarGroup.add(new THREE.LineSegments(crosshairGeo, crosshairMat));

    // =========================================================================
    // 2. PRECISION GLASS & BRUSHED-METALLIC GYROSCOPE CORE (Composite Group)
    // =========================================================================
    const gyroGroup = new THREE.Group();
    rootGroup.add(gyroGroup);

    const hasRegression = decisionsRef.current.some((d) => d.status === 'REVALIDATION');

    // Part A: Machined brushed-titanium material
    const brushedTitaniumMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xcbd5e1,
        metalness: 0.94,
        roughness: 0.17,
        anisotropy: 0.85,
        clearcoat: 0.45,
        clearcoatRoughness: 0.18,
      })
    );

    const darkGraphiteMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.84,
        roughness: 0.34,
      })
    );

    // Part B: Inner optical prism crystal core (MeshPhysicalMaterial + iridescence + transmission)
    const prismGeo = track(new THREE.OctahedronGeometry(0.54, 1));
    const crystalGlassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0e7ff,
        metalness: 0.05,
        roughness: 0.08,
        transmission: probe.isSoftwareGl ? 0 : 0.9,
        opacity: probe.isSoftwareGl ? 0.48 : 1,
        transparent: true,
        ior: 1.56,
        thickness: 1.25,
        attenuationColor: new THREE.Color(0x4f46e5),
        attenuationDistance: 1.8,
        iridescence: 0.78,
        iridescenceIOR: 1.35,
        iridescenceThicknessRange: [140, 420],
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    const crystalCore = new THREE.Mesh(prismGeo, crystalGlassMat);
    gyroGroup.add(crystalCore);

    // Part C: Inner precision geometric energy nucleus inside glass core
    const innerNucleusGeo = track(new THREE.OctahedronGeometry(0.28, 0));
    const innerNucleusMat = track(
      new THREE.MeshStandardMaterial({
        color: hasRegression ? 0xef4444 : 0x6366f1,
        emissive: hasRegression ? 0xdc2626 : 0x4f46e5,
        emissiveIntensity: 0.85,
        metalness: 0.4,
        roughness: 0.25,
      })
    );
    const innerNucleus = new THREE.Mesh(innerNucleusGeo, innerNucleusMat);
    gyroGroup.add(innerNucleus);

    // Part D: Faceted crystalline wireframe cage around crystal core
    const cageEdgesGeo = track(new THREE.EdgesGeometry(prismGeo, 18));
    const cageEdgesMat = track(
      new THREE.LineBasicMaterial({
        color: 0xa5b4fc,
        transparent: true,
        opacity: 0.45,
      })
    );
    const crystalCage = new THREE.LineSegments(cageEdgesGeo, cageEdgesMat);
    crystalCage.scale.setScalar(1.03);
    gyroGroup.add(crystalCage);

    // Part E: Inner meridian brushed-titanium gimbal ring
    const innerGimbalGeo = track(new THREE.TorusGeometry(0.84, 0.026, 20, 96));
    const innerGimbal = new THREE.Mesh(innerGimbalGeo, brushedTitaniumMat);
    innerGimbal.rotation.x = Math.PI / 2.6;
    gyroGroup.add(innerGimbal);

    // Part F: Mid counter-rotating gimbal ring + 12 instanced precision bearing lugs
    const midGimbalGroup = new THREE.Group();
    const midGimbalGeo = track(new THREE.TorusGeometry(1.08, 0.022, 18, 108));
    const midGimbal = new THREE.Mesh(midGimbalGeo, darkGraphiteMat);
    midGimbalGroup.add(midGimbal);

    const lugGeo = track(new THREE.BoxGeometry(0.055, 0.055, 0.055));
    const lugInstanced = new THREE.InstancedMesh(lugGeo, brushedTitaniumMat, 12);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      dummy.position.set(Math.cos(angle) * 1.08, Math.sin(angle) * 1.08, 0);
      dummy.rotation.set(0, 0, angle);
      dummy.updateMatrix();
      lugInstanced.setMatrixAt(i, dummy.matrix);
    }
    lugInstanced.instanceMatrix.needsUpdate = true;
    lugInstanced.computeBoundingSphere();
    midGimbalGroup.add(lugInstanced);
    midGimbalGroup.rotation.y = Math.PI / 5;
    gyroGroup.add(midGimbalGroup);

    // Part G: Outer brushed-metallic precision stator ring with polar axial pins
    const outerGimbalGroup = new THREE.Group();
    const outerGimbalGeo = track(new THREE.TorusGeometry(1.32, 0.018, 16, 120));
    const outerGimbal = new THREE.Mesh(outerGimbalGeo, brushedTitaniumMat);
    outerGimbal.rotation.x = Math.PI / 2;
    outerGimbalGroup.add(outerGimbal);

    const pinGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 12));
    [-1.32, 1.32].forEach((px) => {
      const pin = new THREE.Mesh(pinGeo, brushedTitaniumMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(px * 0.88, 0, 0);
      outerGimbalGroup.add(pin);
    });
    gyroGroup.add(outerGimbalGroup);

    // =========================================================================
    // 3. ORBITING LIVE DECISION NODES (DEC-01, DEC-02, DEC-03)
    // =========================================================================
    interface OrbitNodeEntry {
      decision: Decision;
      index: number;
      orbitRadius: number;
      baseAngle: number;
      speed: number;
      tiltX: number;
      tiltZ: number;
      verticalOffset: number;
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      ringMat: THREE.MeshStandardMaterial;
      tetherGeo: THREE.BufferGeometry;
    }

    const orbitConfigs = [
      { radius: 1.92, angle: -0.78, speed: 0.22, tiltX: 0.16, tiltZ: -0.1, yOff: 0.24 },
      { radius: 2.14, angle: 1.48, speed: 0.17, tiltX: -0.14, tiltZ: 0.12, yOff: -0.08 },
      { radius: 2.02, angle: 3.55, speed: 0.15, tiltX: 0.1, tiltZ: 0.16, yOff: 0.12 },
    ];

    const orbitNodes: OrbitNodeEntry[] = [];
    const hitTargets: THREE.Mesh[] = [];
    const nodeCoreGeo = track(new THREE.SphereGeometry(0.11, 20, 20));
    const nodeHaloGeo = track(new THREE.TorusGeometry(0.19, 0.022, 14, 48));
    const hitProxyGeo = track(new THREE.SphereGeometry(0.32, 12, 12));
    const hitProxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));

    const activeSlice = decisionsRef.current.slice(0, 3);

    activeSlice.forEach((dec, idx) => {
      const cfg = orbitConfigs[idx] ?? orbitConfigs[2];
      const tone = getNodeVisualTone(dec.status);

      // Subtle concentric orbital track path
      const trackPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const p = new THREE.Vector3(Math.cos(a) * cfg.radius, cfg.yOff, Math.sin(a) * cfg.radius);
        p.applyEuler(new THREE.Euler(cfg.tiltX, 0, cfg.tiltZ));
        trackPts.push(p);
      }
      const trackGeo = track(new THREE.BufferGeometry().setFromPoints(trackPts));
      const trackMat = track(
        new THREE.LineBasicMaterial({
          color: tone.hex,
          transparent: true,
          opacity: dec.status === 'REVALIDATION' ? 0.55 : 0.28,
        })
      );
      rootGroup.add(new THREE.Line(trackGeo, trackMat));

      const nodeGroup = new THREE.Group();

      const coreMat = track(
        new THREE.MeshPhysicalMaterial({
          color: tone.hex,
          emissive: tone.hex,
          emissiveIntensity: dec.status === 'REVALIDATION' ? 0.9 : 0.45,
          metalness: 0.25,
          roughness: 0.2,
          clearcoat: 1.0,
        })
      );
      const coreMesh = new THREE.Mesh(nodeCoreGeo, coreMat);
      nodeGroup.add(coreMesh);

      const ringMat = track(
        new THREE.MeshStandardMaterial({
          color: tone.hex,
          emissive: tone.hex,
          emissiveIntensity: dec.status === 'REVALIDATION' ? 1.15 : 0.6,
          metalness: 0.5,
          roughness: 0.2,
        })
      );
      const haloMesh = new THREE.Mesh(nodeHaloGeo, ringMat);
      haloMesh.rotation.x = Math.PI / 2;
      nodeGroup.add(haloMesh);

      const hitMesh = new THREE.Mesh(hitProxyGeo, hitProxyMat);
      hitMesh.userData = { decisionId: dec.id };
      nodeGroup.add(hitMesh);
      hitTargets.push(hitMesh);

      // Radial tether line connecting orbital node to central core
      const tetherGeo = track(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)])
      );
      const tetherMat = track(
        new THREE.LineBasicMaterial({
          color: tone.hex,
          transparent: true,
          opacity: dec.status === 'REVALIDATION' ? 0.42 : 0.18,
        })
      );
      rootGroup.add(new THREE.Line(tetherGeo, tetherMat));

      rootGroup.add(nodeGroup);

      orbitNodes.push({
        decision: dec,
        index: idx,
        orbitRadius: cfg.radius,
        baseAngle: cfg.angle,
        speed: cfg.speed,
        tiltX: cfg.tiltX,
        tiltZ: cfg.tiltZ,
        verticalOffset: cfg.yOff,
        group: nodeGroup,
        hitMesh,
        ringMat,
        tetherGeo,
      });
    });

    if (!probe.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting & cursor parallax
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(999, 999);
    const pointerTarget = { x: 0, y: 0 };
    let rayHoveredId: string | null = null;
    let lastRaycastMs = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerNdc.set(nx, ny);
      if (!reducedMotion) {
        pointerTarget.x = nx;
        pointerTarget.y = ny;
      }

      const now = performance.now();
      if (now - lastRaycastMs < 40) return;
      lastRaycastMs = now;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      const hitId = hits.length > 0 ? String(hits[0].object.userData.decisionId || '') : null;

      if (hitId !== rayHoveredId) {
        rayHoveredId = hitId;
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
        const match = hitId ? decisionsRef.current.find((d) => d.id === hitId) ?? null : null;
        onHoverRef.current(match);
      }
    };

    const handlePointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
      if (rayHoveredId !== null) {
        rayHoveredId = null;
        renderer.domElement.style.cursor = 'grab';
        onHoverRef.current(null);
      }
    };

    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      const hitId = hits.length > 0 ? String(hits[0].object.userData.decisionId || '') : null;
      if (hitId) {
        const match = decisionsRef.current.find((d) => d.id === hitId);
        if (match) onSelectRef.current(match);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('click', handleClick);

    // Animation loop with software-WebGL fence-sync pacing
    let isVisible = true;
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let orbitElapsed = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const renderScene = (dt: number) => {
      // Detect user camera preset button transitions
      if (
        resetCounterRef.current !== lastHandledReset ||
        viewModeRef.current !== lastHandledViewMode ||
        zoomedInRef.current !== lastHandledZoom
      ) {
        lastHandledReset = resetCounterRef.current;
        lastHandledViewMode = viewModeRef.current;
        lastHandledZoom = zoomedInRef.current;
        const distScale = zoomedInRef.current ? 0.76 : 1.0;
        if (viewModeRef.current === 'top') {
          camGoalPos.set(0.05, 5.4 * distScale, 1.35 * distScale);
        } else {
          camGoalPos.set(0.15 * distScale, 2.35 * distScale, 5.45 * distScale);
        }
        camTransitionActive = true;
      }

      if (camTransitionActive && !userInteracting) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, 6.0, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, 6.0, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, 6.0, dt);
        controls.target.set(0, 0, 0);
        if (camera.position.distanceToSquared(camGoalPos) < 0.0005) {
          camTransitionActive = false;
        }
      }

      // Smooth cursor parallax tilt on the spatial root
      const targetTiltX = reducedMotion || userInteracting ? 0 : -pointerTarget.y * 0.07;
      const targetTiltY = reducedMotion || userInteracting ? 0 : pointerTarget.x * 0.1;
      rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, targetTiltX, 4.5, dt);
      rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, targetTiltY, 4.5, dt);

      // Continuous kinetic gyroscope & orbital motion (respects Orbit toggle + prefers-reduced-motion)
      const isMoving = !reducedMotion && orbitActiveRef.current;
      if (isMoving) {
        orbitElapsed += dt;
        crystalCore.rotation.y += dt * 0.42;
        crystalCore.rotation.x += dt * 0.18;
        crystalCage.rotation.copy(crystalCore.rotation);
        innerNucleus.rotation.y -= dt * 0.72;
        innerGimbal.rotation.z += dt * 0.48;
        innerGimbal.rotation.y += dt * 0.24;
        midGimbalGroup.rotation.x -= dt * 0.32;
        midGimbalGroup.rotation.z += dt * 0.21;
        outerGimbalGroup.rotation.y += dt * 0.14;
      }

      controls.update();

      const canvasW = renderer.domElement.clientWidth || width;
      const canvasH = renderer.domElement.clientHeight || height;
      const activeFocusId = rayHoveredId ?? hoveredIdRef.current ?? selectedIdRef.current;

      // Update orbiting decision nodes & project to 2D HUD card positions
      orbitNodes.forEach((node) => {
        const theta = node.baseAngle + orbitElapsed * node.speed;
        const bobY = reducedMotion ? 0 : Math.sin(orbitElapsed * 1.6 + node.index * 2.1) * 0.06;
        _worldPos.set(
          Math.cos(theta) * node.orbitRadius,
          node.verticalOffset + bobY,
          Math.sin(theta) * node.orbitRadius
        );
        _worldPos.applyEuler(new THREE.Euler(node.tiltX, 0, node.tiltZ));
        node.group.position.copy(_worldPos);

        const isFocused = activeFocusId === node.decision.id;
        const targetScale = isFocused ? 1.24 : 1.0;
        node.group.scale.setScalar(THREE.MathUtils.damp(node.group.scale.x, targetScale, 8.0, dt));
        node.ringMat.emissiveIntensity = isFocused ? 1.5 : node.decision.status === 'REVALIDATION' ? 1.0 : 0.55;

        // Update radial tether line endpoint
        const posAttr = node.tetherGeo.attributes.position as THREE.BufferAttribute;
        posAttr.setXYZ(1, _worldPos.x, _worldPos.y, _worldPos.z);
        posAttr.needsUpdate = true;

        // Project world position into viewport pixel coordinates for semantic HUD pill
        node.group.getWorldPosition(_projVec);
        _projVec.project(camera);

        const hudEl = hudRefs.current[node.index];
        if (hudEl) {
          const sx = (_projVec.x * 0.5 + 0.5) * canvasW;
          const sy = (-_projVec.y * 0.5 + 0.5) * canvasH;
          // Clamp softly within HUD safe viewport bounds so labels never clip
          const clampedX = Math.max(76, Math.min(canvasW - 76, sx));
          const clampedY = Math.max(54, Math.min(canvasH - 56, sy - 22));
          hudEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -50%)`;
          hudEl.style.opacity = _projVec.z < 1 ? '1' : '0';
          hudEl.style.zIndex = isFocused ? '25' : String(Math.round((1 - _projVec.z) * 15) + 5);
        }
      });

      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed || !isVisible || document.visibilityState === 'hidden') return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      renderScene(dt);
      if (reducedMotion) return;
      if (probe.isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (disposed) return;
      if (reducedMotion) {
        renderScene(0.016);
        return;
      }
      lastTime = performance.now();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      frameId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      frameId = 0;
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isVisible) startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
      renderScene(0.016);
    });
    ro.observe(container);

    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('click', handleClick);
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [decisionSig]);

  const handleReset = () => {
    setViewMode('3d');
    setOrbitActive(true);
    setZoomedIn(false);
    setResetTick((n) => n + 1);
    if (decisions[0]) onSelectDecision(decisions[0]);
  };

  return (
    <div
      className="relative w-full h-full min-h-[340px] lg:min-h-[372px] rounded-xl overflow-hidden border border-slate-800/90 select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 45%, #1E293B 0%, #0F172A 68%, #090F1D 100%)',
      }}
    >
      {/* Dedicated WebGL Mount Container (never mixes with React overlays) */}
      {!webglFailed ? (
        <div
          ref={mountRef}
          role="img"
          aria-label="Interactive 3D Kinetic Spatial Decision Gyroscope Radar with orbiting live decision nodes"
          className="absolute inset-0 w-full h-full"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-28 h-28 rounded-full border border-indigo-400/40 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border border-slate-500/60 flex items-center justify-center">
              <Compass className="w-6 h-6 text-indigo-300" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-[11px] text-slate-300">
            WebGL unavailable — select a decision node below to sync
          </p>
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute top-3 left-3.5 right-3.5 z-20 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-medium tracking-[0.08em] text-slate-300 uppercase truncate">
          DECISION SPACE · INTERACTIVE KINETIC RADAR
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-700/90 font-mono text-[10px] font-medium text-slate-200 whitespace-nowrap shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          <span>3D Spatial Map · Live</span>
        </span>
      </div>

      {/* Orbiting Interactive 3D Decision HUD Cards (Projected from real 3D coordinates, zero backdrop-filter) */}
      {!webglFailed && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {trackedDecisions.map((dec, idx) => {
            const tone = getNodeVisualTone(dec.status);
            const isSelected = (selectedDecisionId ?? decisions[0]?.id) === dec.id;
            return (
              <button
                key={dec.id}
                ref={(el) => {
                  hudRefs.current[idx] = el;
                }}
                type="button"
                onMouseEnter={() => onHoverDecision(dec)}
                onMouseLeave={() => onHoverDecision(null)}
                onClick={() => onSelectDecision(dec)}
                onDoubleClick={() => onOpenDecisionWorkspace?.(dec.id)}
                className={`pointer-events-auto absolute top-0 left-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  tone.ringClass
                } ${
                  isSelected
                    ? 'bg-[#0F172A] ring-1 ring-white/30'
                    : 'bg-[#0F172A]/90 hover:bg-[#1E293B]'
                }`}
                style={{
                  transform: `translate3d(${idx === 0 ? 120 : idx === 1 ? 260 : 190}px, ${idx === 0 ? 140 : idx === 1 ? 210 : 95}px, 0) translate(-50%, -50%)`,
                }}
              >
                {tone.kind === 'alert' ? (
                  <AlertTriangle className="w-3 h-3 text-[#F87171] shrink-0" aria-hidden="true" />
                ) : tone.kind === 'paused' ? (
                  <PauseCircle className="w-3 h-3 text-[#FBBF24] shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3 h-3 text-[#34D399] shrink-0" aria-hidden="true" />
                )}
                <span className="font-mono text-[10px] font-semibold text-white whitespace-nowrap">
                  {dec.id}
                </span>
                <span className="text-slate-500 font-mono text-[10px]" aria-hidden="true">
                  •
                </span>
                <span className={`font-mono text-[10px] font-medium whitespace-nowrap ${tone.textClass}`}>
                  {tone.shortTag}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom HUD Bar: Sync Hint + Interactive Camera Controls (3D, Orbit, Zoom, Reset) */}
      <div className="absolute bottom-3 left-3.5 right-3.5 z-20 flex items-center justify-between gap-2">
        <span className="hidden sm:inline font-mono text-[10px] text-slate-400 truncate">
          Click node to sync alert
        </span>

        <div
          role="toolbar"
          aria-label="3D spatial camera controls"
          className="ml-auto inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B1120]/95 border border-slate-700/90"
        >
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === '3d' ? 'top' : '3d'))}
            aria-pressed={viewMode === '3d'}
            className={`px-2 py-1 rounded font-mono text-[10px] font-medium transition-colors whitespace-nowrap ${
              viewMode === '3d'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            3D
          </button>
          <button
            type="button"
            onClick={() => setOrbitActive((o) => !o)}
            aria-pressed={orbitActive}
            className={`px-2 py-1 rounded font-mono text-[10px] font-medium transition-colors whitespace-nowrap ${
              orbitActive
                ? 'bg-slate-700/90 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            Orbit
          </button>
          <button
            type="button"
            onClick={() => setZoomedIn((z) => !z)}
            aria-pressed={zoomedIn}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded font-mono text-[10px] font-medium transition-colors whitespace-nowrap ${
              zoomedIn
                ? 'bg-slate-700/90 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {zoomedIn ? (
              <ZoomOut className="w-3 h-3" aria-hidden="true" />
            ) : (
              <ZoomIn className="w-3 h-3" aria-hidden="true" />
            )}
            <span>Zoom</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset camera and re-focus primary regression"
            className="inline-flex items-center gap-1 px-2 py-1 rounded font-mono text-[10px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LivingDecisionCore3D;
