import * as THREE from 'three';
import { BoxCollider, MAP_PLAYABLE_RADIUS } from '../data/worldLayout';
import {
  createAsphaltTexture,
  createCobbleTexture,
  createGrassTexture,
  createShowroomTileTexture,
  createSignTexture,
  createWorkshopFloorTexture,
} from './proceduralTextures';

export interface WorldBuildResult {
  colliders: BoxCollider[];
  auctionStageCarAnchor: THREE.Group;
  washBrushes: THREE.Mesh[];
  disposables: { dispose: () => void }[];
}

export function buildRealisticWorld(scene: THREE.Scene, anisotropy: number): WorldBuildResult {
  const colliders: BoxCollider[] = [];
  const washBrushes: THREE.Mesh[] = [];
  const disposables: { dispose: () => void }[] = [];

  const register = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const addBoxCollider = (cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
  };

  // =========================================================================
  // 1. EXPANSIVE VALLEY TERRAIN + PERIMETER MOUNTAINS (1060m x 1060m)
  // =========================================================================
  const terrainGeo = register(new THREE.PlaneGeometry(1060, 1060, 110, 110));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist > MAP_PLAYABLE_RADIUS + 6) {
      const t = Math.min(1, (dist - (MAP_PLAYABLE_RADIUS + 6)) / 150);
      const ridge =
        Math.sin(x * 0.032) * Math.cos(z * 0.032) * 10 +
        Math.sin(x * 0.07 + z * 0.05) * 5;
      const h = t * t * 38 + Math.max(0, ridge * t);
      posAttr.setY(i, h);
    }
  }
  terrainGeo.computeVertexNormals();

  const grassTex = register(createGrassTexture(anisotropy));
  grassTex.repeat.set(78, 78);
  const terrainMat = register(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // =========================================================================
  // 2. MULTI-LANE HIGHWAY & ROAD NETWORK (MANY INTERCONNECTED ROADS)
  // =========================================================================
  const asphaltLong = register(createAsphaltTexture(anisotropy, true));
  asphaltLong.repeat.set(1, 34);
  const asphaltMed = register(createAsphaltTexture(anisotropy, true));
  asphaltMed.repeat.set(1, 24);

  const roadMatLong = register(
    new THREE.MeshStandardMaterial({ map: asphaltLong, roughness: 0.82, metalness: 0.05 })
  );
  const roadMatMed = register(
    new THREE.MeshStandardMaterial({ map: asphaltMed, roughness: 0.82, metalness: 0.05 })
  );
  const plainAsphaltMat = register(
    new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.85, metalness: 0.05 })
  );

  const addRoad = (cx: number, cz: number, width: number, length: number, vertical: boolean, y = 0.022) => {
    const road = new THREE.Mesh(
      register(new THREE.PlaneGeometry(width, length)),
      length > 220 ? roadMatLong : roadMatMed
    );
    road.rotation.x = -Math.PI / 2;
    if (!vertical) road.rotation.z = Math.PI / 2;
    road.position.set(cx, y, cz);
    road.receiveShadow = true;
    scene.add(road);
  };

  // Main Central Cross Highways
  addRoad(0, -15, 12, 340, true, 0.024); // North-South Grand Highway
  addRoad(0, -10, 12, 340, false, 0.026); // East-West Crosstown Avenue

  // Southern Service Boulevard (Repair <-> Showroom <-> Car Wash <-> Pinecrest)
  addRoad(0, 38, 10, 296, false, 0.023);

  // Northern Parkway (Willow Creek <-> Auction <-> Northeast)
  addRoad(0, -96, 10, 296, false, 0.023);

  // Outer Perimeter Ring Highway (4 highways around the valley!)
  addRoad(-148, -10, 11, 296, true, 0.022); // West Ring Road
  addRoad(148, -10, 11, 296, true, 0.022); // East Ring Road
  addRoad(0, -154, 11, 306, false, 0.025); // North Ring Road
  addRoad(0, 134, 11, 306, false, 0.025); // South Ring Road

  // Connector Spurs for Repair & Wash bays, Auction, & Villages
  [-48, 48].forEach((cx) => {
    const spur = new THREE.Mesh(register(new THREE.PlaneGeometry(9.5, 22)), plainAsphaltMat);
    spur.rotation.x = -Math.PI / 2;
    spur.position.set(cx, 0.025, 48);
    spur.receiveShadow = true;
    scene.add(spur);
  });

  // Village Connector Country Lanes
  addRoad(118, 86, 8, 96, true, 0.021); // East Ring <-> Pinecrest Hamlet
  addRoad(-112, -52, 8, 88, true, 0.021); // Market <-> Willow Creek Village

  // =========================================================================
  // 3. PERIMETER HIGHWAY GUARDRAILS & DENSE FOREST TREES
  // =========================================================================
  const railPostMat = register(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 }));
  const railBeamMat = register(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.3 }));
  const guardSegments = 76;
  const guardRadius = MAP_PLAYABLE_RADIUS + 2.5;
  for (let i = 0; i < guardSegments; i++) {
    const a1 = (i / guardSegments) * Math.PI * 2;
    const a2 = ((i + 1) / guardSegments) * Math.PI * 2;
    const x1 = Math.cos(a1) * guardRadius;
    const z1 = Math.sin(a1) * guardRadius;
    const x2 = Math.cos(a2) * guardRadius;
    const z2 = Math.sin(a2) * guardRadius;

    const post = new THREE.Mesh(register(new THREE.CylinderGeometry(0.11, 0.11, 1.05, 6)), railPostMat);
    post.position.set(x1, 0.52, z1);
    scene.add(post);

    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const segLen = Math.hypot(x2 - x1, z2 - z1);
    const beam = new THREE.Mesh(register(new THREE.BoxGeometry(0.14, 0.26, segLen + 0.2)), railBeamMat);
    beam.position.set(midX, 0.76, midZ);
    beam.lookAt(x2, 0.76, z2);
    scene.add(beam);
  }

  // Instanced Pine & Countryside Trees (420 trees!)
  const treeCount = 420;
  const trunkGeo = register(new THREE.CylinderGeometry(0.25, 0.4, 3.0, 7));
  trunkGeo.translate(0, 1.5, 0);
  const trunkMat = register(new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 }));
  const crownGeo = register(new THREE.ConeGeometry(2.3, 6.4, 8));
  crownGeo.translate(0, 5.4, 0);
  const crownMat = register(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunkInst.castShadow = true;
  crownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const treeColor = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 7) * 0.08;
    const isOuter = i < 340;
    const radius = isOuter
      ? MAP_PLAYABLE_RADIUS + 8 + (i % 14) * 11
      : 55 + ((i * 23) % 130);
    let tx = Math.cos(angle) * radius;
    let tz = Math.sin(angle) * radius;
    if (!isOuter) {
      // Keep interior grove trees off paved roads
      if (Math.abs(tx) < 22 || Math.abs(tz + 10) < 22 || Math.abs(tz - 38) < 18 || Math.abs(tz + 96) < 18) {
        tx = Math.cos(angle) * (MAP_PLAYABLE_RADIUS + 14);
        tz = Math.sin(angle) * (MAP_PLAYABLE_RADIUS + 14);
      }
    }
    const s = 0.85 + ((i * 37) % 36) / 100;
    dummy.position.set(tx, 0, tz);
    dummy.scale.set(s, s * (0.92 + (i % 5) * 0.08), s);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    crownInst.setMatrixAt(i, dummy.matrix);
    treeColor.setHSL(0.28 + ((i % 7) - 3) * 0.015, 0.45, 0.24 + (i % 4) * 0.04);
    crownInst.setColorAt(i, treeColor);
  }
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  scene.add(trunkInst, crownInst);

  // =========================================================================
  // HELPER: PROCEDURAL VILLAGE COTTAGE / BARN / TOWN BUILDING BUILDERS
  // =========================================================================
  const cottageWalls = [0xe7dcc8, 0xd6d3d1, 0xf3e8d2, 0xcbd5e1];
  const roofColors = [0x991b1b, 0x7c2d12, 0x334155, 0x1e3a5f];
  const barnWoodMat = register(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
  const windowGlowMat = register(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.35 })
  );

  const addVillageBuilding = (
    x: number,
    z: number,
    rotY: number,
    style: 'cottage' | 'barn' | 'store' | 'clocktower',
    idx: number
  ) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;

    if (style === 'clocktower') {
      const stoneMat = register(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 }));
      const base = new THREE.Mesh(register(new THREE.BoxGeometry(6.5, 11.5, 6.5)), stoneMat);
      base.position.y = 5.75;
      base.castShadow = true;
      base.receiveShadow = true;
      const spire = new THREE.Mesh(
        register(new THREE.ConeGeometry(4.8, 6.2, 4)),
        register(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }))
      );
      spire.position.y = 14.6;
      spire.rotation.y = Math.PI / 4;
      const clockFace = new THREE.Mesh(
        register(new THREE.CircleGeometry(1.1, 16)),
        windowGlowMat
      );
      clockFace.position.set(0, 9.2, 3.28);
      grp.add(base, spire, clockFace);
      scene.add(grp);
      addBoxCollider(x, z, 6.8, 6.8);
      return;
    }

    const w = style === 'barn' ? 8.2 : style === 'store' ? 9.4 : 7.0;
    const h = style === 'store' ? 5.2 : 4.2;
    const d = style === 'barn' ? 7.4 : 6.2;

    const wallMat = register(
      new THREE.MeshStandardMaterial({
        color: style === 'barn' ? 0x78350f : cottageWalls[idx % cottageWalls.length],
        roughness: 0.85,
      })
    );
    const roofMat = register(
      new THREE.MeshStandardMaterial({
        color: roofColors[idx % roofColors.length],
        roughness: 0.72,
      })
    );

    const base = new THREE.Mesh(register(new THREE.BoxGeometry(w, h, d)), wallMat);
    base.position.y = h / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    if (style === 'store') {
      const flatRoof = new THREE.Mesh(register(new THREE.BoxGeometry(w + 0.5, 0.5, d + 0.5)), roofMat);
      flatRoof.position.y = h + 0.25;
      const awning = new THREE.Mesh(register(new THREE.BoxGeometry(w * 0.9, 0.25, 2.2)), roofMat);
      awning.position.set(0, 3.1, d / 2 + 1.0);
      grp.add(flatRoof, awning);
    } else {
      const roof = new THREE.Mesh(
        register(new THREE.ConeGeometry(Math.max(w, d) * 0.76, 3.1, 4)),
        roofMat
      );
      roof.position.y = h + 1.5;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      grp.add(roof);
    }

    // Door & glowing windows
    const door = new THREE.Mesh(register(new THREE.BoxGeometry(1.4, 2.4, 0.2)), barnWoodMat);
    door.position.set(0, 1.2, d / 2 + 0.05);
    grp.add(door);

    [-w * 0.28, w * 0.28].forEach((wx) => {
      const win = new THREE.Mesh(register(new THREE.BoxGeometry(1.1, 1.1, 0.2)), windowGlowMat);
      win.position.set(wx, h * 0.58, d / 2 + 0.05);
      grp.add(win);
    });

    scene.add(grp);
    addBoxCollider(x, z, w + 0.4, d + 0.4);
  };

  // =========================================================================
  // ZONE 1: MY CAR SHOWROOM (0, 0, 24) + SURROUNDING TOWN BUILDINGS
  // =========================================================================
  const showroomTex = register(createShowroomTileTexture(anisotropy));
  const showroomPad = new THREE.Mesh(
    register(new THREE.BoxGeometry(30, 0.14, 24)),
    register(new THREE.MeshStandardMaterial({ map: showroomTex, roughness: 0.25, metalness: 0.15 }))
  );
  showroomPad.position.set(0, 0.07, 19);
  showroomPad.receiveShadow = true;
  scene.add(showroomPad);

  const bayLineMat = register(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  [-14, -7, 0, 7, 14].forEach((bx) => {
    const line = new THREE.Mesh(register(new THREE.PlaneGeometry(0.18, 6.2)), bayLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(bx, 0.155, 14);
    scene.add(line);
  });

  const wallMat = register(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.35 }));
  const glassWallMat = register(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45,
      clearcoat: 1.0,
    })
  );
  const roofAccentMat = register(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.5 }));

  const srBack = new THREE.Mesh(register(new THREE.BoxGeometry(26, 6.2, 1.2)), wallMat);
  srBack.position.set(0, 3.1, 31.5);
  srBack.castShadow = true;
  scene.add(srBack);
  addBoxCollider(0, 31.5, 26, 1.5);

  const srGlassLeft = new THREE.Mesh(register(new THREE.BoxGeometry(0.4, 5.5, 9)), glassWallMat);
  srGlassLeft.position.set(-12.8, 2.75, 27);
  scene.add(srGlassLeft);
  addBoxCollider(-12.8, 27, 0.8, 9);

  const srGlassRight = new THREE.Mesh(register(new THREE.BoxGeometry(0.4, 5.5, 9)), glassWallMat);
  srGlassRight.position.set(12.8, 2.75, 27);
  scene.add(srGlassRight);
  addBoxCollider(12.8, 27, 0.8, 9);

  const srRoof = new THREE.Mesh(register(new THREE.BoxGeometry(27.5, 0.65, 12)), wallMat);
  srRoof.position.set(0, 6.1, 26.5);
  srRoof.castShadow = true;
  scene.add(srRoof);

  const srTrim = new THREE.Mesh(register(new THREE.BoxGeometry(27.8, 0.3, 12.3)), roofAccentMat);
  srTrim.position.set(0, 6.48, 26.5);
  scene.add(srTrim);

  const desk = new THREE.Mesh(
    register(new THREE.BoxGeometry(4.2, 1.15, 1.4)),
    register(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }))
  );
  desk.position.set(0, 0.65, 25.2);
  desk.castShadow = true;
  scene.add(desk);
  addBoxCollider(0, 25.2, 4.2, 1.4);

  const srSign = new THREE.Mesh(
    register(new THREE.BoxGeometry(11, 2.6, 0.4)),
    register(
      new THREE.MeshStandardMaterial({
        map: register(createSignTexture('MY SHOWROOM', 'BUY · RESTORE · SELL', '#0f172a', '#3b82f6')),
        roughness: 0.35,
      })
    )
  );
  srSign.position.set(0, 7.9, 20.8);
  scene.add(srSign);

  // Neighboring Town Commercial Buildings & Gas Station
  const addTownBuilding = (x: number, z: number, w: number, h: number, d: number, color: number) => {
    const bldg = new THREE.Mesh(
      register(new THREE.BoxGeometry(w, h, d)),
      register(new THREE.MeshStandardMaterial({ color, roughness: 0.6 }))
    );
    bldg.position.set(x, h / 2, z);
    bldg.castShadow = true;
    bldg.receiveShadow = true;
    scene.add(bldg);
    // Window bands
    for (let fy = 2.5; fy < h - 1; fy += 3.2) {
      const band = new THREE.Mesh(register(new THREE.BoxGeometry(w + 0.15, 1.1, d + 0.15)), windowGlowMat);
      band.position.set(x, fy, z);
      scene.add(band);
    }
    addBoxCollider(x, z, w + 0.5, d + 0.5);
  };

  addTownBuilding(-26, 22, 11, 10, 12, 0x334155);
  addTownBuilding(26, 22, 11, 13, 12, 0x475569);
  addTownBuilding(-26, -34, 13, 9, 10, 0x1e293b);

  // Highway Fuel Station Canopy at (28, 0, -28)
  const fuelRoof = new THREE.Mesh(
    register(new THREE.BoxGeometry(15, 0.7, 9)),
    register(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35 }))
  );
  fuelRoof.position.set(28, 4.8, -28);
  fuelRoof.castShadow = true;
  scene.add(fuelRoof);
  [23, 33].forEach((px) => {
    const col = new THREE.Mesh(register(new THREE.CylinderGeometry(0.28, 0.28, 4.8, 10)), railBeamMat);
    col.position.set(px, 2.4, -28);
    scene.add(col);
    addBoxCollider(px, -28, 0.9, 0.9);
  });

  // =========================================================================
  // ZONE 2: USED CAR MARKET (-88, 0, -10)
  // =========================================================================
  const marketLot = new THREE.Mesh(register(new THREE.BoxGeometry(46, 0.1, 44)), plainAsphaltMat);
  marketLot.position.set(-88, 0.05, -10);
  marketLot.receiveShadow = true;
  scene.add(marketLot);

  const canopyColors = [0xea580c, 0xd97706, 0x2563eb, 0x059669, 0x7c3aed];
  for (let i = 0; i < 5; i++) {
    const cx = -104 + i * 8.2;
    const poleMat = register(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 }));
    [-1, 1].forEach((px) => {
      const pole = new THREE.Mesh(register(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8)), poleMat);
      pole.position.set(cx + px * 2.2, 1.6, -30);
      scene.add(pole);
    });
    const canopy = new THREE.Mesh(
      register(new THREE.BoxGeometry(5.6, 0.2, 3.6)),
      register(new THREE.MeshStandardMaterial({ color: canopyColors[i], roughness: 0.7 }))
    );
    canopy.position.set(cx, 3.3, -30);
    canopy.castShadow = true;
    scene.add(canopy);
    addBoxCollider(cx, -30, 5.2, 3.2);
  }

  const mGatePillarL = new THREE.Mesh(register(new THREE.BoxGeometry(0.8, 6.2, 0.8)), wallMat);
  mGatePillarL.position.set(-64, 3.1, -16);
  const mGatePillarR = new THREE.Mesh(register(new THREE.BoxGeometry(0.8, 6.2, 0.8)), wallMat);
  mGatePillarR.position.set(-64, 3.1, -4);
  scene.add(mGatePillarL, mGatePillarR);
  addBoxCollider(-64, -16, 1, 1);
  addBoxCollider(-64, -4, 1, 1);

  const marketSign = new THREE.Mesh(
    register(new THREE.BoxGeometry(13, 2.5, 0.45)),
    register(
      new THREE.MeshStandardMaterial({
        map: register(createSignTexture('CAR MARKET', '95 GLOBAL BRANDS · BARGAIN', '#1e293b', '#f59e0b')),
        roughness: 0.4,
      })
    )
  );
  marketSign.position.set(-64, 6.5, -10);
  marketSign.rotation.y = Math.PI / 2;
  scene.add(marketSign);

  // =========================================================================
  // ZONE 3: THREE EXPANDED VILLAGES (OAKWOOD, WILLOW CREEK, PINECREST)
  // =========================================================================
  const cobbleTex = register(createCobbleTexture(anisotropy));
  const addVillagePlaza = (vx: number, vz: number, r: number) => {
    const plaza = new THREE.Mesh(
      register(new THREE.CylinderGeometry(r, r, 0.1, 32)),
      register(new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.88 }))
    );
    plaza.position.set(vx, 0.05, vz);
    plaza.receiveShadow = true;
    scene.add(plaza);
  };

  // 3A. Oakwood Village (East: x = 92, z = -15)
  addVillagePlaza(94, -13, 32);
  addVillageBuilding(74, -40, 0.3, 'cottage', 0);
  addVillageBuilding(94, -42, 0.0, 'clocktower', 1);
  addVillageBuilding(114, -40, -0.3, 'barn', 2);
  addVillageBuilding(124, -18, -1.5, 'cottage', 3);
  addVillageBuilding(122, 6, -2.0, 'store', 4);
  addVillageBuilding(96, 18, Math.PI, 'cottage', 5);
  addVillageBuilding(74, 16, 2.6, 'barn', 6);
  addVillageBuilding(124, -2, -1.6, 'cottage', 7);

  const villageSign = new THREE.Mesh(
    register(new THREE.BoxGeometry(11, 2.2, 0.45)),
    register(
      new THREE.MeshStandardMaterial({
        map: register(createSignTexture('OAKWOOD VILLAGE', 'RARE FINDS · LOCAL OWNERS', '#14532d', '#34d399')),
        roughness: 0.45,
      })
    )
  );
  villageSign.position.set(62, 5.2, -10);
  villageSign.rotation.y = -Math.PI / 2;
  scene.add(villageSign);
  const vPostL = new THREE.Mesh(register(new THREE.CylinderGeometry(0.22, 0.25, 5.5, 8)), barnWoodMat);
  vPostL.position.set(62, 2.75, -15.2);
  const vPostR = new THREE.Mesh(register(new THREE.CylinderGeometry(0.22, 0.25, 5.5, 8)), barnWoodMat);
  vPostR.position.set(62, 2.75, -4.8);
  scene.add(vPostL, vPostR);

  // 3B. Willow Creek Village (North-West: x = -112, z = -102)
  addVillagePlaza(-112, -105, 24);
  addVillageBuilding(-96, -124, 0.2, 'cottage', 2);
  addVillageBuilding(-114, -126, 0.0, 'store', 3);
  addVillageBuilding(-132, -118, 0.9, 'barn', 4);
  addVillageBuilding(-134, -96, 1.5, 'cottage', 5);
  addVillageBuilding(-94, -84, 2.9, 'cottage', 6);
  addVillageBuilding(-116, -82, Math.PI, 'barn', 7);

  // 3C. Pinecrest Village (South-East: x = 118, z = 104)
  addVillagePlaza(118, 104, 24);
  addVillageBuilding(102, 86, 0.3, 'cottage', 1);
  addVillageBuilding(124, 84, -0.2, 'clocktower', 2);
  addVillageBuilding(136, 102, -1.5, 'barn', 3);
  addVillageBuilding(134, 122, -2.4, 'cottage', 4);
  addVillageBuilding(102, 122, 2.8, 'store', 5);

  // =========================================================================
  // ZONE 4: GRAND LUXURY AUCTION (0, 0, -118)
  // =========================================================================
  const marbleMat = register(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.1 }));
  const goldMat = register(new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 0.88 }));
  const darkObsidian = register(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.4 }));

  const aucPlaza = new THREE.Mesh(register(new THREE.BoxGeometry(36, 0.18, 30)), marbleMat);
  aucPlaza.position.set(0, 0.09, -118);
  aucPlaza.receiveShadow = true;
  scene.add(aucPlaza);

  [-14, -7, 7, 14].forEach((cx) => {
    const colFront = new THREE.Mesh(register(new THREE.CylinderGeometry(0.45, 0.52, 7.5, 14)), marbleMat);
    colFront.position.set(cx, 3.75, -105);
    colFront.castShadow = true;
    scene.add(colFront);
    addBoxCollider(cx, -105, 1.2, 1.2);
  });

  const aucBack = new THREE.Mesh(register(new THREE.BoxGeometry(32, 7.6, 1.4)), darkObsidian);
  aucBack.position.set(0, 3.8, -131);
  aucBack.castShadow = true;
  scene.add(aucBack);
  addBoxCollider(0, -131, 32, 1.6);

  const aucRoof = new THREE.Mesh(register(new THREE.BoxGeometry(34, 0.8, 28)), darkObsidian);
  aucRoof.position.set(0, 7.9, -118);
  aucRoof.castShadow = true;
  scene.add(aucRoof);

  const aucGoldTrim = new THREE.Mesh(register(new THREE.BoxGeometry(34.3, 0.32, 28.3)), goldMat);
  aucGoldTrim.position.set(0, 8.4, -118);
  scene.add(aucGoldTrim);

  const aucSign = new THREE.Mesh(
    register(new THREE.BoxGeometry(13, 2.5, 0.45)),
    register(
      new THREE.MeshStandardMaterial({
        map: register(createSignTexture('GRAND AUCTION', 'EXOTIC & HYPERCAR SALES', '#0f172a', '#eab308')),
        roughness: 0.3,
      })
    )
  );
  aucSign.position.set(0, 9.8, -104.2);
  scene.add(aucSign);

  const stageBase = new THREE.Mesh(register(new THREE.CylinderGeometry(4.6, 4.9, 0.42, 32)), darkObsidian);
  stageBase.position.set(0, 0.25, -118);
  stageBase.receiveShadow = true;
  scene.add(stageBase);

  const stageRing = new THREE.Mesh(register(new THREE.CylinderGeometry(4.7, 4.7, 0.08, 32)), goldMat);
  stageRing.position.set(0, 0.46, -118);
  scene.add(stageRing);

  const auctionStageCarAnchor = new THREE.Group();
  auctionStageCarAnchor.position.set(0, 0.5, -118);
  scene.add(auctionStageCarAnchor);

  // =========================================================================
  // ZONE 5: APEX DAMAGE FIX SHOP (-48, 0, 52)
  // =========================================================================
  const repairFloorTex = register(createWorkshopFloorTexture(anisotropy, '#ef4444'));
  const repairPad = new THREE.Mesh(
    register(new THREE.BoxGeometry(14, 0.12, 14)),
    register(new THREE.MeshStandardMaterial({ map: repairFloorTex, roughness: 0.65 }))
  );
  repairPad.position.set(-48, 0.06, 52);
  repairPad.receiveShadow = true;
  scene.add(repairPad);

  const garageSteel = register(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.45 }));
  const redTrim = register(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));

  const repWallL = new THREE.Mesh(register(new THREE.BoxGeometry(0.6, 4.8, 13)), garageSteel);
  repWallL.position.set(-54.8, 2.4, 52);
  repWallL.castShadow = true;
  const repWallR = new THREE.Mesh(register(new THREE.BoxGeometry(0.6, 4.8, 13)), garageSteel);
  repWallR.position.set(-41.2, 2.4, 52);
  repWallR.castShadow = true;
  const repWallB = new THREE.Mesh(register(new THREE.BoxGeometry(14, 4.8, 0.6)), garageSteel);
  repWallB.position.set(-48, 2.4, 58.5);
  repWallB.castShadow = true;
  const repRoof = new THREE.Mesh(register(new THREE.BoxGeometry(14.6, 0.5, 13.8)), redTrim);
  repRoof.position.set(-48, 4.95, 52);
  repRoof.castShadow = true;
  scene.add(repWallL, repWallR, repWallB, repRoof);

  addBoxCollider(-54.8, 52, 0.9, 13);
  addBoxCollider(-41.2, 52, 0.9, 13);
  addBoxCollider(-48, 58.5, 14, 0.9);

  [-50.5, -45.5].forEach((lx) => {
    const liftPost = new THREE.Mesh(register(new THREE.BoxGeometry(0.35, 3.2, 0.35)), redTrim);
    liftPost.position.set(lx, 1.6, 52);
    scene.add(liftPost);
  });

  const repSign = new THREE.Mesh(
    register(new THREE.BoxGeometry(10.5, 2.1, 0.4)),
    register(
      new THREE.MeshStandardMaterial({
        map: register(createSignTexture('DAMAGE FIX SHOP', 'BODY & ENGINE REPAIR', '#1e293b', '#ef4444')),
        roughness: 0.4,
      })
    )
  );
  repSign.position.set(-48, 6.2, 45.3);
  repSign.rotation.y = Math.PI;
  scene.add(repSign);

  // =========================================================================
  // ZONE 6: CRYSTAL CAR WASH (48, 0, 52)
  // =========================================================================
  const washFloorTex = register(createWorkshopFloorTexture(anisotropy, '#06b6d4'));
  const washPad = new THREE.Mesh(
    register(new THREE.BoxGeometry(12, 0.12, 15)),
    register(new THREE.MeshStandardMaterial({ map: washFloorTex, roughness: 0.22, metalness: 0.18 }))
  );
  washPad.position.set(48, 0.06, 52);
  washPad.receiveShadow = true;
  scene.add(washPad);

  const cyanFrameMat = register(new THREE.MeshStandardMaterial({ color: 0x0891b2, roughness: 0.3, metalness: 0.6 }));
  const foamMat = register(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.7 }));

  [48, 52, 56].forEach((az, idx) => {
    const legL = new THREE.Mesh(register(new THREE.BoxGeometry(0.45, 4.2, 0.45)), cyanFrameMat);
    legL.position.set(43.5, 2.1, az);
    const legR = new THREE.Mesh(register(new THREE.BoxGeometry(0.45, 4.2, 0.45)), cyanFrameMat);
    legR.position.set(52.5, 2.1, az);
    const beam = new THREE.Mesh(register(new THREE.BoxGeometry(9.6, 0.5, 0.55)), cyanFrameMat);
    beam.position.set(48, 4.2, az);
    scene.add(legL, legR, beam);
    addBoxCollider(43.5, az, 0.6, 0.6);
    addBoxCollider(52.5, az, 0.6, 0.6);

    if (idx === 1) {
      const brushGeo = register(new THREE.CylinderGeometry(0.55, 0.55, 2.5, 14));
      const brushL = new THREE.Mesh(brushGeo, foamMat);
      brushL.position.set(45.4, 1.5, az);
      const brushR = new THREE.Mesh(brushGeo, foamMat);
      brushR.position.set(50.6, 1.5, az);
      const topBrush = new THREE.Mesh(register(new THREE.CylinderGeometry(0.45, 0.45, 3.6, 14)), foamMat);
      topBrush.rotation.z = Math.PI / 2;
      topBrush.position.set(48, 2.9, az);
      scene.add(brushL, brushR, topBrush);
      washBrushes.push(brushL, brushR);
    }
  });

  const washSign = new THREE.Mesh(
    register(new THREE.BoxGeometry(9.8, 2.0, 0.4)),
    register(
      new THREE.MeshStandardMaterial({
        map: register(createSignTexture('CRYSTAL CAR WASH', 'FOAM WASH & POLISH', '#0f172a', '#06b6d4')),
        roughness: 0.35,
      })
    )
  );
  washSign.position.set(48, 5.5, 47.8);
  washSign.rotation.y = Math.PI;
  scene.add(washSign);

  // Streetlamps across highways & ring roads
  const lampPostMat = register(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 }));
  const lampBulbMat = register(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.9 })
  );
  const lampPositions: [number, number][] = [
    [-7, 6],
    [7, 6],
    [-7, -45],
    [7, -45],
    [-7, -85],
    [7, -85],
    [-35, -17],
    [35, -17],
    [-110, -17],
    [110, -17],
    [-35, 31],
    [35, 31],
    [-141, 20],
    [141, 20],
    [-141, -70],
    [141, -70],
  ];
  lampPositions.forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(register(new THREE.CylinderGeometry(0.09, 0.13, 5.2, 8)), lampPostMat);
    pole.position.set(lx, 2.6, lz);
    pole.castShadow = true;
    const bulb = new THREE.Mesh(register(new THREE.BoxGeometry(0.55, 0.16, 0.28)), lampBulbMat);
    bulb.position.set(lx, 5.2, lz);
    scene.add(pole, bulb);
  });

  return {
    colliders,
    auctionStageCarAnchor,
    washBrushes,
    disposables,
  };
}
