export type BodyStyle =
  | 'hatchback'
  | 'sedan'
  | 'suv'
  | 'pickup'
  | 'coupe'
  | 'supercar'
  | 'luxury';

export type CarShapeVariant =
  | 'micro'
  | 'hatchback'
  | 'sedan'
  | 'fastback'
  | 'luxury'
  | 'coupe'
  | 'roadster'
  | 'supercar'
  | 'hypercar'
  | 'suv'
  | 'offroad'
  | 'pickup';

export type ZoneId =
  | 'showroom'
  | 'market'
  | 'village'
  | 'auction'
  | 'repair'
  | 'wash'
  | 'countryside';

export interface CarBrandDef {
  id: string;
  brand: string;
  model: string;
  country: string;
  year: number;
  bodyStyle: BodyStyle;
  basePrice: number;
  horsepower: number;
  topSpeedKmh: number;
  paintColor: string;
  accentColor: string;
  spawnPool: ('market' | 'village' | 'auction')[];
  rarity: 'Common' | 'Popular' | 'Premium' | 'Exotic' | 'Hypercar';
}

export interface WorldCarInstance {
  uid: string;
  brandDef: CarBrandDef;
  paintHex: string;
  rimHex?: string;
  stripeHex?: string;
  shapeVariant?: CarShapeVariant;
  sizeScale?: { x: number; y: number; z: number };
  year: number;
  mileageKm: number;
  /** 0 = spotless mirror shine, 100 = heavily mud/dust covered */
  dirtLevel: number;
  /** 0 = pristine factory condition, 100 = wrecked/heavily damaged */
  damageLevel: number;
  ownership: 'market' | 'village' | 'auction' | 'player';
  forSaleInShowroom: boolean;
  askingPrice: number;
  purchasePrice: number;
  sellerName: string;
  sellerMood: number; // 0..100 patience
  position: { x: number; y: number; z: number };
  rotationY: number;
  bayIndex?: number;
}

export interface ShowroomBuyerNPC {
  uid: string;
  buyerName: string;
  targetCarUid: string;
  state: 'approaching' | 'inspecting' | 'offering' | 'angry_leaving';
  offerPrice: number;
  patience: number;
  comment: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  stateTimer: number;
}

export interface BuyerOffer {
  buyerName: string;
  offerPrice: number;
  patience: number; // 1..3 rounds
  comment: string;
  carUid: string;
  npcUid?: string;
}

export interface AuctionState {
  active: boolean;
  car: WorldCarInstance | null;
  currentBid: number;
  highestBidder: string;
  timeLeftSec: number;
  round: number;
  finished: boolean;
  wonByPlayer: boolean;
  log: string[];
}

export interface ZoneWaypoint {
  id: ZoneId;
  name: string;
  shortName: string;
  x: number;
  z: number;
  color: string;
  description: string;
}

export interface NearbyPrompt {
  type: 'car' | 'station' | 'seller' | 'showroom_desk' | 'buyer_npc';
  title: string;
  subtitle: string;
  carUid?: string;
  buyerNpcUid?: string;
  stationType?: 'repair' | 'wash' | 'auction' | 'showroom';
  canEnterCar?: boolean;
  canInspect?: boolean;
}

export interface PlayerProgress {
  cash: number;
  day: number;
  reputation: number;
  carsSold: number;
  carsWashed: number;
  carsRepaired: number;
  totalProfit: number;
}
