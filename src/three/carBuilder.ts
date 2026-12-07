import * as THREE from 'three';
import { BodyStyle, CarBrandDef, CarShapeVariant, WorldCarInstance } from '../types/game';
import { createCarFinishTexture, createContactShadowTexture } from './proceduralTextures';

let sharedContactShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTex() {
  if (!sharedContactShadowTex) {
    sharedContactShadowTex = createContactShadowTexture();
  }
  return sharedContactShadowTex;
}

export interface CarMeshRig {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  paintMaterial: THREE.MeshPhysicalMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
  frontBumper: THREE.Mesh;
  rearBumper: THREE.Mesh;
  hoodPanel: THREE.Mesh;
  leftHeadlight: THREE.Mesh;
  rightHeadlight: THREE.Mesh;
  steeringWheelGroup: THREE.Group;
  wheelSteerGroups: THREE.Group[];
  wheelSpinMeshes: THREE.Group[];
  badgePlane: THREE.Mesh;
  smokeGroup: THREE.Group;
  headlightSpots: boolean;
  uid: string;
}

interface BodyDimensions {
  length: number;
  width: number;
  wheelBase: number;
  wheelRadius: number;
  wheelWidth: number;
  groundClearance: number;
  profilePoints: [number, number][];
  cabinPoints: [number, number][];
  seatY: number;
  dashZ: number;
  hasRearSeats: boolean;
  hasSpoiler: boolean;
  hasTwinWing?: boolean;
  hasRoofRails: boolean;
  hasRearSpareTire?: boolean;
  isOpenTop?: boolean;
  hasTruckBed?: boolean;
}

export const REALISTIC_PAINT_PALETTE = [
  '#dc2626',
  '#1d4ed8',
  '#0f172a',
  '#f1f5f9',
  '#64748b',
  '#065f46',
  '#eab308',
  '#ea580c',
  '#7c2d12',
  '#0e7490',
  '#4c1d95',
  '#be123c',
  '#84cc16',
  '#cbd5e1',
];

export const RIM_COLOR_PALETTE = ['#d4d8df', '#334155', '#18181b', '#ca8a04'];

export function resolveCarShapeAndSize(brandDef: CarBrandDef): {
  variant: CarShapeVariant;
  scale: { x: number; y: number; z: number };
} {
  const id = brandDef.id;
  if (['fiat', 'smart', 'wuling', 'perodua', 'abarth'].includes(id)) {
    return {
      variant: 'micro',
      scale: id === 'wuling' ? { x: 0.88, y: 1.04, z: 0.82 } : { x: 0.92, y: 0.98, z: 0.88 },
    };
  }
  if (['caterham', 'morgan', 'mazda', 'mg', 'daihatsu'].includes(id)) {
    return {
      variant: 'roadster',
      scale: id === 'caterham' ? { x: 0.9, y: 0.86, z: 0.9 } : { x: 0.96, y: 0.92, z: 0.95 },
    };
  }
  if (['jeep', 'land-rover', 'ineos', 'suzuki', 'lada', 'baic', 'jetour', 'mahindra'].includes(id)) {
    const isCompact = id === 'suzuki' || id === 'lada';
    return {
      variant: 'offroad',
      scale: isCompact ? { x: 0.92, y: 1.02, z: 0.88 } : { x: 1.04, y: 1.08, z: 1.04 },
    };
  }
  if (['bugatti', 'koenigsegg', 'pagani', 'rimac', 'lamborghini'].includes(id)) {
    return {
      variant: 'hypercar',
      scale: { x: 1.06, y: 0.93, z: 1.04 },
    };
  }
  if (['audi', 'kia', 'zeekr', 'polestar', 'xpeng', 'byd', 'tesla'].includes(id)) {
    return {
      variant: 'fastback',
      scale: { x: 1.0, y: 0.98, z: 1.02 },
    };
  }

  const style: BodyStyle = brandDef.bodyStyle;
  switch (style) {
    case 'supercar':
      return { variant: 'supercar', scale: { x: 1.03, y: 0.94, z: 1.01 } };
    case 'coupe':
      return { variant: 'coupe', scale: { x: 0.99, y: 0.96, z: 0.98 } };
    case 'luxury':
      return {
        variant: 'luxury',
        scale: ['rolls-royce', 'maybach'].includes(id)
          ? { x: 1.05, y: 1.04, z: 1.1 }
          : { x: 1.02, y: 1.0, z: 1.04 },
      };
    case 'pickup':
      return {
        variant: 'pickup',
        scale: ['hummer', 'ram', 'gmc'].includes(id)
          ? { x: 1.08, y: 1.1, z: 1.08 }
          : { x: 1.0, y: 1.02, z: 1.0 },
      };
    case 'suv':
      return {
        variant: 'suv',
        scale: id === 'lincoln' ? { x: 1.06, y: 1.06, z: 1.08 } : { x: 1.0, y: 1.0, z: 1.0 },
      };
    case 'hatchback':
      return { variant: 'hatchback', scale: { x: 0.96, y: 0.98, z: 0.94 } };
    case 'sedan':
    default:
      return { variant: 'sedan', scale: { x: 0.99, y: 0.98, z: 1.0 } };
  }
}

function getBodyDimensions(variant: CarShapeVariant): BodyDimensions {
  switch (variant) {
    case 'micro':
      return {
        length: 3.45,
        width: 1.68,
        wheelBase: 1.02,
        wheelRadius: 0.3,
        wheelWidth: 0.2,
        groundClearance: 0.15,
        profilePoints: [
          [-1.7, 0.22],
          [-1.62, 0.68],
          [-1.08, 0.86],
          [-0.65, 1.44],
          [0.95, 1.44],
          [1.56, 0.96],
          [1.68, 0.34],
          [1.52, 0.18],
          [-1.52, 0.18],
        ],
        cabinPoints: [
          [-0.86, 0.87],
          [-0.58, 1.38],
          [0.88, 1.38],
          [1.42, 0.98],
        ],
        seatY: 0.52,
        dashZ: -0.68,
        hasRearSeats: true,
        hasSpoiler: false,
        hasRoofRails: false,
      };

    case 'roadster':
      return {
        length: 4.18,
        width: 1.84,
        wheelBase: 1.28,
        wheelRadius: 0.33,
        wheelWidth: 0.24,
        groundClearance: 0.14,
        profilePoints: [
          [-2.08, 0.2],
          [-2.0, 0.56],
          [-1.02, 0.78],
          [-0.45, 0.84],
          [0.85, 0.85],
          [1.92, 0.82],
          [2.05, 0.3],
          [1.86, 0.16],
          [-1.86, 0.16],
        ],
        cabinPoints: [
          [-0.85, 0.8],
          [-0.52, 1.15],
          [-0.36, 1.15],
          [-0.5, 0.8],
        ],
        seatY: 0.44,
        dashZ: -0.58,
        hasRearSeats: false,
        hasSpoiler: false,
        hasRoofRails: false,
        isOpenTop: true,
      };

    case 'hypercar':
      return {
        length: 4.7,
        width: 2.06,
        wheelBase: 1.44,
        wheelRadius: 0.37,
        wheelWidth: 0.3,
        groundClearance: 0.12,
        profilePoints: [
          [-2.35, 0.16],
          [-2.28, 0.44],
          [-1.62, 0.66],
          [-0.95, 0.82],
          [-0.3, 1.1],
          [0.42, 1.11],
          [1.58, 0.82],
          [2.26, 0.74],
          [2.34, 0.28],
          [2.12, 0.14],
          [-2.12, 0.14],
        ],
        cabinPoints: [
          [-1.02, 0.81],
          [-0.28, 1.08],
          [0.45, 1.08],
          [1.3, 0.82],
        ],
        seatY: 0.38,
        dashZ: -0.64,
        hasRearSeats: false,
        hasSpoiler: true,
        hasTwinWing: true,
        hasRoofRails: false,
      };

    case 'supercar':
      return {
        length: 4.55,
        width: 1.98,
        wheelBase: 1.38,
        wheelRadius: 0.36,
        wheelWidth: 0.28,
        groundClearance: 0.14,
        profilePoints: [
          [-2.25, 0.22],
          [-2.18, 0.52],
          [-1.55, 0.72],
          [-0.85, 0.88],
          [-0.35, 1.14],
          [0.45, 1.14],
          [1.45, 0.86],
          [2.15, 0.78],
          [2.25, 0.32],
          [2.05, 0.16],
          [-2.05, 0.16],
        ],
        cabinPoints: [
          [-0.95, 0.86],
          [-0.32, 1.12],
          [0.48, 1.11],
          [1.22, 0.86],
        ],
        seatY: 0.4,
        dashZ: -0.62,
        hasRearSeats: false,
        hasSpoiler: true,
        hasRoofRails: false,
      };

    case 'fastback':
      return {
        length: 4.82,
        width: 1.9,
        wheelBase: 1.46,
        wheelRadius: 0.35,
        wheelWidth: 0.25,
        groundClearance: 0.15,
        profilePoints: [
          [-2.38, 0.22],
          [-2.3, 0.64],
          [-1.24, 0.84],
          [-0.62, 1.32],
          [0.48, 1.32],
          [1.92, 0.92],
          [2.34, 0.82],
          [2.38, 0.32],
          [2.15, 0.17],
          [-2.15, 0.17],
        ],
        cabinPoints: [
          [-0.95, 0.86],
          [-0.55, 1.28],
          [0.45, 1.28],
          [1.68, 0.94],
        ],
        seatY: 0.46,
        dashZ: -0.68,
        hasRearSeats: true,
        hasSpoiler: true,
        hasRoofRails: false,
      };

    case 'coupe':
      return {
        length: 4.48,
        width: 1.88,
        wheelBase: 1.35,
        wheelRadius: 0.35,
        wheelWidth: 0.25,
        groundClearance: 0.16,
        profilePoints: [
          [-2.22, 0.24],
          [-2.14, 0.62],
          [-1.25, 0.82],
          [-0.65, 1.25],
          [0.45, 1.26],
          [1.48, 0.94],
          [2.16, 0.84],
          [2.22, 0.32],
          [2.0, 0.18],
          [-2.0, 0.18],
        ],
        cabinPoints: [
          [-0.82, 0.84],
          [-0.55, 1.22],
          [0.42, 1.23],
          [1.28, 0.94],
        ],
        seatY: 0.45,
        dashZ: -0.62,
        hasRearSeats: false,
        hasSpoiler: true,
        hasRoofRails: false,
      };

    case 'offroad':
      return {
        length: 4.55,
        width: 1.98,
        wheelBase: 1.38,
        wheelRadius: 0.43,
        wheelWidth: 0.3,
        groundClearance: 0.29,
        profilePoints: [
          [-2.22, 0.34],
          [-2.18, 1.02],
          [-1.15, 1.08],
          [-0.88, 1.76],
          [1.95, 1.76],
          [2.14, 1.02],
          [2.18, 0.38],
          [1.98, 0.29],
          [-1.98, 0.29],
        ],
        cabinPoints: [
          [-1.02, 1.1],
          [-0.82, 1.7],
          [1.82, 1.7],
          [1.94, 1.1],
        ],
        seatY: 0.72,
        dashZ: -0.78,
        hasRearSeats: true,
        hasSpoiler: false,
        hasRoofRails: true,
        hasRearSpareTire: true,
      };

    case 'suv':
      return {
        length: 4.68,
        width: 1.96,
        wheelBase: 1.42,
        wheelRadius: 0.41,
        wheelWidth: 0.28,
        groundClearance: 0.25,
        profilePoints: [
          [-2.3, 0.3],
          [-2.24, 0.92],
          [-1.25, 1.04],
          [-0.85, 1.66],
          [1.55, 1.65],
          [2.16, 1.45],
          [2.28, 0.88],
          [2.24, 0.35],
          [2.05, 0.26],
          [-2.05, 0.26],
        ],
        cabinPoints: [
          [-1.02, 1.05],
          [-0.78, 1.61],
          [1.48, 1.6],
          [2.02, 1.4],
          [1.95, 1.05],
        ],
        seatY: 0.68,
        dashZ: -0.74,
        hasRearSeats: true,
        hasSpoiler: false,
        hasRoofRails: true,
      };

    case 'pickup':
      return {
        length: 5.15,
        width: 2.02,
        wheelBase: 1.56,
        wheelRadius: 0.43,
        wheelWidth: 0.29,
        groundClearance: 0.28,
        profilePoints: [
          [-2.55, 0.34],
          [-2.48, 1.02],
          [-1.3, 1.12],
          [-0.9, 1.74],
          [0.48, 1.74],
          [0.54, 1.15],
          [2.48, 1.14],
          [2.54, 0.42],
          [2.3, 0.28],
          [-2.3, 0.28],
        ],
        cabinPoints: [
          [-1.08, 1.13],
          [-0.84, 1.69],
          [0.42, 1.69],
          [0.46, 1.14],
        ],
        seatY: 0.72,
        dashZ: -0.8,
        hasRearSeats: true,
        hasSpoiler: false,
        hasRoofRails: false,
        hasTruckBed: true,
      };

    case 'hatchback':
      return {
        length: 4.12,
        width: 1.8,
        wheelBase: 1.24,
        wheelRadius: 0.33,
        wheelWidth: 0.23,
        groundClearance: 0.16,
        profilePoints: [
          [-2.04, 0.22],
          [-1.96, 0.68],
          [-1.12, 0.86],
          [-0.62, 1.42],
          [1.22, 1.41],
          [1.94, 0.96],
          [2.04, 0.36],
          [1.86, 0.18],
          [-1.86, 0.18],
        ],
        cabinPoints: [
          [-0.85, 0.87],
          [-0.54, 1.37],
          [1.15, 1.36],
          [1.76, 0.98],
        ],
        seatY: 0.5,
        dashZ: -0.58,
        hasRearSeats: true,
        hasSpoiler: false,
        hasRoofRails: false,
      };

    case 'luxury':
      return {
        length: 5.08,
        width: 1.96,
        wheelBase: 1.56,
        wheelRadius: 0.37,
        wheelWidth: 0.26,
        groundClearance: 0.16,
        profilePoints: [
          [-2.52, 0.24],
          [-2.46, 0.78],
          [-1.25, 0.94],
          [-0.78, 1.44],
          [0.92, 1.44],
          [1.78, 1.02],
          [2.46, 0.9],
          [2.52, 0.34],
          [2.28, 0.18],
          [-2.28, 0.18],
        ],
        cabinPoints: [
          [-1.02, 0.95],
          [-0.72, 1.4],
          [0.86, 1.4],
          [1.58, 1.02],
        ],
        seatY: 0.48,
        dashZ: -0.74,
        hasRearSeats: true,
        hasSpoiler: false,
        hasRoofRails: false,
      };

    case 'sedan':
    default:
      return {
        length: 4.65,
        width: 1.86,
        wheelBase: 1.4,
        wheelRadius: 0.34,
        wheelWidth: 0.24,
        groundClearance: 0.16,
        profilePoints: [
          [-2.3, 0.24],
          [-2.22, 0.68],
          [-1.22, 0.86],
          [-0.72, 1.36],
          [0.72, 1.36],
          [1.52, 0.94],
          [2.22, 0.84],
          [2.28, 0.32],
          [2.05, 0.18],
          [-2.05, 0.18],
        ],
        cabinPoints: [
          [-0.95, 0.87],
          [-0.65, 1.32],
          [0.66, 1.32],
          [1.36, 0.94],
        ],
        seatY: 0.47,
        dashZ: -0.66,
        hasRearSeats: true,
        hasSpoiler: false,
        hasRoofRails: false,
      };
  }
}

function buildExtrudedProfile(points: [number, number][], width: number, bevel = 0.08): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.7,
    bevelSegments: 3,
    curveSegments: 8,
  });

  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createWheelAssembly(
  radius: number,
  width: number,
  caliperColor: string,
  rimColor: string
): THREE.Group {
  const wheelGroup = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.86,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.18,
    metalness: 0.92,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.85,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.4,
    metalness: 0.7,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: caliperColor,
    roughness: 0.32,
    metalness: 0.5,
  });

  // Outer rubber tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Dark inner barrel
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width * 1.01, 20);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, darkMetal);
  wheelGroup.add(barrel);

  // Metallic brake rotor disc
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width * 0.35, 20);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  wheelGroup.add(rotor);

  // Multi-spoke alloy wheel rim
  const spokeGeo = new THREE.BoxGeometry(width * 1.03, radius * 1.24, radius * 0.1);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    wheelGroup.add(spoke);
  }

  // Rim outer lip ring
  const lipGeo = new THREE.TorusGeometry(radius * 0.65, radius * 0.04, 8, 24);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, rimMat);
  lip.position.x = -width * 0.48;
  wheelGroup.add(lip);

  // Center hub cap
  const hubGeo = new THREE.CylinderGeometry(radius * 0.19, radius * 0.19, width * 1.06, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rimMat);
  wheelGroup.add(hub);

  // Performance brake caliper
  const calGeo = new THREE.BoxGeometry(width * 0.65, radius * 0.32, radius * 0.24);
  const cal = new THREE.Mesh(calGeo, caliperMat);
  cal.position.set(0, radius * 0.25, radius * 0.35);
  wheelGroup.add(cal);

  return wheelGroup;
}

function createLicensePlateTexture(brand: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 28, 64);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(brand.slice(0, 11).toUpperCase(), 142, 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildProceduralCar(car: WorldCarInstance, isSoftwareGl = false): CarMeshRig {
  const resolved = resolveCarShapeAndSize(car.brandDef);
  const variant = car.shapeVariant ?? resolved.variant;
  const scale = car.sizeScale ?? resolved.scale;
  const dims = getBodyDimensions(variant);

  const root = new THREE.Group();
  root.position.set(car.position.x, car.position.y, car.position.z);
  root.rotation.y = car.rotationY;

  const bodyScaleGroup = new THREE.Group();
  bodyScaleGroup.scale.set(scale.x, scale.y, scale.z);
  root.add(bodyScaleGroup);

  const seed = car.uid.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const finishTex = createCarFinishTexture(car.paintHex, car.dirtLevel, car.damageLevel, seed);

  const dirtNorm = car.dirtLevel / 100;
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    map: finishTex,
    roughness: 0.16 + dirtNorm * 0.7,
    metalness: 0.55 * (1 - dirtNorm * 0.65),
    clearcoat: Math.max(0.05, 1.0 - dirtNorm * 0.92),
    clearcoatRoughness: 0.08 + dirtNorm * 0.65,
  });

  // Real transparent automotive glass so interior seats, dashboard, and steering wheel are clearly visible!
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: dirtNorm > 0.55 ? 0x9b8c78 : 0xa5d8ff,
    roughness: 0.05 + dirtNorm * 0.45,
    metalness: 0.1,
    clearcoat: 1.0 - dirtNorm * 0.65,
    clearcoatRoughness: 0.04,
    ior: 1.5,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 + dirtNorm * 0.25 : 0.4 + dirtNorm * 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    roughness: 0.55 + dirtNorm * 0.3,
    metalness: 0.25,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18 + dirtNorm * 0.45,
    metalness: 0.92 - dirtNorm * 0.35,
  });

  // 1. Sculpted Lower Chassis / Outer Body
  // Lower the top of the body shell slightly below cabinPoints so the interior sits inside the glass greenhouse!
  const lowerProfile: [number, number][] = dims.profilePoints.map(([px, py]) => {
    // Keep hood/trunk heights, trim roof points down to beltline so cabin is hollow transparent glass!
    if (dims.isOpenTop) return [px, py];
    const maxBeltY =
      variant === 'offroad' || variant === 'suv' || variant === 'pickup' ? 1.12 : 0.92;
    return [px, Math.min(py, maxBeltY)];
  });

  const bodyGeo = buildExtrudedProfile(lowerProfile, dims.width, 0.08);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyScaleGroup.add(bodyMesh);

  // 2. Detailed Car Interior (Dashboard, Steering Wheel, Seats, Center Console) visible through the glass!
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.85 });
  const seatLeatherMat = new THREE.MeshStandardMaterial({
    color: car.brandDef.rarity === 'Exotic' || car.brandDef.rarity === 'Hypercar' ? 0x5c2018 : 0x262932,
    roughness: 0.72,
  });

  // Dashboard + illuminated instrument gauge cluster
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width * 0.76, 0.26, 0.34),
    interiorMat
  );
  dash.position.set(0, dims.seatY + 0.3, dims.dashZ);
  bodyScaleGroup.add(dash);

  const gaugeScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.11, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
    })
  );
  gaugeScreen.position.set(-dims.width * 0.2, dims.seatY + 0.38, dims.dashZ + 0.16);
  bodyScaleGroup.add(gaugeScreen);

  // Rotatable 3D Steering Wheel (left-hand drive)
  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(-dims.width * 0.2, dims.seatY + 0.36, dims.dashZ + 0.26);
  steeringWheelGroup.rotation.x = -0.35; // realistic column tilt toward driver

  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.022, 10, 24),
    interiorMat
  );
  const wheelHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12),
    chromeMat
  );
  wheelHub.rotation.x = Math.PI / 2;
  const wheelSpokeH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.02), chromeMat);
  const wheelSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.15, 0.02), chromeMat);
  wheelSpokeV.position.y = -0.07;
  steeringWheelGroup.add(wheelRim, wheelHub, wheelSpokeH, wheelSpokeV);
  bodyScaleGroup.add(steeringWheelGroup);

  // Center Console & Gear Shifter
  const consoleBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.22, 0.95),
    interiorMat
  );
  consoleBox.position.set(0, dims.seatY + 0.08, dims.dashZ + 0.56);
  bodyScaleGroup.add(consoleBox);

  const shifter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.015, 0.16, 8),
    chromeMat
  );
  shifter.position.set(0, dims.seatY + 0.24, dims.dashZ + 0.42);
  bodyScaleGroup.add(shifter);

  // Front Sculpted Seats + Headrests
  [-dims.width * 0.21, dims.width * 0.21].forEach((sx) => {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.44), seatLeatherMat);
    cushion.position.set(sx, dims.seatY + 0.04, dims.dashZ + 0.68);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.12), seatLeatherMat);
    backrest.position.set(sx, dims.seatY + 0.34, dims.dashZ + 0.88);
    backrest.rotation.x = -0.18;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.1), seatLeatherMat);
    headrest.position.set(sx, dims.seatY + 0.66, dims.dashZ + 0.93);
    bodyScaleGroup.add(cushion, backrest, headrest);
  });

  // Rear Bench Seats (for 4-seat vehicles)
  if (dims.hasRearSeats) {
    const rearBench = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.74, 0.14, 0.42),
      seatLeatherMat
    );
    rearBench.position.set(0, dims.seatY + 0.05, dims.dashZ + 1.48);
    const rearBack = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.72, 0.48, 0.12),
      seatLeatherMat
    );
    rearBack.position.set(0, dims.seatY + 0.32, dims.dashZ + 1.66);
    rearBack.rotation.x = -0.15;
    bodyScaleGroup.add(rearBench, rearBack);
  }

  // 3. Transparent Glass Greenhouse + Roof Cap + Window Pillars
  const cabinGeo = buildExtrudedProfile(dims.cabinPoints, dims.width * 0.82, 0.03);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMaterial);
  cabinMesh.renderOrder = 4;
  bodyScaleGroup.add(cabinMesh);

  if (!dims.isOpenTop) {
    // Solid painted roof cap over the glass cabin so the top isn't clear glass!
    const roofPts = dims.cabinPoints;
    const roofStartZ = roofPts[1][0];
    const roofEndZ = roofPts[2][0];
    const roofY = Math.max(roofPts[1][1], roofPts[2][1]);
    const roofLen = Math.max(0.6, Math.abs(roofEndZ - roofStartZ));
    const roofMidZ = (roofStartZ + roofEndZ) * 0.5;
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.84, 0.065, roofLen + 0.08),
      paintMaterial
    );
    roofCap.position.set(0, roofY + 0.015, roofMidZ);
    roofCap.castShadow = true;
    bodyScaleGroup.add(roofCap);

    // Front A-pillars & B-pillars framing side windows
    const pillarMat = trimMat;
    const frontBaseZ = roofPts[0][0];
    const frontBaseY = roofPts[0][1];
    const aLen = Math.hypot(roofStartZ - frontBaseZ, roofY - frontBaseY);
    const aAng = Math.atan2(roofY - frontBaseY, roofStartZ - frontBaseZ);
    [-dims.width * 0.41, dims.width * 0.41].forEach((px) => {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, aLen), pillarMat);
      aPillar.position.set(px, (frontBaseY + roofY) * 0.5, (frontBaseZ + roofStartZ) * 0.5);
      aPillar.rotation.x = -aAng;
      bodyScaleGroup.add(aPillar);

      // Center B-pillar
      const bPillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, roofY - frontBaseY, 0.09),
        pillarMat
      );
      bPillar.position.set(px, (frontBaseY + roofY) * 0.5, roofMidZ);
      bodyScaleGroup.add(bPillar);
    });
  } else {
    // Open-top roadster chrome roll hoops
    [-0.36, 0.36].forEach((sx) => {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.032, 8, 16, Math.PI),
        chromeMat
      );
      hoop.position.set(sx, dims.seatY + 0.62, dims.dashZ + 0.94);
      bodyScaleGroup.add(hoop);
    });
  }

  // Optional sport racing stripe
  if (car.stripeHex && ['supercar', 'hypercar', 'coupe', 'roadster'].includes(variant)) {
    const stripeMat = new THREE.MeshStandardMaterial({
      color: car.stripeHex,
      roughness: 0.3 + dirtNorm * 0.5,
      metalness: 0.4,
    });
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.025, dims.length * 0.65),
      stripeMat
    );
    stripe.position.set(0, 0.88, -dims.length * 0.08);
    bodyScaleGroup.add(stripe);
  }

  // 4. Hood panel accent
  const hoodGeo = new THREE.BoxGeometry(dims.width * 0.78, 0.05, dims.length * 0.24);
  const hoodPanel = new THREE.Mesh(hoodGeo, paintMaterial);
  const hoodY =
    variant === 'suv' || variant === 'offroad' || variant === 'pickup' ? 1.03 : 0.81;
  hoodPanel.position.set(0, hoodY, -dims.length * 0.29);
  bodyScaleGroup.add(hoodPanel);

  // 5. Door Handles & Side Rocker Skirts
  const skirtGeo = new THREE.BoxGeometry(dims.width * 1.01, 0.09, dims.length * 0.5);
  const skirt = new THREE.Mesh(skirtGeo, trimMat);
  skirt.position.set(0, dims.groundClearance + 0.05, 0);
  bodyScaleGroup.add(skirt);

  [-dims.width * 0.51, dims.width * 0.51].forEach((hx) => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.16), chromeMat);
    handle.position.set(hx, dims.seatY + 0.26, 0.12);
    bodyScaleGroup.add(handle);
  });

  // 6. Front & Rear Bumpers
  const frontBumperGeo = new THREE.BoxGeometry(dims.width * 0.98, 0.22, 0.18);
  const frontBumper = new THREE.Mesh(frontBumperGeo, trimMat);
  frontBumper.position.set(0, dims.groundClearance + 0.14, -dims.length * 0.48);
  frontBumper.castShadow = true;
  bodyScaleGroup.add(frontBumper);

  const rearBumperGeo = new THREE.BoxGeometry(dims.width * 0.98, 0.24, 0.18);
  const rearBumper = new THREE.Mesh(rearBumperGeo, trimMat);
  rearBumper.position.set(0, dims.groundClearance + 0.16, dims.length * 0.48);
  rearBumper.castShadow = true;
  bodyScaleGroup.add(rearBumper);

  // 7. Front Grille
  const grilleGeo = new THREE.BoxGeometry(dims.width * 0.56, 0.22, 0.06);
  const grille = new THREE.Mesh(grilleGeo, chromeMat);
  grille.position.set(0, dims.groundClearance + 0.34, -dims.length * 0.49);
  bodyScaleGroup.add(grille);

  // 8. Headlights & Taillights
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfff3d6,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  const hlGeo = new THREE.BoxGeometry(0.32, 0.11, 0.08);
  const leftHeadlight = new THREE.Mesh(hlGeo, hlMat);
  leftHeadlight.position.set(-dims.width * 0.35, dims.groundClearance + 0.38, -dims.length * 0.48);
  bodyScaleGroup.add(leftHeadlight);

  const rightHeadlight = new THREE.Mesh(hlGeo, hlMat.clone());
  rightHeadlight.position.set(dims.width * 0.35, dims.groundClearance + 0.38, -dims.length * 0.48);
  bodyScaleGroup.add(rightHeadlight);

  const tlGeo = new THREE.BoxGeometry(dims.width * 0.84, 0.09, 0.06);
  const taillight = new THREE.Mesh(tlGeo, tlMat);
  taillight.position.set(0, dims.groundClearance + 0.48, dims.length * 0.485);
  bodyScaleGroup.add(taillight);

  // 9. Side Mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.09, 0.12);
  const mirrorL = new THREE.Mesh(mirrorGeo, paintMaterial);
  mirrorL.position.set(-dims.width * 0.52, dims.groundClearance + 0.72, -dims.length * 0.14);
  bodyScaleGroup.add(mirrorL);
  const mirrorR = new THREE.Mesh(mirrorGeo, paintMaterial);
  mirrorR.position.set(dims.width * 0.52, dims.groundClearance + 0.72, -dims.length * 0.14);
  bodyScaleGroup.add(mirrorR);

  // 10. Exhausts
  const exGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10);
  exGeo.rotateX(Math.PI / 2);
  [-0.55, 0.55].forEach((side) => {
    const ex = new THREE.Mesh(exGeo, chromeMat);
    ex.position.set(side, dims.groundClearance + 0.08, dims.length * 0.5);
    bodyScaleGroup.add(ex);
  });

  // 11. Spoiler / Roof Rails / Rear Spare Tire / Truck Bed
  if (dims.hasSpoiler) {
    const wingGroup = new THREE.Group();
    const strutH = dims.hasTwinWing ? 0.28 : 0.18;
    const strutGeo = new THREE.BoxGeometry(0.06, strutH, 0.14);
    const sL = new THREE.Mesh(strutGeo, trimMat);
    sL.position.set(-dims.width * 0.32, 0.96, dims.length * 0.41);
    const sR = new THREE.Mesh(strutGeo, trimMat);
    sR.position.set(dims.width * 0.32, 0.96, dims.length * 0.41);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.94, 0.045, 0.26),
      new THREE.MeshStandardMaterial({ color: car.brandDef.accentColor, roughness: 0.3, metalness: 0.6 })
    );
    blade.position.set(0, dims.hasTwinWing ? 1.12 : 1.05, dims.length * 0.42);
    wingGroup.add(sL, sR, blade);
    if (dims.hasTwinWing) {
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.7, 0.12, 0.18), trimMat);
      diffuser.position.set(0, 0.22, dims.length * 0.49);
      wingGroup.add(diffuser);
    }
    bodyScaleGroup.add(wingGroup);
  }

  if (dims.hasRoofRails) {
    const railGeo = new THREE.BoxGeometry(0.06, 0.06, dims.length * 0.46);
    [-dims.width * 0.36, dims.width * 0.36].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, chromeMat);
      rail.position.set(rx, variant === 'offroad' ? 1.79 : 1.69, 0.28);
      bodyScaleGroup.add(rail);
    });
  }

  if (dims.hasRearSpareTire) {
    const spare = createWheelAssembly(
      dims.wheelRadius * 0.85,
      dims.wheelWidth * 0.9,
      '#111827',
      car.rimHex || '#334155'
    );
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, dims.groundClearance + 0.65, dims.length * 0.51);
    bodyScaleGroup.add(spare);
  }

  if (dims.hasTruckBed) {
    const bedLiner = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.82, 0.05, dims.length * 0.34),
      trimMat
    );
    bedLiner.position.set(0, 1.15, dims.length * 0.3);
    bodyScaleGroup.add(bedLiner);
  }

  // 12. License Plates
  const plateTex = createLicensePlateTexture(car.brandDef.brand);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 });
  const plateGeo = new THREE.PlaneGeometry(0.46, 0.12);
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(0, dims.groundClearance + 0.24, dims.length * 0.515);
  bodyScaleGroup.add(rearPlate);

  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0, dims.groundClearance + 0.18, -dims.length * 0.515);
  frontPlate.rotation.y = Math.PI;
  bodyScaleGroup.add(frontPlate);

  // 13. 4 Multi-part Wheels
  const wheelSteerGroups: THREE.Group[] = [];
  const wheelSpinMeshes: THREE.Group[] = [];
  const trackHalf = dims.width * 0.48;
  const caliperColor =
    car.brandDef.rarity === 'Hypercar' || car.brandDef.rarity === 'Exotic' ? '#ef4444' : '#f59e0b';
  const rimHex = car.rimHex || '#d4d8df';

  const wheelPositions: { x: number; z: number; isFront: boolean }[] = [
    { x: -trackHalf, z: -dims.wheelBase, isFront: true },
    { x: trackHalf, z: -dims.wheelBase, isFront: true },
    { x: -trackHalf, z: dims.wheelBase, isFront: false },
    { x: trackHalf, z: dims.wheelBase, isFront: false },
  ];

  wheelPositions.forEach((wp) => {
    const steerGroup = new THREE.Group();
    steerGroup.position.set(wp.x, dims.wheelRadius, wp.z);
    const wheelMesh = createWheelAssembly(dims.wheelRadius, dims.wheelWidth, caliperColor, rimHex);
    if (wp.x > 0) {
      wheelMesh.rotation.y = Math.PI;
    }
    steerGroup.add(wheelMesh);
    bodyScaleGroup.add(steerGroup);
    if (wp.isFront) wheelSteerGroups.push(steerGroup);
    wheelSpinMeshes.push(wheelMesh);
  });

  // 14. Soft radial contact shadow beneath car
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(dims.width * 1.45, dims.length * 1.25),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  bodyScaleGroup.add(shadowPlane);

  // 15. Engine smoke puffs
  const smokeGroup = new THREE.Group();
  smokeGroup.position.set(0, hoodY + 0.15, -dims.length * 0.32);
  const puffMat = new THREE.MeshBasicMaterial({
    color: 0x475569,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14 + i * 0.04, 8, 8), puffMat);
    puff.position.set((i % 2 === 0 ? 1 : -1) * 0.08, i * 0.22, 0);
    smokeGroup.add(puff);
  }
  bodyScaleGroup.add(smokeGroup);

  const rig: CarMeshRig = {
    root,
    bodyMesh,
    paintMaterial,
    glassMaterial,
    frontBumper,
    rearBumper,
    hoodPanel,
    leftHeadlight,
    rightHeadlight,
    steeringWheelGroup,
    wheelSteerGroups,
    wheelSpinMeshes,
    badgePlane: rearPlate,
    smokeGroup,
    headlightSpots: true,
    uid: car.uid,
  };

  applyCarConditionVisuals(rig, car);
  return rig;
}

export function applyCarConditionVisuals(rig: CarMeshRig, car: WorldCarInstance) {
  const dirtNorm = car.dirtLevel / 100;
  const dmgNorm = car.damageLevel / 100;

  const seed = car.uid.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const oldMap = rig.paintMaterial.map;
  rig.paintMaterial.map = createCarFinishTexture(car.paintHex, car.dirtLevel, car.damageLevel, seed);
  if (oldMap) oldMap.dispose();
  rig.paintMaterial.needsUpdate = true;

  rig.paintMaterial.roughness = 0.14 + dirtNorm * 0.72 + dmgNorm * 0.12;
  rig.paintMaterial.metalness = Math.max(0.15, 0.58 * (1 - dirtNorm * 0.68));
  rig.paintMaterial.clearcoat = Math.max(0.04, 1.0 - dirtNorm * 0.92 - dmgNorm * 0.3);
  rig.paintMaterial.clearcoatRoughness = 0.08 + dirtNorm * 0.65;

  // Transparent glass becomes slightly dusty when unwashed, crystal clear blue-tinted glass when clean
  rig.glassMaterial.color.setHex(dirtNorm > 0.5 ? 0x9b8c78 : 0xa5d8ff);
  rig.glassMaterial.roughness = 0.05 + dirtNorm * 0.45;
  rig.glassMaterial.clearcoat = 1.0 - dirtNorm * 0.7;
  rig.glassMaterial.opacity = 0.4 + dirtNorm * 0.26;

  rig.frontBumper.rotation.z = dmgNorm * 0.095;
  rig.frontBumper.rotation.y = dmgNorm * 0.06;
  rig.rearBumper.rotation.z = -dmgNorm * 0.07;
  rig.hoodPanel.rotation.x = dmgNorm > 0.2 ? -dmgNorm * 0.09 : 0;

  const leftMat = rig.leftHeadlight.material as THREE.MeshStandardMaterial;
  if (car.damageLevel > 45) {
    leftMat.emissiveIntensity = 0.05;
    rig.leftHeadlight.rotation.z = 0.18;
  } else {
    leftMat.emissiveIntensity = 0.75;
    rig.leftHeadlight.rotation.z = 0;
  }

  rig.smokeGroup.visible = car.damageLevel > 45;
}
