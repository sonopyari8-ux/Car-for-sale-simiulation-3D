import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  MAP_PLAYABLE_RADIUS,
  STATION_TRIGGERS,
} from '../data/worldLayout';
import { buildProceduralCar, applyCarConditionVisuals, CarMeshRig } from '../three/carBuilder';
import {
  animateNpcRig,
  buildProceduralNpc,
  NpcMeshRig,
  updateNpcTagTexture,
} from '../three/npcBuilder';
import { buildRealisticWorld } from '../three/worldBuilder';
import { NearbyPrompt, ShowroomBuyerNPC, WorldCarInstance } from '../types/game';
import { InputControlState } from './MobileControls';
import { soundEngine } from '../audio/soundEngine';

export interface PlayerTelemetry {
  x: number;
  z: number;
  yaw: number;
  speedKmh: number;
  inMapBoundaryWarning: boolean;
}

interface GameViewportProps {
  cars: WorldCarInstance[];
  buyerNpcs: ShowroomBuyerNPC[];
  auctionFeaturedCar: WorldCarInstance | null;
  drivingCarUid: string | null;
  driveCamMode: 'chase' | 'cockpit';
  teleportTarget: { x: number; z: number; yaw?: number; ts: number } | null;
  inputRef: React.MutableRefObject<InputControlState>;
  onNearbyChange: (prompt: NearbyPrompt | null) => void;
  onTelemetryChange: (telemetry: PlayerTelemetry) => void;
  onCarPositionUpdate: (uid: string, x: number, z: number, rotY: number) => void;
  onQuickAction: (action: 'sit' | 'interact') => void;
}

const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _npcTargetPos = new THREE.Vector3();

export const GameViewport: React.FC<GameViewportProps> = ({
  cars,
  buyerNpcs,
  auctionFeaturedCar,
  drivingCarUid,
  driveCamMode,
  teleportTarget,
  inputRef,
  onNearbyChange,
  onTelemetryChange,
  onCarPositionUpdate,
  onQuickAction,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  const carsRef = useRef<WorldCarInstance[]>(cars);
  carsRef.current = cars;

  const buyerNpcsRef = useRef<ShowroomBuyerNPC[]>(buyerNpcs);
  buyerNpcsRef.current = buyerNpcs;

  const auctionCarRef = useRef<WorldCarInstance | null>(auctionFeaturedCar);
  auctionCarRef.current = auctionFeaturedCar;

  const drivingUidRef = useRef<string | null>(drivingCarUid);
  drivingUidRef.current = drivingCarUid;

  const driveCamModeRef = useRef<'chase' | 'cockpit'>(driveCamMode);
  driveCamModeRef.current = driveCamMode;

  const callbacksRef = useRef({
    onNearbyChange,
    onTelemetryChange,
    onCarPositionUpdate,
    onQuickAction,
  });
  callbacksRef.current = {
    onNearbyChange,
    onTelemetryChange,
    onCarPositionUpdate,
    onQuickAction,
  };

  const playerStateRef = useRef({
    x: 0,
    y: 0,
    z: 6,
    vy: 0,
    yaw: Math.PI,
    pitch: -0.05,
    onGround: true,
    bobPhase: 0,
    footstepAcc: 0,
  });

  const driveStateRef = useRef({
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
  });

  useEffect(() => {
    if (!teleportTarget) return;
    if (drivingUidRef.current) {
      const car = carsRef.current.find((c) => c.uid === drivingUidRef.current);
      if (car) {
        car.position.x = teleportTarget.x;
        car.position.z = teleportTarget.z;
        if (teleportTarget.yaw !== undefined) car.rotationY = teleportTarget.yaw;
      }
      driveStateRef.current.speed = 0;
    } else {
      playerStateRef.current.x = teleportTarget.x;
      playerStateRef.current.z = teleportTarget.z;
      playerStateRef.current.y = 0;
      playerStateRef.current.vy = 0;
      if (teleportTarget.yaw !== undefined) {
        playerStateRef.current.yaw = teleportTarget.yaw;
      }
    }
  }, [teleportTarget]);

  useEffect(() => {
    driveStateRef.current.speed = 0;
    driveStateRef.current.steerAngle = 0;
  }, [drivingCarUid]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xb8dcf0);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0xb8dcf0, 0.0042);

    const camera = new THREE.PerspectiveCamera(
      70,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      460
    );

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x4b5d3f, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4dd, 1.8);
    sunLight.position.set(58, 92, 44);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 250;
    const d = 110;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
    rimLight.position.set(-60, 40, -60);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const world = buildRealisticWorld(scene, maxAniso);

    const carRigs = new Map<string, { rig: CarMeshRig; dirt: number; damage: number }>();
    const ownerNpcRigs = new Map<string, { rig: NpcMeshRig; askingPrice: number }>();
    const buyerNpcRigs = new Map<string, { rig: NpcMeshRig; tagKey: string }>();
    let auctionRig: { uid: string; rig: CarMeshRig } | null = null;

    const getOwnerNpcCoords = (car: WorldCarInstance) => {
      const cosR = Math.cos(car.rotationY);
      const sinR = Math.sin(car.rotationY);
      return {
        x: car.position.x + cosR * 1.95 - sinR * 0.4,
        z: car.position.z - sinR * 1.95 - cosR * 0.4,
      };
    };

    const syncSceneEntities = () => {
      const currentCars = carsRef.current;
      const activeIds = new Set(currentCars.map((c) => c.uid));

      // Remove old cars & their owner NPCs
      for (const [uid, entry] of carRigs.entries()) {
        if (!activeIds.has(uid)) {
          scene.remove(entry.rig.root);
          carRigs.delete(uid);
        }
      }
      for (const [uid, ownerEntry] of ownerNpcRigs.entries()) {
        const c = currentCars.find((item) => item.uid === uid);
        if (!c || c.ownership === 'player') {
          scene.remove(ownerEntry.rig.root);
          ownerNpcRigs.delete(uid);
        }
      }

      // Add or update active cars + Car Owner NPCs
      for (const car of currentCars) {
        const existing = carRigs.get(car.uid);
        if (!existing) {
          const rig = buildProceduralCar(car, isSoftwareGl);
          scene.add(rig.root);
          carRigs.set(car.uid, { rig, dirt: car.dirtLevel, damage: car.damageLevel });
        } else {
          if (existing.dirt !== car.dirtLevel || existing.damage !== car.damageLevel) {
            applyCarConditionVisuals(existing.rig, car);
            existing.dirt = car.dirtLevel;
            existing.damage = car.damageLevel;
          }
          if (drivingUidRef.current !== car.uid) {
            existing.rig.root.position.set(car.position.x, car.position.y, car.position.z);
            existing.rig.root.rotation.y = car.rotationY;
          }
        }

        // Spawn Car Owner NPC beside Market & Village cars
        if (car.ownership === 'market' || car.ownership === 'village') {
          const ownerCoords = getOwnerNpcCoords(car);
          const ownerEntry = ownerNpcRigs.get(car.uid);
          if (!ownerEntry) {
            const npcRig = buildProceduralNpc(
              car.uid + car.sellerName,
              'owner',
              car.sellerName,
              `Owner · $${car.askingPrice.toLocaleString()}`
            );
            npcRig.root.position.set(ownerCoords.x, 0, ownerCoords.z);
            npcRig.root.rotation.y = car.rotationY + Math.PI * 0.8;
            scene.add(npcRig.root);
            ownerNpcRigs.set(car.uid, { rig: npcRig, askingPrice: car.askingPrice });
          } else if (ownerEntry.askingPrice !== car.askingPrice) {
            updateNpcTagTexture(
              ownerEntry.rig,
              car.sellerName,
              `Owner · $${car.askingPrice.toLocaleString()}`,
              '#0f172a',
              '#f59e0b'
            );
            ownerEntry.askingPrice = car.askingPrice;
          }
        }
      }

      // Sync Showroom Buyer NPCs
      const activeBuyers = buyerNpcsRef.current;
      const activeBuyerIds = new Set(activeBuyers.map((b) => b.uid));
      for (const [bUid, entry] of buyerNpcRigs.entries()) {
        if (!activeBuyerIds.has(bUid)) {
          scene.remove(entry.rig.root);
          buyerNpcRigs.delete(bUid);
        }
      }

      for (const b of activeBuyers) {
        const tagSub =
          b.state === 'angry_leaving'
            ? 'TOO EXPENSIVE!'
            : b.state === 'offering'
            ? `Offer $${b.offerPrice.toLocaleString()}`
            : b.state === 'inspecting'
            ? 'Inspecting...'
            : 'Buyer';
        const tagKey = `${b.state}_${tagSub}`;
        const existing = buyerNpcRigs.get(b.uid);
        if (!existing) {
          const rig = buildProceduralNpc(b.uid, 'buyer', b.buyerName, tagSub);
          rig.root.position.set(b.position.x, 0, b.position.z);
          rig.root.rotation.y = b.rotationY;
          scene.add(rig.root);
          buyerNpcRigs.set(b.uid, { rig, tagKey });
        } else if (existing.tagKey !== tagKey) {
          const bg = b.state === 'angry_leaving' ? '#450a0a' : '#0f172a';
          const accent =
            b.state === 'angry_leaving'
              ? '#f87171'
              : b.state === 'offering'
              ? '#34d399'
              : '#38bdf8';
          updateNpcTagTexture(existing.rig, b.buyerName, tagSub, bg, accent);
          existing.tagKey = tagKey;
        }
      }

      // Auction Stage featured car
      const feat = auctionCarRef.current;
      if (feat) {
        if (!auctionRig || auctionRig.uid !== feat.uid) {
          if (auctionRig) {
            world.auctionStageCarAnchor.remove(auctionRig.rig.root);
          }
          const rig = buildProceduralCar(feat, isSoftwareGl);
          rig.root.position.set(0, 0, 0);
          rig.root.rotation.y = 0;
          world.auctionStageCarAnchor.add(rig.root);
          auctionRig = { uid: feat.uid, rig };
        }
      } else if (auctionRig) {
        world.auctionStageCarAnchor.remove(auctionRig.rig.root);
        auctionRig = null;
      }
    };

    syncSceneEntities();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      keys[e.code] = true;
      if (e.code === 'Space' && !drivingUidRef.current) {
        inputRef.current.jumpRequested = true;
      }
      if (e.code === 'KeyF') {
        callbacksRef.current.onQuickAction('sit');
      }
      if (e.code === 'KeyE') {
        callbacksRef.current.onQuickAction('interact');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lookPointerId: number | null = null;
    let lastLookX = 0;
    let lastLookY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== renderer.domElement) return;
      lookPointerId = e.pointerId;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === renderer.domElement) {
        playerStateRef.current.yaw -= e.movementX * 0.0024;
        playerStateRef.current.pitch = THREE.MathUtils.clamp(
          playerStateRef.current.pitch - e.movementY * 0.002,
          -1.15,
          1.15
        );
        return;
      }
      if (lookPointerId !== e.pointerId) return;
      const dx = e.clientX - lastLookX;
      const dy = e.clientY - lastLookY;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      playerStateRef.current.yaw -= dx * 0.0042;
      playerStateRef.current.pitch = THREE.MathUtils.clamp(
        playerStateRef.current.pitch - dy * 0.0034,
        -1.15,
        1.15
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      if (lookPointerId === e.pointerId) {
        lookPointerId = null;
      }
    };

    const canvasEl = renderer.domElement;
    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const resolveCollisions = (x: number, z: number, radius: number): { x: number; z: number; hitBoundary: boolean } => {
      let nx = x;
      let nz = z;
      let hitBoundary = false;

      for (let i = 0; i < world.colliders.length; i++) {
        const b = world.colliders[i];
        const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        }
      }

      const radial = Math.hypot(nx, nz);
      const maxAllowed = MAP_PLAYABLE_RADIUS - radius;
      if (radial > maxAllowed) {
        const scale = maxAllowed / radial;
        nx *= scale;
        nz *= scale;
        hitBoundary = true;
      }

      return { x: nx, z: nz, hitBoundary };
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let uiTimer = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      syncSceneEntities();

      world.washBrushes.forEach((b, idx) => {
        b.rotation.y += dt * (idx === 0 ? 4.2 : -4.2);
      });
      world.auctionStageCarAnchor.rotation.y += dt * 0.35;

      // Animate Car Owner NPCs (idle + look toward player when close)
      for (const [, ownerEntry] of ownerNpcRigs.entries()) {
        animateNpcRig(ownerEntry.rig, false, false, dt, elapsed, camera.position);
      }

      // Smoothly move & animate Showroom Buyer NPCs
      for (const b of buyerNpcsRef.current) {
        const entry = buyerNpcRigs.get(b.uid);
        if (!entry) continue;
        _npcTargetPos.set(b.position.x, 0, b.position.z);
        const distToTarget = entry.rig.root.position.distanceTo(_npcTargetPos);
        const isWalking = distToTarget > 0.08;
        entry.rig.root.position.lerp(_npcTargetPos, 1 - Math.exp(-8 * dt));

        // Smooth angle turn
        let angleDiff = b.rotationY - entry.rig.root.rotation.y;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        entry.rig.root.rotation.y += angleDiff * Math.min(1, dt * 8);

        animateNpcRig(
          entry.rig,
          isWalking,
          b.state === 'angry_leaving' && !isWalking,
          dt,
          elapsed,
          camera.position
        );
      }

      for (const { rig } of carRigs.values()) {
        if (rig.smokeGroup.visible) {
          rig.smokeGroup.children.forEach((puff, i) => {
            const cycle = (elapsed * 1.4 + i * 0.25) % 1;
            puff.position.y = cycle * 1.1;
            puff.scale.setScalar(0.7 + cycle * 0.9);
          });
        }
      }

      const activeCarUid = drivingUidRef.current;
      let hitBoundaryWarning = false;
      let currentSpeedKmh = 0;

      if (activeCarUid) {
        const carData = carsRef.current.find((c) => c.uid === activeCarUid);
        const rigEntry = carRigs.get(activeCarUid);
        if (carData && rigEntry) {
          const ds = driveStateRef.current;
          const kbGas =
            keys['KeyW'] ||
            keys['ArrowUp'] ||
            inputRef.current.gas ||
            inputRef.current.autoForward ||
            inputRef.current.moveY > 0.25;
          const kbBrake = keys['KeyS'] || keys['ArrowDown'] || inputRef.current.brake || inputRef.current.moveY < -0.25;
          const kbLeft = keys['KeyA'] || keys['ArrowLeft'];
          const kbRight = keys['KeyD'] || keys['ArrowRight'];

          const steerInput =
            (kbLeft ? 1 : 0) - (kbRight ? 1 : 0) + inputRef.current.steer;
          const clampedSteer = THREE.MathUtils.clamp(steerInput, -1, 1);

          const healthFactor = 1 - (carData.damageLevel / 100) * 0.45;
          const maxFwdSpeed = ((carData.brandDef.topSpeedKmh / 3.6) * 0.45) * healthFactor;
          const accel = (13 + Math.min(18, carData.brandDef.horsepower / 45)) * healthFactor;

          if (kbBrake) {
            if (ds.speed > 0.5) ds.speed -= 28 * dt;
            else ds.speed -= 11 * dt;
          } else if (kbGas) {
            ds.speed += accel * dt;
          } else {
            ds.speed = THREE.MathUtils.damp(ds.speed, 0, 2.2, dt);
          }

          ds.speed = THREE.MathUtils.clamp(ds.speed, -10, maxFwdSpeed);
          ds.steerAngle = THREE.MathUtils.damp(ds.steerAngle, clampedSteer * 0.48, 10, dt);

          if (Math.abs(ds.speed) > 0.25) {
            const dirSign = ds.speed >= 0 ? 1 : -1;
            const turnRate = ds.steerAngle * Math.min(1, Math.abs(ds.speed) / 6) * 2.15 * dirSign;
            carData.rotationY += turnRate * dt;
          }

          const fwdX = -Math.sin(carData.rotationY);
          const fwdZ = -Math.cos(carData.rotationY);
          const rightX = Math.cos(carData.rotationY);
          const rightZ = -Math.sin(carData.rotationY);

          const nextX = carData.position.x + fwdX * ds.speed * dt;
          const nextZ = carData.position.z + fwdZ * ds.speed * dt;

          const resolved = resolveCollisions(nextX, nextZ, 2.35);
          if (resolved.hitBoundary) {
            ds.speed *= 0.35;
            hitBoundaryWarning = true;
          }
          carData.position.x = resolved.x;
          carData.position.z = resolved.z;

          rigEntry.rig.root.position.set(carData.position.x, carData.position.y, carData.position.z);
          rigEntry.rig.root.rotation.y = carData.rotationY;
          rigEntry.rig.root.rotation.z = THREE.MathUtils.damp(
            rigEntry.rig.root.rotation.z,
            -ds.steerAngle * Math.min(1, Math.abs(ds.speed) / 18) * 0.08,
            8,
            dt
          );

          // Rotate 3D steering wheel inside cabin + front wheels + spin all 4 tires
          rigEntry.rig.steeringWheelGroup.rotation.z = ds.steerAngle * 2.4;
          ds.wheelSpin -= ds.speed * dt * 2.4;
          rigEntry.rig.wheelSteerGroups.forEach((wg) => {
            wg.rotation.y = ds.steerAngle;
          });
          rigEntry.rig.wheelSpinMeshes.forEach((wm) => {
            wm.rotation.x = ds.wheelSpin;
          });

          playerStateRef.current.x = carData.position.x;
          playerStateRef.current.z = carData.position.z;

          currentSpeedKmh = Math.abs(ds.speed) * 3.6 * 2.1;
          soundEngine.updateEngine(currentSpeedKmh, Boolean(kbGas && !kbBrake));

          if (driveCamModeRef.current === 'cockpit') {
            // Driver seat perspective looking past the rotating 3D steering wheel & through clear windshield
            _camTargetPos.set(
              carData.position.x - rightX * 0.36 - fwdX * 0.12,
              1.18,
              carData.position.z - rightZ * 0.36 - fwdZ * 0.12
            );
            _camLookAt.set(
              carData.position.x - rightX * 0.3 + fwdX * 18,
              1.05,
              carData.position.z - rightZ * 0.3 + fwdZ * 18
            );
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-22 * dt));
            camera.lookAt(_camLookAt);
          } else {
            const camDist = 6.6;
            const camHeight = 2.65;
            _camTargetPos.set(
              carData.position.x - fwdX * camDist,
              camHeight,
              carData.position.z - fwdZ * camDist
            );
            _camLookAt.set(
              carData.position.x + fwdX * 4,
              1.1,
              carData.position.z + fwdZ * 4
            );
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-9 * dt));
            camera.lookAt(_camLookAt);
          }
          const targetFov = 70 + Math.min(12, Math.abs(ds.speed) * 0.35);
          if (Math.abs(camera.fov - targetFov) > 0.1) {
            camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
            camera.updateProjectionMatrix();
          }
        }
      } else {
        const ps = playerStateRef.current;
        const kbFwd = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
        const kbStrafe = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);

        const moveFwd = THREE.MathUtils.clamp(kbFwd + inputRef.current.moveY, -1, 1);
        const moveStrafe = THREE.MathUtils.clamp(kbStrafe + inputRef.current.moveX, -1, 1);
        const isSprinting = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || inputRef.current.sprint);

        const speed = isSprinting ? 12.2 : 6.4;
        const sinY = Math.sin(ps.yaw);
        const cosY = Math.cos(ps.yaw);

        const dirX = -sinY * moveFwd + cosY * moveStrafe;
        const dirZ = -cosY * moveFwd - sinY * moveStrafe;
        const mag = Math.hypot(dirX, dirZ);

        if (mag > 0.05) {
          const normX = dirX / Math.max(1, mag);
          const normZ = dirZ / Math.max(1, mag);
          const nextX = ps.x + normX * speed * Math.min(1, mag) * dt;
          const nextZ = ps.z + normZ * speed * Math.min(1, mag) * dt;
          const resolved = resolveCollisions(nextX, nextZ, 0.75);
          ps.x = resolved.x;
          ps.z = resolved.z;
          hitBoundaryWarning = resolved.hitBoundary;

          if (ps.onGround) {
            ps.bobPhase += dt * (isSprinting ? 14 : 9.5);
            ps.footstepAcc += dt * (isSprinting ? 2.8 : 1.9);
            if (ps.footstepAcc >= 1) {
              ps.footstepAcc = 0;
              soundEngine.playFootstep(isSprinting);
            }
          }
        } else {
          ps.bobPhase = THREE.MathUtils.damp(ps.bobPhase, 0, 8, dt);
        }

        if (inputRef.current.jumpRequested && ps.onGround) {
          ps.vy = 7.2;
          ps.onGround = false;
          inputRef.current.jumpRequested = false;
          soundEngine.playJump();
        } else {
          inputRef.current.jumpRequested = false;
        }

        if (!ps.onGround) {
          ps.vy -= 19.5 * dt;
          ps.y += ps.vy * dt;
          if (ps.y <= 0) {
            ps.y = 0;
            ps.vy = 0;
            ps.onGround = true;
          }
        }

        const bobOffset = ps.onGround && mag > 0.1 ? Math.sin(ps.bobPhase) * 0.055 : 0;
        camera.position.set(ps.x, 1.68 + ps.y + bobOffset, ps.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = ps.yaw;
        camera.rotation.x = ps.pitch;
        camera.rotation.z = 0;

        const targetFov = isSprinting && mag > 0.2 ? 77 : 70;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
          camera.updateProjectionMatrix();
        }
      }

      uiTimer += dt;
      if (uiTimer >= 0.1) {
        uiTimer = 0;
        const ps = playerStateRef.current;

        if (activeCarUid) {
          const c = carsRef.current.find((item) => item.uid === activeCarUid);
          if (c) {
            callbacksRef.current.onCarPositionUpdate(c.uid, c.position.x, c.position.z, c.rotationY);
          }
        }

        callbacksRef.current.onTelemetryChange({
          x: ps.x,
          z: ps.z,
          yaw: ps.yaw,
          speedKmh: currentSpeedKmh,
          inMapBoundaryWarning: hitBoundaryWarning,
        });

        let foundPrompt: NearbyPrompt | null = null;
        let bestDist = Infinity;

        // Check Showroom Buyer NPCs first when walking
        if (!activeCarUid) {
          for (const b of buyerNpcsRef.current) {
            if (b.state !== 'offering' && b.state !== 'angry_leaving') continue;
            const dist = Math.hypot(ps.x - b.position.x, ps.z - b.position.z);
            if (dist <= 3.1 && dist < bestDist) {
              bestDist = dist;
              foundPrompt = {
                type: 'buyer_npc',
                title: `Buyer: ${b.buyerName}`,
                subtitle:
                  b.state === 'offering'
                    ? `Offering $${b.offerPrice.toLocaleString()} — Talk to negotiate!`
                    : b.comment,
                buyerNpcUid: b.uid,
                carUid: b.targetCarUid,
                canInspect: b.state === 'offering',
              };
            }
          }
        }

        for (const st of STATION_TRIGGERS) {
          const dist = Math.hypot(ps.x - st.x, ps.z - st.z);
          if (dist <= st.radius && dist < bestDist) {
            bestDist = dist;
            foundPrompt = {
              type: 'station',
              title: st.label,
              subtitle:
                st.id === 'repair'
                  ? 'Fix body damage & restore engine power'
                  : st.id === 'wash'
                  ? 'Foam wash & wax off dust/mud'
                  : st.id === 'auction'
                  ? 'Enter Luxury Car Auction Bidding'
                  : 'Manage Showroom Cars & Buyer Offers',
              stationType: st.id,
              canInspect: true,
            };
          }
        }

        if (!activeCarUid) {
          for (const c of carsRef.current) {
            const carDist = Math.hypot(ps.x - c.position.x, ps.z - c.position.z);
            const ownerCoords = getOwnerNpcCoords(c);
            const ownerDist =
              c.ownership !== 'player'
                ? Math.hypot(ps.x - ownerCoords.x, ps.z - ownerCoords.z)
                : Infinity;
            const dist = Math.min(carDist, ownerDist);

            if (dist <= 4.3 && dist < bestDist) {
              bestDist = dist;
              const isOwned = c.ownership === 'player';
              foundPrompt = {
                type: 'car',
                title: `${c.brandDef.brand} ${c.brandDef.model}`,
                subtitle: isOwned
                  ? `Your Car · Dirt ${Math.round(c.dirtLevel)}% · Damage ${Math.round(c.damageLevel)}%`
                  : `Owner: ${c.sellerName} · Asking $${c.askingPrice.toLocaleString()}`,
                carUid: c.uid,
                canEnterCar: isOwned,
                canInspect: true,
              };
            }
          }
        }

        callbacksRef.current.onNearbyChange(foundPrompt);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      soundEngine.stopEngine();

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);

      world.disposables.forEach((dItem) => dItem.dispose());
      envTex.dispose();
      renderer.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
    };
  }, [inputRef]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 h-full w-full cursor-grab active:cursor-grabbing"
    />
  );
};
