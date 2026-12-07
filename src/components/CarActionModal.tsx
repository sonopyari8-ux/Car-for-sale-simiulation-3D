import React, { useMemo, useState } from 'react';
import {
  CarFront,
  CheckCircle2,
  Droplets,
  Gauge,
  Handshake,
  MapPin,
  Wrench,
  X,
} from 'lucide-react';
import { computeMarketValuation } from '../data/carBrands';
import { WorldCarInstance } from '../types/game';

interface CarActionModalProps {
  car: WorldCarInstance;
  playerCash: number;
  freeShowroomBayIndex: number | null;
  onClose: () => void;
  onBuyCar: (carUid: string, finalPrice: number) => void;
  onEnterCar: (carUid: string) => void;
  onParkInShowroom: (carUid: string, askingPrice: number) => void;
}

export const CarActionModal: React.FC<CarActionModalProps> = ({
  car,
  playerCash,
  freeShowroomBayIndex,
  onClose,
  onBuyCar,
  onEnterCar,
  onParkInShowroom,
}) => {
  const isOwned = car.ownership === 'player';
  const cleanValue = useMemo(
    () => computeMarketValuation(car.brandDef.basePrice, 0, 0),
    [car.brandDef.basePrice]
  );
  const currentFairValue = useMemo(
    () => computeMarketValuation(car.brandDef.basePrice, car.dirtLevel, car.damageLevel),
    [car.brandDef.basePrice, car.dirtLevel, car.damageLevel]
  );

  // Seller bargain state
  const minOffer = Math.round(car.askingPrice * 0.72);
  const [offerPrice, setOfferPrice] = useState<number>(Math.round(car.askingPrice * 0.88));
  const [sellerReply, setSellerReply] = useState<string>(
    `This ${car.brandDef.brand} ${car.brandDef.model} needs a bit of love, but she runs solid. Make me an offer!`
  );
  const [sellerAcceptedPrice, setSellerAcceptedPrice] = useState<number | null>(null);
  const [mood, setMood] = useState<number>(car.sellerMood);

  // Custom Showroom listing price state (player can choose ANY price freely!)
  const [listPrice, setListPrice] = useState<number>(
    car.askingPrice > 0 ? car.askingPrice : Math.round(currentFairValue * 1.15)
  );

  const priceRatio = listPrice / Math.max(1, currentFairValue);
  const demandLabel =
    priceRatio <= 1.12
      ? { text: 'High Demand · Buyers eager to buy', color: 'text-emerald-400' }
      : priceRatio <= 1.35
      ? { text: 'Moderate · Buyers may negotiate', color: 'text-amber-400' }
      : { text: 'Overpriced · Showroom buyers will walk away!', color: 'text-rose-400' };

  const handleBargain = () => {
    if (mood <= 0) {
      setSellerReply('No more haggling! Pay the asking price or walk away.');
      return;
    }
    const ratio = offerPrice / car.askingPrice;
    if (ratio >= 0.92 || (ratio >= 0.84 && mood > 45)) {
      setSellerAcceptedPrice(offerPrice);
      setSellerReply(`Deal! $${offerPrice.toLocaleString()} works for me. Ready to sign the title?`);
    } else if (ratio >= 0.78) {
      const counter = Math.round((car.askingPrice + offerPrice) / 2 / 50) * 50;
      setOfferPrice(counter);
      setMood((m) => Math.max(0, m - 35));
      setSellerReply(`Too low! Meet me halfway at $${counter.toLocaleString()}?`);
    } else {
      setMood((m) => Math.max(0, m - 50));
      setSellerReply(`Are you kidding? Come back with a serious offer.`);
    }
  };

  const finalPurchasePrice = sellerAcceptedPrice ?? car.askingPrice;
  const canAfford = playerCash >= finalPurchasePrice;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-slate-400">
              {car.brandDef.country} · {car.year} · {(car.shapeVariant || car.brandDef.bodyStyle).toUpperCase()} · {car.brandDef.rarity}
            </p>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              {car.brandDef.brand} {car.brandDef.model}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto custom-scroll space-y-4">
          {/* Specs Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Gauge className="h-3.5 w-3.5 text-sky-400" />
                <span>Power</span>
              </div>
              <p className="font-mono-num text-sm font-bold text-white mt-1">
                {car.brandDef.horsepower} HP
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Droplets className="h-3.5 w-3.5 text-cyan-400" />
                <span>Dust / Mud</span>
              </div>
              <p
                className={`font-mono-num text-sm font-bold mt-1 ${
                  car.dirtLevel > 40 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {Math.round(car.dirtLevel)}%
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Wrench className="h-3.5 w-3.5 text-rose-400" />
                <span>Damage</span>
              </div>
              <p
                className={`font-mono-num text-sm font-bold mt-1 ${
                  car.damageLevel > 30 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {Math.round(car.damageLevel)}%
              </p>
            </div>
          </div>

          {/* Condition Hint */}
          <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3.5 text-xs text-slate-300 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Mileage:</span>
              <span className="font-mono-num font-semibold text-white">
                {car.mileageKm.toLocaleString()} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Current Condition Value:</span>
              <span className="font-mono-num font-semibold text-slate-200">
                ${currentFairValue.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Restored (Clean + Repaired) Value:</span>
              <span className="font-mono-num font-bold text-emerald-400">
                ${cleanValue.toLocaleString()}
              </span>
            </div>
          </div>

          {!isOwned ? (
            <>
              {/* Owner NPC Dialogue & Negotiation */}
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5">
                <p className="text-xs font-semibold text-amber-300">
                  Car Owner: {car.sellerName} · Asking ${car.askingPrice.toLocaleString()}
                </p>
                <p className="text-sm text-slate-100 mt-1">{sellerReply}</p>
              </div>

              {!sellerAcceptedPrice && mood > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Your Offer</span>
                    <span className="font-mono-num text-base font-bold text-amber-400">
                      ${offerPrice.toLocaleString()}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={minOffer}
                    max={car.askingPrice}
                    step={50}
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(Number(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleBargain}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/20 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/30"
                  >
                    <Handshake className="h-4 w-4" />
                    <span>Make Counter-Offer (${offerPrice.toLocaleString()})</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuyCar(car.uid, finalPurchasePrice)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold shadow-lg transition-colors ${
                  canAfford
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {canAfford
                    ? `Buy Vehicle for $${finalPurchasePrice.toLocaleString()}`
                    : `Need $${(finalPurchasePrice - playerCash).toLocaleString()} More`}
                </span>
              </button>
            </>
          ) : (
            /* Owned Car Controls — Choose Your Own Price Freely */
            <div className="space-y-3">
              {(car.dirtLevel > 15 || car.damageLevel > 15) && (
                <p className="text-xs text-amber-300">
                  Tip: Clean and repair this car first—buyers walk away fast if an unwashed or damaged car is priced too high!
                </p>
              )}

              <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Set Your Selling Price ($)</span>
                  <span className={`text-xs font-semibold ${demandLabel.color}`}>
                    {demandLabel.text}
                  </span>
                </div>

                {/* Direct Custom Price Input */}
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-sm font-bold text-slate-400">$</span>
                  <input
                    type="number"
                    min={500}
                    max={15000000}
                    step={100}
                    value={listPrice}
                    onChange={(e) => setListPrice(Math.max(500, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 font-mono-num text-base font-bold text-emerald-400 focus:border-blue-400 focus:outline-none"
                  />
                </div>

                {/* Quick Price Preset Buttons */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'Fair', mult: 1.0 },
                    { label: '+15%', mult: 1.15 },
                    { label: '+35%', mult: 1.35 },
                    { label: '+75%', mult: 1.75 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setListPrice(Math.round((currentFairValue * preset.mult) / 50) * 50)
                      }
                      className="rounded-lg border border-white/10 bg-slate-800/80 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <input
                  type="range"
                  min={Math.max(500, Math.round(currentFairValue * 0.5))}
                  max={Math.round(cleanValue * 2.5)}
                  step={100}
                  value={Math.min(listPrice, Math.round(cleanValue * 2.5))}
                  onChange={(e) => setListPrice(Number(e.target.value))}
                  className="w-full accent-blue-500"
                />

                <button
                  type="button"
                  disabled={freeShowroomBayIndex === null && !car.forSaleInShowroom}
                  onClick={() => onParkInShowroom(car.uid, listPrice)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-colors ${
                    freeShowroomBayIndex !== null || car.forSaleInShowroom
                      ? 'bg-blue-600 text-white hover:bg-blue-500'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <MapPin className="h-4 w-4" />
                  <span>
                    {car.forSaleInShowroom
                      ? `Update Price to $${listPrice.toLocaleString()}`
                      : freeShowroomBayIndex !== null
                      ? `Move to Showroom Bay #${freeShowroomBayIndex + 1} ($${listPrice.toLocaleString()})`
                      : 'All 4 Showroom Bays Full'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onEnterCar(car.uid)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400"
              >
                <CarFront className="h-4 w-4" />
                <span>Sit in Car & Drive</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
