import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { BrandCatalogModal } from './components/BrandCatalogModal';
import { CarActionModal } from './components/CarActionModal';
import { GameViewport, PlayerTelemetry } from './components/GameViewport';
import { InputControlState, MobileControls } from './components/MobileControls';
import { MinimapHUD } from './components/MinimapHUD';
import { StationModal } from './components/StationModal';
import { WorldMapModal } from './components/WorldMapModal';
import {
  BUYER_NAMES,
  CAR_BRANDS,
  computeMarketValuation,
  SELLER_NAMES,
} from './data/carBrands';
import {
  MARKET_SLOTS,
  SHOWROOM_BAYS,
  VILLAGE_SLOTS,
} from './data/worldLayout';
import {
  REALISTIC_PAINT_PALETTE,
  resolveCarShapeAndSize,
  RIM_COLOR_PALETTE,
} from './three/carBuilder';
import {
  AuctionState,
  BuyerOffer,
  CarBrandDef,
  NearbyPrompt,
  PlayerProgress,
  ShowroomBuyerNPC,
  WorldCarInstance,
  ZoneWaypoint,
} from './types/game';

const STORAGE_KEY = 'car_for_sale_sim_save_v3';

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function makeCarInstance(
  brandDef: CarBrandDef,
  ownership: WorldCarInstance['ownership'],
  x: number,
  z: number,
  rotY: number,
  dirtRange: [number, number],
  damageRange: [number, number],
  bayIndex?: number
): WorldCarInstance {
  const dirtLevel = Math.round(
    dirtRange[0] + Math.random() * (dirtRange[1] - dirtRange[0])
  );
  const damageLevel = Math.round(
    damageRange[0] + Math.random() * (damageRange[1] - damageRange[0])
  );
  const fairVal = computeMarketValuation(brandDef.basePrice, dirtLevel, damageLevel);
  const askingPrice =
    ownership === 'player'
      ? Math.round((fairVal * 1.15) / 50) * 50
      : Math.round((fairVal * (0.94 + Math.random() * 0.22)) / 50) * 50;

  const { variant, scale } = resolveCarShapeAndSize(brandDef);
  const useSignaturePaint = Math.random() < 0.45;
  const paintHex = useSignaturePaint
    ? brandDef.paintColor
    : pickRandom(REALISTIC_PAINT_PALETTE);
  const rimHex = pickRandom(RIM_COLOR_PALETTE);
  const stripeHex = Math.random() < 0.45 ? brandDef.accentColor : undefined;

  return {
    uid: `car_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    brandDef,
    paintHex,
    rimHex,
    stripeHex,
    shapeVariant: variant,
    sizeScale: scale,
    year: brandDef.year,
    mileageKm: Math.round(12000 + Math.random() * 145000),
    dirtLevel,
    damageLevel,
    ownership,
    forSaleInShowroom: ownership === 'player' && bayIndex !== undefined,
    askingPrice,
    purchasePrice: ownership === 'player' ? Math.round(fairVal * 0.85) : 0,
    sellerName: pickRandom(SELLER_NAMES),
    sellerMood: 70 + Math.floor(Math.random() * 30),
    position: { x, y: 0, z },
    rotationY: rotY,
    bayIndex,
  };
}

function generateInitialWorldCars(): WorldCarInstance[] {
  const result: WorldCarInstance[] = [];

  const starterBrand =
    CAR_BRANDS.find((b) => b.id === 'volkswagen') || CAR_BRANDS[0];
  result.push(
    makeCarInstance(
      starterBrand,
      'player',
      SHOWROOM_BAYS[0].x,
      SHOWROOM_BAYS[0].z,
      SHOWROOM_BAYS[0].rotY,
      [58, 65],
      [28, 35],
      0
    )
  );

  const marketPool = CAR_BRANDS.filter((b) => b.spawnPool.includes('market'));
  const shuffledMarket = [...marketPool].sort(() => Math.random() - 0.5);
  MARKET_SLOTS.forEach((slot, idx) => {
    const brand = shuffledMarket[idx % shuffledMarket.length];
    result.push(
      makeCarInstance(brand, 'market', slot.x, slot.z, slot.rotY, [45, 92], [18, 72])
    );
  });

  const villagePool = CAR_BRANDS.filter((b) => b.spawnPool.includes('village'));
  const shuffledVillage = [...villagePool].sort(() => Math.random() - 0.5);
  VILLAGE_SLOTS.forEach((slot, idx) => {
    const brand = shuffledVillage[idx % shuffledVillage.length];
    result.push(
      makeCarInstance(brand, 'village', slot.x, slot.z, slot.rotY, [60, 98], [25, 82])
    );
  });

  return result;
}

function createAuctionLot(): AuctionState {
  const auctionPool = CAR_BRANDS.filter((b) => b.spawnPool.includes('auction'));
  const brand = pickRandom(auctionPool);
  const car = makeCarInstance(brand, 'auction', 0, -118, 0, [30, 75], [10, 48]);
  const startBid =
    Math.round(
      (computeMarketValuation(brand.basePrice, car.dirtLevel, car.damageLevel) * 0.72) / 500
    ) * 500;
  return {
    active: true,
    car,
    currentBid: Math.max(10000, startBid),
    highestBidder: 'Opening Reserve',
    timeLeftSec: 18,
    round: 1,
    finished: false,
    wonByPlayer: false,
    log: [
      `Lot #${Math.floor(100 + Math.random() * 899)}: ${brand.year} ${brand.brand} ${brand.model} (${brand.horsepower} HP)`,
      `Opening reserve set at $${Math.max(10000, startBid).toLocaleString()}.`,
    ],
  };
}

const RIVAL_BIDDERS = [
  'Lady Victoria',
  'Baron von Berg',
  'Sheikh Tariq',
  'Kenji Collectors',
  'Apex Imports',
];

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.progress) return parsed.progress;
      }
    } catch {
      // ignore
    }
    return {
      cash: 85000,
      day: 1,
      reputation: 100,
      carsSold: 0,
      carsWashed: 0,
      carsRepaired: 0,
      totalProfit: 0,
    };
  });

  const [cars, setCars] = useState<WorldCarInstance[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.cars) && parsed.cars.length > 0) {
          return parsed.cars;
        }
      }
    } catch {
      // ignore
    }
    return generateInitialWorldCars();
  });

  const [buyerNpcs, setBuyerNpcs] = useState<ShowroomBuyerNPC[]>([]);
  const [showroomLog, setShowroomLog] = useState<string[]>([]);
  const [auction, setAuction] = useState<AuctionState>(() => createAuctionLot());
  const [drivingCarUid, setDrivingCarUid] = useState<string | null>(null);
  const [driveCamMode, setDriveCamMode] = useState<'chase' | 'cockpit'>('chase');
  const [sprintActive, setSprintActive] = useState(false);
  const [muted, setMuted] = useState(false);

  const [nearbyPrompt, setNearbyPrompt] = useState<NearbyPrompt | null>(null);
  const [telemetry, setTelemetry] = useState<PlayerTelemetry>({
    x: 0,
    z: 6,
    yaw: Math.PI,
    speedKmh: 0,
    inMapBoundaryWarning: false,
  });

  const [inspectedCarUid, setInspectedCarUid] = useState<string | null>(null);
  const [activeStation, setActiveStation] = useState<'repair' | 'wash' | 'showroom' | 'auction' | null>(null);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showGps, setShowGps] = useState(false);
  const [activeOffer, setActiveOffer] = useState<BuyerOffer | null>(null);
  const [teleportTarget, setTeleportTarget] = useState<{ x: number; z: number; yaw?: number; ts: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const inputRef = useRef<InputControlState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    jumpRequested: false,
    gas: false,
    brake: false,
    autoForward: false,
    steer: 0,
  });

  const carsRef = useRef(cars);
  carsRef.current = cars;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const pushShowroomLog = useCallback((msg: string) => {
    setShowroomLog((prev) => [...prev.slice(-12), msg]);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ progress, cars }));
    } catch {
      // ignore
    }
  }, [progress, cars]);

  // =========================================================================
  // PHYSICAL 3D SHOWROOM BUYER NPC AI LOOP
  // Buyers walk into Showroom, inspect listed cars, make offers OR walk away if overpriced!
  // =========================================================================
  useEffect(() => {
    const stepMs = 450;
    const id = setInterval(() => {
      const currentCars = carsRef.current;
      const listedCars = currentCars.filter((c) => c.ownership === 'player' && c.forSaleInShowroom);

      setBuyerNpcs((prevNpcs) => {
        const dt = stepMs / 1000;
        const updated: ShowroomBuyerNPC[] = [];

        for (const npc of prevNpcs) {
          const targetCar = listedCars.find((c) => c.uid === npc.targetCarUid);
          if (!targetCar && npc.state !== 'angry_leaving') {
            continue;
          }

          if (npc.state === 'approaching' && targetCar) {
            const destX = targetCar.position.x + 1.85;
            const destZ = targetCar.position.z - 2.35;
            const dx = destX - npc.position.x;
            const dz = destZ - npc.position.z;
            const dist = Math.hypot(dx, dz);

            if (dist < 0.45) {
              updated.push({
                ...npc,
                state: 'inspecting',
                stateTimer: 3.2,
                rotationY: Math.atan2(targetCar.position.x - npc.position.x, targetCar.position.z - npc.position.z),
              });
            } else {
              const step = Math.min(dist, 2.7 * dt);
              updated.push({
                ...npc,
                position: {
                  x: npc.position.x + (dx / dist) * step,
                  y: 0,
                  z: npc.position.z + (dz / dist) * step,
                },
                rotationY: Math.atan2(dx, dz),
              });
            }
          } else if (npc.state === 'inspecting' && targetCar) {
            const nextTimer = npc.stateTimer - dt;
            if (nextTimer > 0) {
              updated.push({ ...npc, stateTimer: nextTimer });
              continue;
            }

            // Evaluate custom asking price vs car condition!
            const fairVal = computeMarketValuation(
              targetCar.brandDef.basePrice,
              targetCar.dirtLevel,
              targetCar.damageLevel
            );
            const conditionPenalty =
              targetCar.dirtLevel > 40 || targetCar.damageLevel > 35 ? 0.14 : 0;
            const maxTolerance = 1.28 - conditionPenalty + (npc.patience * 0.04);

            if (targetCar.askingPrice > fairVal * maxTolerance) {
              const reason =
                targetCar.dirtLevel > 40 || targetCar.damageLevel > 35
                  ? `$${targetCar.askingPrice.toLocaleString()} is way too much for a dirty/damaged car!`
                  : `$${targetCar.askingPrice.toLocaleString()} is too expensive! I'm leaving.`;
              pushShowroomLog(`${npc.buyerName} walked out of Showroom: ${reason}`);
              showToast(`${npc.buyerName} left the Showroom: Price too high!`);
              updated.push({
                ...npc,
                state: 'angry_leaving',
                comment: reason,
                stateTimer: 1.4, // brief headshake before walking away
              });
            } else {
              const offerRaw = Math.min(
                targetCar.askingPrice * 1.01,
                fairVal * (0.91 + Math.random() * 0.2)
              );
              const offerPrice = Math.max(500, Math.round(offerRaw / 50) * 50);
              const msg =
                targetCar.askingPrice <= fairVal * 1.05
                  ? `Great price! I can pay $${offerPrice.toLocaleString()} right now.`
                  : `Nice ${targetCar.brandDef.brand}! Would you take $${offerPrice.toLocaleString()}?`;
              pushShowroomLog(`${npc.buyerName} is offering $${offerPrice.toLocaleString()} for ${targetCar.brandDef.brand} ${targetCar.brandDef.model}.`);
              updated.push({
                ...npc,
                state: 'offering',
                offerPrice,
                comment: msg,
                stateTimer: 32,
              });
            }
          } else if (npc.state === 'offering' && targetCar) {
            // If player raised the price too high while buyer is waiting, buyer walks out!
            const fairVal = computeMarketValuation(
              targetCar.brandDef.basePrice,
              targetCar.dirtLevel,
              targetCar.damageLevel
            );
            if (targetCar.askingPrice > fairVal * 1.38) {
              const reason = `Wait, $${targetCar.askingPrice.toLocaleString()}?! Forget it, too pricey!`;
              pushShowroomLog(`${npc.buyerName} walked out after price hike.`);
              showToast(`${npc.buyerName} walked out: Price too high!`);
              updated.push({
                ...npc,
                state: 'angry_leaving',
                comment: reason,
                stateTimer: 1.2,
              });
              continue;
            }

            const nextTimer = npc.stateTimer - dt;
            if (nextTimer <= 0) {
              // Politely leaves after waiting
              updated.push({
                ...npc,
                state: 'angry_leaving',
                comment: 'Got to run, maybe next time.',
                stateTimer: 0,
              });
            } else {
              updated.push({ ...npc, stateTimer: nextTimer });
            }
          } else if (npc.state === 'angry_leaving') {
            if (npc.stateTimer > 0) {
              updated.push({ ...npc, stateTimer: npc.stateTimer - dt });
              continue;
            }
            // Walk back out to the street (z = -11) and despawn
            const exitX = npc.position.x > 0 ? 12 : -12;
            const exitZ = -11;
            const dx = exitX - npc.position.x;
            const dz = exitZ - npc.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.7) {
              continue; // despawned outside showroom
            }
            const step = Math.min(dist, 3.1 * dt);
            updated.push({
              ...npc,
              position: {
                x: npc.position.x + (dx / dist) * step,
                y: 0,
                z: npc.position.z + (dz / dist) * step,
              },
              rotationY: Math.atan2(dx, dz),
            });
          }
        }

        // Spawn a new Buyer NPC if showroom has cars and fewer than 2 visitors
        if (listedCars.length > 0 && updated.length < Math.min(2, listedCars.length) && Math.random() < 0.25) {
          const busyCarIds = new Set(updated.map((u) => u.targetCarUid));
          const candidate =
            listedCars.find((c) => !busyCarIds.has(c.uid)) || pickRandom(listedCars);
          const spawnSide = Math.random() > 0.5 ? 11 : -11;
          updated.push({
            uid: `buyer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            buyerName: pickRandom(BUYER_NAMES),
            targetCarUid: candidate.uid,
            state: 'approaching',
            offerPrice: 0,
            patience: 1 + Math.floor(Math.random() * 2),
            comment: 'Checking out your showroom!',
            position: { x: spawnSide, y: 0, z: -5 },
            rotationY: 0,
            stateTimer: 0,
          });
        }

        return updated;
      });
    }, stepMs);

    return () => clearInterval(id);
  }, [pushShowroomLog, showToast]);

  // Live Auction Timer & Rival Bidding
  useEffect(() => {
    if (activeStation !== 'auction' || !auction.active || auction.finished || !auction.car) {
      return;
    }

    const timer = setInterval(() => {
      setAuction((prev) => {
        if (!prev.active || prev.finished || !prev.car) return prev;
        const maxVal =
          computeMarketValuation(
            prev.car.brandDef.basePrice,
            prev.car.dirtLevel,
            prev.car.damageLevel
          ) * 1.18;

        if (
          prev.timeLeftSec <= 12 &&
          prev.timeLeftSec >= 4 &&
          prev.highestBidder === 'You' &&
          prev.currentBid < maxVal &&
          Math.random() < 0.38
        ) {
          const rival = pickRandom(RIVAL_BIDDERS);
          const inc = prev.currentBid > 250000 ? 25000 : 10000;
          const nextBid = prev.currentBid + inc;
          return {
            ...prev,
            currentBid: nextBid,
            highestBidder: rival,
            timeLeftSec: 12,
            log: [...prev.log, `${rival} bids $${nextBid.toLocaleString()}!`],
          };
        }

        if (prev.timeLeftSec <= 1) {
          const won = prev.highestBidder === 'You';
          soundEngine.playGavel();
          return {
            ...prev,
            timeLeftSec: 0,
            finished: true,
            wonByPlayer: won,
            log: [
              ...prev.log,
              won
                ? `SOLD to YOU for $${prev.currentBid.toLocaleString()}!`
                : `SOLD to ${prev.highestBidder} for $${prev.currentBid.toLocaleString()}.`,
            ],
          };
        }

        return { ...prev, timeLeftSec: prev.timeLeftSec - 1 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeStation, auction.active, auction.finished, auction.car]);

  useEffect(() => {
    if (auction.finished && auction.wonByPlayer && auction.car) {
      const wonCar = auction.car;
      const bidPaid = auction.currentBid;
      const alreadyOwned = cars.some((c) => c.uid === wonCar.uid);
      if (!alreadyOwned) {
        soundEngine.playCash();
        setProgress((p) => ({ ...p, cash: Math.max(0, p.cash - bidPaid) }));

        const usedBays = new Set(cars.filter((c) => c.forSaleInShowroom).map((c) => c.bayIndex));
        const freeBayIdx = SHOWROOM_BAYS.findIndex((_, i) => !usedBays.has(i));
        const spawnX = freeBayIdx >= 0 ? SHOWROOM_BAYS[freeBayIdx].x : 0;
        const spawnZ = freeBayIdx >= 0 ? SHOWROOM_BAYS[freeBayIdx].z : 6;

        const ownedVersion: WorldCarInstance = {
          ...wonCar,
          ownership: 'player',
          purchasePrice: bidPaid,
          forSaleInShowroom: freeBayIdx >= 0,
          bayIndex: freeBayIdx >= 0 ? freeBayIdx : undefined,
          askingPrice: Math.round((wonCar.brandDef.basePrice * 1.12) / 500) * 500,
          position: { x: spawnX, y: 0, z: spawnZ },
          rotationY: 0,
        };
        setCars((prev) => [...prev, ownedVersion]);
        showToast(`Won ${wonCar.brandDef.brand} ${wonCar.brandDef.model}! Delivered to your Showroom.`);
      }
    }
  }, [auction.finished, auction.wonByPlayer, auction.car, auction.currentBid, cars, showToast]);

  const freeShowroomBayIndex = useMemo(() => {
    const used = new Set(
      cars.filter((c) => c.ownership === 'player' && c.forSaleInShowroom).map((c) => c.bayIndex)
    );
    const idx = SHOWROOM_BAYS.findIndex((_, i) => !used.has(i));
    return idx >= 0 ? idx : null;
  }, [cars]);

  const handleToggleSprint = useCallback(() => {
    setSprintActive((prev) => {
      const next = !prev;
      inputRef.current.sprint = next;
      return next;
    });
  }, []);

  const handleJump = useCallback(() => {
    inputRef.current.jumpRequested = true;
  }, []);

  const handleEnterOrExitCar = useCallback(
    (explicitCarUid?: string) => {
      if (drivingCarUid) {
        soundEngine.playDoorLatch();
        soundEngine.stopEngine();
        setDrivingCarUid(null);
        showToast('Exited vehicle.');
        return;
      }
      const targetUid = explicitCarUid || nearbyPrompt?.carUid;
      if (!targetUid) return;
      const targetCar = cars.find((c) => c.uid === targetUid && c.ownership === 'player');
      if (!targetCar) {
        showToast('Buy this car from its owner first before driving it!');
        return;
      }
      setInspectedCarUid(null);
      setDrivingCarUid(targetCar.uid);
      soundEngine.playDoorLatch();
      soundEngine.startEngine();
      showToast(`Driving ${targetCar.brandDef.brand} ${targetCar.brandDef.model}`);
    },
    [drivingCarUid, nearbyPrompt, cars, showToast]
  );

  const openBuyerOfferModal = useCallback(
    (npcUid: string) => {
      const npc = buyerNpcs.find((b) => b.uid === npcUid);
      if (!npc || npc.state !== 'offering') return;
      setActiveOffer({
        buyerName: npc.buyerName,
        offerPrice: npc.offerPrice,
        patience: npc.patience,
        comment: npc.comment,
        carUid: npc.targetCarUid,
        npcUid: npc.uid,
      });
      setActiveStation('showroom');
    },
    [buyerNpcs]
  );

  const handleInteract = useCallback(() => {
    if (!nearbyPrompt) return;
    if (nearbyPrompt.type === 'buyer_npc' && nearbyPrompt.buyerNpcUid) {
      openBuyerOfferModal(nearbyPrompt.buyerNpcUid);
    } else if (nearbyPrompt.type === 'station' && nearbyPrompt.stationType) {
      setActiveStation(nearbyPrompt.stationType);
    } else if (nearbyPrompt.type === 'car' && nearbyPrompt.carUid) {
      setInspectedCarUid(nearbyPrompt.carUid);
    }
  }, [nearbyPrompt, openBuyerOfferModal]);

  const handleQuickAction = useCallback(
    (action: 'sit' | 'interact') => {
      if (action === 'sit') {
        handleEnterOrExitCar();
      } else {
        handleInteract();
      }
    },
    [handleEnterOrExitCar, handleInteract]
  );

  const handleCarPositionUpdate = useCallback((uid: string, x: number, z: number, rotY: number) => {
    setCars((prev) => {
      const idx = prev.findIndex((c) => c.uid === uid);
      if (idx < 0) return prev;
      const cur = prev[idx];
      if (
        Math.abs(cur.position.x - x) < 0.05 &&
        Math.abs(cur.position.z - z) < 0.05
      ) {
        return prev;
      }
      const next = [...prev];
      next[idx] = { ...cur, position: { x, y: 0, z }, rotationY: rotY };
      return next;
    });
  }, []);

  const handleBuyCar = (carUid: string, finalPrice: number) => {
    const target = cars.find((c) => c.uid === carUid);
    if (!target || progress.cash < finalPrice) return;
    soundEngine.playCash();
    setProgress((p) => ({ ...p, cash: p.cash - finalPrice }));
    setCars((prev) =>
      prev.map((c) =>
        c.uid === carUid
          ? {
              ...c,
              ownership: 'player',
              purchasePrice: finalPrice,
              askingPrice:
                Math.round((computeMarketValuation(c.brandDef.basePrice, 0, 0) * 1.15) / 50) * 50,
            }
          : c
      )
    );
    setInspectedCarUid(null);
    showToast(
      `Bought ${target.brandDef.brand} ${target.brandDef.model} from ${target.sellerName} for $${finalPrice.toLocaleString()}!`
    );
  };

  const handleParkInShowroom = (carUid: string, askingPrice: number) => {
    const target = cars.find((c) => c.uid === carUid);
    if (!target) return;

    const bayIdx =
      target.forSaleInShowroom && target.bayIndex !== undefined
        ? target.bayIndex
        : freeShowroomBayIndex;

    if (bayIdx === null) {
      showToast('All 4 Showroom display bays are full! Sell a car first.');
      return;
    }

    const bay = SHOWROOM_BAYS[bayIdx];
    setCars((prev) =>
      prev.map((c) =>
        c.uid === carUid
          ? {
              ...c,
              forSaleInShowroom: true,
              bayIndex: bayIdx,
              askingPrice,
              position: { x: bay.x, y: 0, z: bay.z },
              rotationY: bay.rotY,
            }
          : c
      )
    );
    setInspectedCarUid(null);
    showToast(
      `${target.brandDef.brand} ${target.brandDef.model} listed in Bay #${bayIdx + 1} at $${askingPrice.toLocaleString()}.`
    );
  };

  const handleUpdateShowroomPrice = (carUid: string, newPrice: number) => {
    setCars((prev) =>
      prev.map((c) => (c.uid === carUid ? { ...c, askingPrice: newPrice } : c))
    );
    showToast(`Updated Showroom asking price to $${newPrice.toLocaleString()}.`);
  };

  const handleRepairCar = (carUid: string, cost: number) => {
    if (progress.cash < cost) return;
    soundEngine.playRepairWrench();
    setProgress((p) => ({
      ...p,
      cash: p.cash - cost,
      carsRepaired: p.carsRepaired + 1,
    }));
    setCars((prev) =>
      prev.map((c) => (c.uid === carUid ? { ...c, damageLevel: 0 } : c))
    );
    showToast('Vehicle bodywork & engine repaired to 100% mint condition!');
  };

  const handleWashCar = (carUid: string, cost: number) => {
    if (progress.cash < cost) return;
    soundEngine.playWashSpray();
    setProgress((p) => ({
      ...p,
      cash: p.cash - cost,
      carsWashed: p.carsWashed + 1,
    }));
    setCars((prev) =>
      prev.map((c) => (c.uid === carUid ? { ...c, dirtLevel: 0 } : c))
    );
    showToast('Foam wash complete! Showroom mirror clearcoat restored.');
  };

  const handleRespondBuyerOffer = (action: 'accept' | 'counter' | 'reject') => {
    if (!activeOffer) return;
    const car = cars.find((c) => c.uid === activeOffer.carUid);
    if (!car) {
      setActiveOffer(null);
      return;
    }

    if (action === 'reject') {
      if (activeOffer.npcUid) {
        setBuyerNpcs((prev) =>
          prev.map((n) =>
            n.uid === activeOffer.npcUid
              ? { ...n, state: 'angry_leaving', comment: 'No deal, leaving.', stateTimer: 0.8 }
              : n
          )
        );
      }
      setActiveOffer(null);
      showToast('Declined buyer offer.');
      return;
    }

    if (action === 'counter') {
      const newOffer = Math.round((activeOffer.offerPrice * 1.08) / 50) * 50;
      const maxWilling =
        computeMarketValuation(car.brandDef.basePrice, car.dirtLevel, car.damageLevel) * 1.24;
      if (newOffer <= maxWilling && activeOffer.patience > 0) {
        setActiveOffer({
          ...activeOffer,
          offerPrice: newOffer,
          patience: activeOffer.patience - 1,
          comment: `Alright, you drive a hard bargain. Final offer: $${newOffer.toLocaleString()}!`,
        });
      } else {
        if (activeOffer.npcUid) {
          setBuyerNpcs((prev) =>
            prev.map((n) =>
              n.uid === activeOffer.npcUid
                ? { ...n, state: 'angry_leaving', comment: 'Too greedy! I am walking out.', stateTimer: 1.0 }
                : n
            )
          );
        }
        pushShowroomLog(`${activeOffer.buyerName} walked out after counter-offer was too high.`);
        setActiveOffer(null);
        showToast(`${activeOffer.buyerName} walked out of the showroom!`);
      }
      return;
    }

    // Accept sale
    const profit = activeOffer.offerPrice - car.purchasePrice;
    soundEngine.playCash();
    setProgress((p) => ({
      ...p,
      cash: p.cash + activeOffer.offerPrice,
      carsSold: p.carsSold + 1,
      totalProfit: p.totalProfit + profit,
      reputation: p.reputation + (car.dirtLevel < 10 && car.damageLevel < 10 ? 15 : 5),
    }));
    setCars((prev) => prev.filter((c) => c.uid !== car.uid));
    setBuyerNpcs((prev) => prev.filter((n) => n.targetCarUid !== car.uid));
    if (drivingCarUid === car.uid) {
      setDrivingCarUid(null);
      soundEngine.stopEngine();
    }
    pushShowroomLog(
      `SOLD ${car.brandDef.brand} ${car.brandDef.model} to ${activeOffer.buyerName} for $${activeOffer.offerPrice.toLocaleString()}!`
    );
    setActiveOffer(null);
    showToast(
      `Sold ${car.brandDef.brand} ${car.brandDef.model} for $${activeOffer.offerPrice.toLocaleString()}!`
    );
  };

  const handlePlaceAuctionBid = (increment: number) => {
    if (!auction.active || auction.finished || !auction.car) return;
    const nextBid = auction.currentBid + increment;
    if (progress.cash < nextBid) return;
    setAuction((prev) => ({
      ...prev,
      currentBid: nextBid,
      highestBidder: 'You',
      timeLeftSec: Math.max(prev.timeLeftSec, 10),
      log: [...prev.log, `You bid $${nextBid.toLocaleString()}!`],
    }));
  };

  const handleAdvanceDay = () => {
    setCars((prev) => {
      const owned = prev.filter((c) => c.ownership === 'player');
      const freshWorld = generateInitialWorldCars().filter((c) => c.ownership !== 'player');
      return [...owned, ...freshWorld];
    });
    setAuction(createAuctionLot());
    setProgress((p) => ({ ...p, day: p.day + 1 }));
    showToast('New Day! Market, Village, and Auction lots refreshed with new cars & owners.');
  };

  const inspectedCar = useMemo(
    () => cars.find((c) => c.uid === inspectedCarUid) || null,
    [cars, inspectedCarUid]
  );

  const handleTeleport = (wp: ZoneWaypoint) => {
    setTeleportTarget({ x: wp.x, z: wp.z + 7, yaw: 0, ts: Date.now() });
    setShowGps(false);
    showToast(`Navigated to ${wp.name}`);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* 3D World Viewport */}
      <GameViewport
        cars={cars}
        buyerNpcs={buyerNpcs}
        auctionFeaturedCar={auction.car}
        drivingCarUid={drivingCarUid}
        driveCamMode={driveCamMode}
        teleportTarget={teleportTarget}
        inputRef={inputRef}
        onNearbyChange={setNearbyPrompt}
        onTelemetryChange={setTelemetry}
        onCarPositionUpdate={handleCarPositionUpdate}
        onQuickAction={handleQuickAction}
      />

      {/* Top HUD & Live Minimap */}
      <MinimapHUD
        progress={progress}
        telemetry={telemetry}
        cars={cars}
        isDriving={Boolean(drivingCarUid)}
        muted={muted}
        onToggleMute={() => {
          const next = !muted;
          setMuted(next);
          soundEngine.setMuted(next);
        }}
        onOpenCatalog={() => setShowCatalog(true)}
        onOpenGps={() => setShowGps(true)}
      />

      {/* Center First-Person Reticle */}
      {!drivingCarUid && !inspectedCar && !activeStation && !showCatalog && !showGps && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="h-2 w-2 rounded-full border border-white/80 bg-white/40 shadow" />
        </div>
      )}

      {/* Nearby Contextual Prompt Banner */}
      {nearbyPrompt && !inspectedCar && !activeStation && (
        <div className="pointer-events-none fixed left-1/2 top-22 sm:top-20 z-20 -translate-x-1/2 px-4 w-full max-w-md">
          <div className="rounded-xl border border-white/20 bg-slate-950/90 px-4 py-2.5 text-center shadow-xl">
            <p className="text-sm font-bold text-white">{nearbyPrompt.title}</p>
            <p className="text-xs text-slate-300 mt-0.5">{nearbyPrompt.subtitle}</p>
            <p className="hidden sm:block text-[11px] text-amber-400 mt-1">
              {nearbyPrompt.canEnterCar
                ? 'Press [F] to Sit in Car · [E] to Manage / Set Price'
                : nearbyPrompt.canInspect
                ? 'Press [E] or tap button below'
                : ''}
            </p>
          </div>
        </div>
      )}

      {/* Boundary / Feedback Toast */}
      {(toast || telemetry.inMapBoundaryWarning) && (
        <div className="pointer-events-none fixed left-1/2 bottom-36 sm:bottom-28 z-20 -translate-x-1/2 px-4">
          <div className="rounded-xl border border-amber-400/40 bg-slate-950/92 px-4 py-2 text-xs font-semibold text-amber-300 shadow-xl">
            {telemetry.inMapBoundaryWarning
              ? 'Valley Perimeter Reached — Stay inside the dealership map'
              : toast}
          </div>
        </div>
      )}

      {/* Android Virtual Joystick + Run / Jump / Sit in Car Controls */}
      {!inspectedCar && !activeStation && !showCatalog && !showGps && (
        <MobileControls
          inputRef={inputRef}
          isDriving={Boolean(drivingCarUid)}
          nearbyPrompt={nearbyPrompt}
          sprintActive={sprintActive}
          onToggleSprint={handleToggleSprint}
          onJump={handleJump}
          onSitOrExitCar={() => handleEnterOrExitCar()}
          onInteract={handleInteract}
          onToggleDriveCamera={() =>
            setDriveCamMode((m) => (m === 'chase' ? 'cockpit' : 'chase'))
          }
        />
      )}

      {/* Modals */}
      {inspectedCar && (
        <CarActionModal
          car={inspectedCar}
          playerCash={progress.cash}
          freeShowroomBayIndex={freeShowroomBayIndex}
          onClose={() => setInspectedCarUid(null)}
          onBuyCar={handleBuyCar}
          onEnterCar={(uid) => handleEnterOrExitCar(uid)}
          onParkInShowroom={handleParkInShowroom}
        />
      )}

      {activeStation && (
        <StationModal
          station={activeStation}
          cars={cars}
          buyerNpcs={buyerNpcs}
          showroomLog={showroomLog}
          playerCash={progress.cash}
          activeOffer={activeOffer}
          auction={auction}
          onClose={() => setActiveStation(null)}
          onRepairCar={handleRepairCar}
          onWashCar={handleWashCar}
          onUpdateShowroomPrice={handleUpdateShowroomPrice}
          onSelectBuyerNpc={openBuyerOfferModal}
          onRespondBuyerOffer={handleRespondBuyerOffer}
          onPlaceAuctionBid={handlePlaceAuctionBid}
          onStartNewAuction={() => setAuction(createAuctionLot())}
          onAdvanceDay={handleAdvanceDay}
        />
      )}

      {showCatalog && <BrandCatalogModal onClose={() => setShowCatalog(false)} />}

      {showGps && (
        <WorldMapModal
          playerX={telemetry.x}
          playerZ={telemetry.z}
          onTeleport={handleTeleport}
          onClose={() => setShowGps(false)}
        />
      )}
    </div>
  );
}
