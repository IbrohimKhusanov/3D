'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildConcreteDam, DamSystem } from '@/lib/dam/damBuilder';
import { buildCanyonTerrain, CanyonTerrainSystem } from '@/lib/dam/terrainBuilder';
import { buildVegetationSystem, VegetationSystem } from '@/lib/dam/vegetationBuilder';
import { buildDamWaterSystem, DamWaterSystem } from '@/lib/dam/waterSystem';
import { HydraulicInputParams, HydraulicTelemetry } from '@/lib/dam/physics';
import { CameraPresetId } from './DamControlDock';

interface DamSimulationViewportProps {
  telemetry: HydraulicTelemetry;
  inputs: HydraulicInputParams;
  activeCamera: CameraPresetId;
  onCameraSettled?: () => void;
}

const CAMERA_POSITIONS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  // Exact match to reference image angle
  overview: {
    pos: [14, 158, 205],
    target: [0, 42, 8],
  },
  // Standing on the crest roadway
  crest: {
    pos: [-55, 82, 4],
    target: [40, 78, -2],
  },
  // Low-level sluice chute roaring jet close-up
  sluice: {
    pos: [18, 26, 75],
    target: [0, 22, 28],
  },
  // Upstream alpine lake & mountain waterfall
  upstream: {
    pos: [0, 110, -100],
    target: [0, 40, -340],
  },
  // Engineering cross-section view
  cross_section: {
    pos: [175, 68, 0],
    target: [0, 48, 0],
  },
};

export default function DamSimulationViewport({
  telemetry,
  inputs,
  activeCamera,
  onCameraSettled,
}: DamSimulationViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Mutable refs to decouple Three.js render loop from React state updates
  const telemetryRef = useRef<HydraulicTelemetry>(telemetry);
  const inputsRef = useRef<HydraulicInputParams>(inputs);
  const activeCameraRef = useRef<CameraPresetId>(activeCamera);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  useEffect(() => {
    inputsRef.current = inputs;
  }, [inputs]);

  useEffect(() => {
    activeCameraRef.current = activeCamera;
  }, [activeCamera]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL renderer for safe frame pacing
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Renderer setup
    const scene = new THREE.Scene();
    const horizonHex = 0x82a9cf;
    scene.background = new THREE.Color(horizonHex);
    scene.fog = new THREE.FogExp2(horizonHex, 0.0016);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    // Studio Environment map via RoomEnvironment
    const pmremGen = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGen.dispose();

    // 2. Camera & Controls
    const initPreset = CAMERA_POSITIONS[activeCameraRef.current];
    const camera = new THREE.PerspectiveCamera(44, width / height, 1.0, 2200);
    camera.position.set(...initPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.05;
    controls.target.set(...initPreset.target);
    controls.maxPolarAngle = Math.PI * 0.49; // Keep camera above bedrock
    controls.minDistance = 10;
    controls.maxDistance = 1200;

    // Target camera interpolation state
    const desiredCamPos = new THREE.Vector3(...initPreset.pos);
    const desiredCamTarget = new THREE.Vector3(...initPreset.target);
    let cameraTransitioning = false;

    // 3. Lighting Rig matching the reference image
    // Warm key directional sunlight from high-right
    const sunLight = new THREE.DirectionalLight(0xfff5e6, 2.2);
    sunLight.position.set(160, 220, 110);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.03;
    const shadowD = 220;
    sunLight.shadow.camera.left = -shadowD;
    sunLight.shadow.camera.right = shadowD;
    sunLight.shadow.camera.top = shadowD;
    sunLight.shadow.camera.bottom = -shadowD;
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 600;
    scene.add(sunLight);

    // Cool sky/ground ambient fill
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3d493a, 0.95);
    scene.add(hemiLight);

    // 4. Construct Scene Subsystems
    const terrainSys: CanyonTerrainSystem = buildCanyonTerrain();
    scene.add(terrainSys.mesh);

    const damSys: DamSystem = buildConcreteDam();
    scene.add(damSys.group);

    const vegSys: VegetationSystem = buildVegetationSystem();
    scene.add(vegSys.group);

    const waterSys: DamWaterSystem = buildDamWaterSystem(horizonHex, 0.0016);
    scene.add(waterSys.group);

    // Track active camera preset changes
    let lastCamPreset = activeCameraRef.current;

    // Resize listener
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // 5. Animation / Render Loop
    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Check if camera preset requested a new view
      if (activeCameraRef.current !== lastCamPreset) {
        lastCamPreset = activeCameraRef.current;
        const targetConfig = CAMERA_POSITIONS[lastCamPreset];
        desiredCamPos.set(...targetConfig.pos);
        desiredCamTarget.set(...targetConfig.target);
        cameraTransitioning = true;
      }

      // Smooth camera interpolation
      if (cameraTransitioning) {
        camera.position.lerp(desiredCamPos, 0.06);
        controls.target.lerp(desiredCamTarget, 0.06);

        if (
          camera.position.distanceTo(desiredCamPos) < 1.0 &&
          controls.target.distanceTo(desiredCamTarget) < 0.5
        ) {
          camera.position.copy(desiredCamPos);
          controls.target.copy(desiredCamTarget);
          cameraTransitioning = false;
        }
      }

      controls.update();

      // Update dam mechanical positions
      const curInputs = inputsRef.current;
      damSys.setSluiceGateOpening(curInputs.sluiceGateOpenPct);
      damSys.setSpillwayGateOpening(curInputs.spillwayGateOpenPct);

      // Update water shaders and particles with latest physical telemetry
      const curTelem = telemetryRef.current;
      waterSys.update(
        elapsed,
        curTelem.waterElevationM,
        curTelem.qSluiceM3s,
        curTelem.sluiceJetVelocityMps,
        curTelem.qSpillwayM3s,
        curTelem.tributaryVelocityMps
      );

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      controls.dispose();
      terrainSys.dispose();
      damSys.dispose();
      vegSys.dispose();
      waterSys.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="w-full h-full relative cursor-grab active:cursor-grabbing overflow-hidden"
      data-testid="dam-simulation-viewport"
    />
  );
}
