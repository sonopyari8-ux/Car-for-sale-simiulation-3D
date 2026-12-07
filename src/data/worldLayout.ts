import { ZoneWaypoint } from '../types/game';

export const MAP_PLAYABLE_RADIUS = 232;

export const ZONE_WAYPOINTS: ZoneWaypoint[] = [
  {
    id: 'showroom',
    name: 'My Car Showroom',
    shortName: 'Showroom',
    x: 0,
    z: 24,
    color: '#3b82f6',
    description: 'Display cleaned & repaired cars and negotiate with visiting buyers.',
  },
  {
    id: 'market',
    name: 'Used Car Market',
    shortName: 'Market',
    x: -88,
    z: -10,
    color: '#f59e0b',
    description: 'Inspect dusty & damaged cars from global brands and bargain with owners.',
  },
  {
    id: 'village',
    name: 'Oakwood Village',
    shortName: 'Oakwood',
    x: 92,
    z: -15,
    color: '#10b981',
    description: 'Scenic East village with cottages, clocktower, barns & local seller cars.',
  },
  {
    id: 'countryside',
    name: 'Willow Creek & Pinecrest Villages',
    shortName: 'Villages',
    x: -112,
    z: -102,
    color: '#22c55e',
    description: 'Explore outer countryside hamlets along the Ring Highway for rare finds.',
  },
  {
    id: 'auction',
    name: 'Grand Luxury Auction',
    shortName: 'Auction',
    x: 0,
    z: -118,
    color: '#eab308',
    description: 'Bid live against rival collectors for high-value supercars & hypercars.',
  },
  {
    id: 'repair',
    name: 'Apex Damage Fix Shop',
    shortName: 'Repair Shop',
    x: -48,
    z: 52,
    color: '#ef4444',
    description: 'Drive in or bring damaged cars to restore bodywork & engine power.',
  },
  {
    id: 'wash',
    name: 'Crystal Car Wash',
    shortName: 'Car Wash',
    x: 48,
    z: 52,
    color: '#06b6d4',
    description: 'Strip away mud & dust to restore showroom mirror shine & clear glass.',
  },
];

export const SHOWROOM_BAYS: { x: number; z: number; rotY: number }[] = [
  { x: -10.5, z: 14, rotY: 0 },
  { x: -3.5, z: 14, rotY: 0 },
  { x: 3.5, z: 14, rotY: 0 },
  { x: 10.5, z: 14, rotY: 0 },
];

export const MARKET_SLOTS: { x: number; z: number; rotY: number }[] = [
  { x: -102, z: -24, rotY: 0.25 },
  { x: -94, z: -24, rotY: 0.1 },
  { x: -86, z: -24, rotY: -0.1 },
  { x: -78, z: -24, rotY: -0.2 },
  { x: -102, z: 4, rotY: Math.PI - 0.15 },
  { x: -94, z: 4, rotY: Math.PI },
  { x: -86, z: 4, rotY: Math.PI + 0.1 },
  { x: -78, z: 4, rotY: Math.PI + 0.2 },
  { x: -70, z: -24, rotY: -0.25 },
  { x: -70, z: 4, rotY: Math.PI + 0.25 },
];

export const VILLAGE_SLOTS: { x: number; z: number; rotY: number }[] = [
  // Oakwood Village (East)
  { x: 78, z: -30, rotY: 0.4 },
  { x: 94, z: -32, rotY: -0.2 },
  { x: 112, z: -22, rotY: -1.1 },
  { x: 108, z: 4, rotY: 2.3 },
  { x: 88, z: 8, rotY: Math.PI + 0.15 },
  // Willow Creek Village (North-West)
  { x: -105, z: -112, rotY: 0.5 },
  { x: -124, z: -96, rotY: -0.8 },
  // Pinecrest Village (South-East)
  { x: 112, z: 98, rotY: 0.35 },
  { x: 126, z: 114, rotY: -1.4 },
];

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface StationTrigger {
  id: 'repair' | 'wash' | 'auction' | 'showroom';
  x: number;
  z: number;
  radius: number;
  label: string;
}

export const STATION_TRIGGERS: StationTrigger[] = [
  { id: 'showroom', x: 0, z: 24.5, radius: 5.5, label: 'Showroom Sales Desk' },
  { id: 'repair', x: -48, z: 52, radius: 6.2, label: 'Damage Fix Bay' },
  { id: 'wash', x: 48, z: 52, radius: 6.2, label: 'Car Wash Tunnel' },
  { id: 'auction', x: 0, z: -110, radius: 8.0, label: 'Luxury Auction Stage' },
];
