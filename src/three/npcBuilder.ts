import * as THREE from 'three';

export interface NpcMeshRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  statusTagMesh: THREE.Mesh;
  walkPhase: number;
}

const SKIN_TONES = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const JACKET_COLORS = [
  0x1e3a8a,
  0x991b1b,
  0x065f46,
  0x334155,
  0x92400e,
  0x4c1d95,
  0x0f172a,
  0xb45309,
];
const PANTS_COLORS = [0x1e293b, 0x27272a, 0x3f3f46, 0x3b2f2f, 0x1e3a5f];
const HAIR_COLORS = [0x1c1917, 0x451a03, 0x78350f, 0xd6d3d1, 0x292524];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function createNpcStatusTexture(
  label: string,
  subLabel: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(4, 4, 312, 88, 16);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, 312, 88, 16);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label.slice(0, 22), 160, 42);

  ctx.fillStyle = accentHex;
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(subLabel.slice(0, 24), 160, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildProceduralNpc(
  seedStr: string,
  role: 'owner' | 'buyer',
  initialLabel: string,
  initialSubLabel: string
): NpcMeshRig {
  const seed = hashSeed(seedStr);
  const skinColor = SKIN_TONES[seed % SKIN_TONES.length];
  const jacketColor =
    role === 'owner'
      ? JACKET_COLORS[(seed >> 3) % JACKET_COLORS.length]
      : JACKET_COLORS[((seed >> 3) + 2) % JACKET_COLORS.length];
  const pantsColor = PANTS_COLORS[(seed >> 5) % PANTS_COLORS.length];
  const hairColor = HAIR_COLORS[(seed >> 7) % HAIR_COLORS.length];

  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });

  // Torso (jacket + inner shirt collar)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.24), jacketMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  root.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.25), shirtMat);
  collar.position.set(0, 1.38, 0.01);
  root.add(collar);

  // Head + Hair + Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.28), hairMat);
  hairMesh.position.y = 0.13;
  headGroup.add(hairMesh);

  // Cap for some owners
  if (role === 'owner' && seed % 2 === 0) {
    const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.08, 0.29), jacketMat);
    capCrown.position.y = 0.16;
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.03, 0.14), jacketMat);
    capBrim.position.set(0, 0.12, 0.18);
    headGroup.add(capCrown, capBrim);
  }

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  [-0.055, 0.055].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.02), eyeMat);
    eye.position.set(ex, 0.02, 0.13);
    headGroup.add(eye);
  });

  root.add(headGroup);

  // Arms (pivoted at shoulder)
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.42, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.15), jacketMat);
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), skinMat);
    hand.position.y = -0.53;
    armPivot.add(sleeve, hand);
    root.add(armPivot);
    return armPivot;
  };
  const leftArm = makeArm(-0.31);
  const rightArm = makeArm(0.31);

  // Legs (pivoted at hip)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.84, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.74, 0.19), pantsMat);
    legMesh.position.y = -0.37;
    legMesh.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.26), shoeMat);
    shoe.position.set(0, -0.78, 0.03);
    legPivot.add(legMesh, shoe);
    root.add(legPivot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);

  // Floating overhead status nameplate (billboarded toward camera)
  const statusTex = createNpcStatusTexture(
    initialLabel,
    initialSubLabel,
    role === 'owner' ? '#0f172a' : '#1e293b',
    role === 'owner' ? '#f59e0b' : '#38bdf8'
  );
  const statusTagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.4),
    new THREE.MeshBasicMaterial({
      map: statusTex,
      transparent: true,
      depthWrite: false,
    })
  );
  statusTagMesh.position.set(0, 2.18, 0);
  root.add(statusTagMesh);

  return {
    root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head: headGroup,
    statusTagMesh,
    walkPhase: (seed % 100) * 0.06,
  };
}

export function updateNpcTagTexture(
  rig: NpcMeshRig,
  label: string,
  subLabel: string,
  bgHex: string,
  accentHex: string
) {
  const mat = rig.statusTagMesh.material as THREE.MeshBasicMaterial;
  const old = mat.map;
  mat.map = createNpcStatusTexture(label, subLabel, bgHex, accentHex);
  if (old) old.dispose();
  mat.needsUpdate = true;
}

const _npcTagWorldPos = new THREE.Vector3();

export function animateNpcRig(
  rig: NpcMeshRig,
  isWalking: boolean,
  shakingHead: boolean,
  dt: number,
  elapsed: number,
  cameraPos: THREE.Vector3
) {
  if (isWalking) {
    rig.walkPhase += dt * 9.5;
    const swing = Math.sin(rig.walkPhase) * 0.55;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.7;
    rig.rightArm.rotation.x = swing * 0.7;
    rig.head.rotation.y = 0;
  } else {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
    rig.leftArm.rotation.x = Math.sin(elapsed * 1.8 + rig.walkPhase) * 0.04;
    rig.rightArm.rotation.x = -Math.sin(elapsed * 1.8 + rig.walkPhase) * 0.04;
    if (shakingHead) {
      rig.head.rotation.y = Math.sin(elapsed * 14) * 0.35;
    } else {
      rig.head.rotation.y = Math.sin(elapsed * 0.9 + rig.walkPhase) * 0.16;
    }
  }

  // Keep status nameplate cleanly readable from camera
  rig.statusTagMesh.getWorldPosition(_npcTagWorldPos);
  rig.statusTagMesh.lookAt(cameraPos.x, _npcTagWorldPos.y, cameraPos.z);
}
