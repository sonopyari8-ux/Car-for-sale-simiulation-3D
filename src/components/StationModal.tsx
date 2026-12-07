import React, { useState } from 'react';
import {
  Check,
  Droplets,
  Gavel,
  Handshake,
  Sparkles,
  Store,
  Sun,
  UserCheck,
  UserX,
  Wrench,
  X,
} from 'lucide-react';
import {
  computeMarketValuation,
  computeRepairCost,
  computeWashCost,
} from '../data/carBrands';
import { AuctionState, BuyerOffer, ShowroomBuyerNPC, WorldCarInstance } from '../types/game';

interface StationModalProps {
  station: 'repair' | 'wash' | 'showroom' | 'auction';
  cars: WorldCarInstance[];
  buyerNpcs: ShowroomBuyerNPC[];
  showroomLog: string[];
  playerCash: number;
  activeOffer: BuyerOffer | null;
  auction: AuctionState;
  onClose: () => void;
  onRepairCar: (carUid: string, cost: number) => void;
  onWashCar: (carUid: string, cost: number) => void;
  onUpdateShowroomPrice: (carUid: string, newPrice: number) => void;
  onSelectBuyerNpc: (npcUid: string) => void;
  onRespondBuyerOffer: (action: 'accept' | 'counter' | 'reject') => void;
  onPlaceAuctionBid: (increment: number) => void;
  onStartNewAuction: () => void;
  onAdvanceDay: () => void;
}

export const StationModal: React.FC<StationModalProps> = ({
  station,
  cars,
  buyerNpcs,
  showroomLog,
  playerCash,
  activeOffer,
  auction,
  onClose,
  onRepairCar,
  onWashCar,
  onUpdateShowroomPrice,
  onSelectBuyerNpc,
  onRespondBuyerOffer,
  onPlaceAuctionBid,
  onStartNewAuction,
  onAdvanceDay,
}) => {
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, number>>({});
  const ownedCars = cars.filter((c) => c.ownership === 'player');
  const showroomCars = ownedCars.filter((c) => c.forSaleInShowroom);

  const handleTimedService = (uid: string, cost: number, fn: (u: string, c: number) => void) => {
    setBusyUid(uid);
    setTimeout(() => {
      fn(uid, cost);
      setBusyUid(null);
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            {station === 'repair' && <Wrench className="h-5 w-5 text-rose-400" />}
            {station === 'wash' && <Droplets className="h-5 w-5 text-cyan-400" />}
            {station === 'showroom' && <Store className="h-5 w-5 text-blue-400" />}
            {station === 'auction' && <Gavel className="h-5 w-5 text-amber-400" />}
            <h2 className="font-display text-xl font-bold text-white">
              {station === 'repair' && 'Apex Damage Fix Shop'}
              {station === 'wash' && 'Crystal Car Wash & Detail'}
              {station === 'showroom' && 'My Showroom Sales Desk'}
              {station === 'auction' && 'Grand Luxury Car Auction'}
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

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto custom-scroll space-y-4">
          {/* REPAIR SHOP */}
          {station === 'repair' && (
            <>
              <p className="text-xs text-slate-400">
                Restore bent bumpers, engine damage, and body scratches back to factory 0% damage so your cars drive faster and sell for full value.
              </p>
              {ownedCars.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
                  You don't own any cars yet. Buy a car from the Market or Village!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {ownedCars.map((car) => {
                    const cost = computeRepairCost(car.brandDef.basePrice, car.damageLevel);
                    const isClean = car.damageLevel <= 1;
                    const canAfford = playerCash >= cost;
                    return (
                      <div
                        key={car.uid}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3.5"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            {car.brandDef.brand} {car.brandDef.model}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Damage: <span className="font-mono-num text-rose-400">{Math.round(car.damageLevel)}%</span> ·
                            Clean Value: <span className="font-mono-num text-emerald-400">${computeMarketValuation(car.brandDef.basePrice, car.dirtLevel, 0).toLocaleString()}</span>
                          </p>
                        </div>

                        {isClean ? (
                          <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
                            <Check className="h-4 w-4" /> Mint Condition
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || busyUid === car.uid}
                            onClick={() => handleTimedService(car.uid, cost, onRepairCar)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 ${
                              canAfford
                                ? 'bg-rose-500 text-white hover:bg-rose-400'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {busyUid === car.uid
                              ? 'Repairing...'
                              : `Repair ($${cost.toLocaleString()})`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* CAR WASH SHOP */}
          {station === 'wash' && (
            <>
              <p className="text-xs text-slate-400">
                High-pressure foam wash and ceramic wax strips away dust and mud, restoring showroom clearcoat shine and boosting resale value by up to 22%.
              </p>
              {ownedCars.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
                  You don't own any cars yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {ownedCars.map((car) => {
                    const cost = computeWashCost(car.brandDef.basePrice, car.dirtLevel);
                    const isSpotless = car.dirtLevel <= 2;
                    const canAfford = playerCash >= cost;
                    return (
                      <div
                        key={car.uid}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3.5"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            {car.brandDef.brand} {car.brandDef.model}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Dust/Mud: <span className="font-mono-num text-amber-400">{Math.round(car.dirtLevel)}%</span> ·
                            Clean Boost: <span className="font-mono-num text-emerald-400">${computeMarketValuation(car.brandDef.basePrice, 0, car.damageLevel).toLocaleString()}</span>
                          </p>
                        </div>

                        {isSpotless ? (
                          <span className="flex items-center gap-1 text-xs font-semibold text-cyan-400">
                            <Sparkles className="h-4 w-4" /> Showroom Shine
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || busyUid === car.uid}
                            onClick={() => handleTimedService(car.uid, cost, onWashCar)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 ${
                              canAfford
                                ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {busyUid === car.uid
                              ? 'Washing...'
                              : `Foam Wash ($${cost.toLocaleString()})`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* SHOWROOM SALES DESK */}
          {station === 'showroom' && (
            <>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-white">End Day & Refresh World Stock</p>
                  <p className="text-xs text-slate-400">
                    Rotates new dusty/damaged cars into the Market, Village, and Auction stage.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onAdvanceDay}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
                >
                  <Sun className="h-4 w-4" />
                  <span>Next Day</span>
                </button>
              </div>

              {activeOffer && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-300">
                      Buyer Offer · {activeOffer.buyerName}
                    </span>
                    <span className="font-mono-num text-lg font-bold text-emerald-400">
                      ${activeOffer.offerPrice.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-100">{activeOffer.comment}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onRespondBuyerOffer('accept')}
                      className="flex-1 rounded-lg bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      Accept & Sell
                    </button>
                    {activeOffer.patience > 0 && (
                      <button
                        type="button"
                        onClick={() => onRespondBuyerOffer('counter')}
                        className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/30"
                      >
                        <Handshake className="h-3.5 w-3.5" />
                        <span>Counter +8%</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRespondBuyerOffer('reject')}
                      className="rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {/* Live Visiting Buyer NPCs */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-400">
                  Showroom Visitors ({buyerNpcs.length})
                </h3>
                {buyerNpcs.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Walk-in buyers arrive automatically when cars are parked in your Showroom bays.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {buyerNpcs.map((npc) => {
                      const targetCar = cars.find((c) => c.uid === npc.targetCarUid);
                      return (
                        <div
                          key={npc.uid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3"
                        >
                          <div className="flex items-start gap-2.5">
                            {npc.state === 'angry_leaving' ? (
                              <UserX className="h-4 w-4 text-rose-400 mt-0.5 shrink-0" />
                            ) : (
                              <UserCheck className="h-4 w-4 text-sky-400 mt-0.5 shrink-0" />
                            )}
                            <div>
                              <p className="text-xs font-bold text-white">
                                {npc.buyerName} · {targetCar ? `${targetCar.brandDef.brand} ${targetCar.brandDef.model}` : 'Car'}
                              </p>
                              <p
                                className={`text-[11px] mt-0.5 ${
                                  npc.state === 'angry_leaving' ? 'text-rose-400' : 'text-slate-300'
                                }`}
                              >
                                {npc.state === 'approaching' && 'Walking into showroom...'}
                                {npc.state === 'inspecting' && 'Inspecting paint, tires & price tag...'}
                                {npc.state === 'offering' && `Ready to offer $${npc.offerPrice.toLocaleString()}`}
                                {npc.state === 'angry_leaving' && npc.comment}
                              </p>
                            </div>
                          </div>

                          {npc.state === 'offering' && (
                            <button
                              type="button"
                              onClick={() => onSelectBuyerNpc(npc.uid)}
                              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 shrink-0"
                            >
                              Talk
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Showroom Listed Cars with Custom Price Editor */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-400">
                  Showroom Display Bays ({showroomCars.length} / 4 Listed)
                </h3>
                {showroomCars.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-5 text-center text-xs text-slate-400">
                    No cars parked for sale yet. Inspect any owned car and choose &ldquo;Move to Showroom Bay&rdquo;.
                  </div>
                ) : (
                  showroomCars.map((car) => {
                    const estVal = computeMarketValuation(
                      car.brandDef.basePrice,
                      car.dirtLevel,
                      car.damageLevel
                    );
                    const draft = priceDrafts[car.uid] ?? car.askingPrice;
                    return (
                      <div
                        key={car.uid}
                        className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-white">
                              {car.brandDef.brand} {car.brandDef.model}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              Fair Value: <span className="font-mono-num text-emerald-400">${estVal.toLocaleString()}</span> ·
                              Dirt {Math.round(car.dirtLevel)}% · Dmg {Math.round(car.damageLevel)}%
                            </p>
                          </div>
                          <span className="font-mono-num text-sm font-bold text-blue-400">
                            ${car.askingPrice.toLocaleString()}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={500}
                            max={15000000}
                            step={100}
                            value={draft}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [car.uid]: Math.max(500, Number(e.target.value) || 0),
                              }))
                            }
                            className="flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 font-mono-num text-xs font-bold text-white focus:border-blue-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => onUpdateShowroomPrice(car.uid, draft)}
                            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
                          >
                            Set Price
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {showroomLog.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 space-y-1 text-[11px] text-slate-400">
                  <p className="font-semibold text-slate-300">Recent Showroom Activity</p>
                  {showroomLog.slice(-4).map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              )}
            </>
          )}

          {/* LUXURY CAR AUCTION */}
          {station === 'auction' && (
            <>
              {auction.car ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-amber-500/30 bg-slate-950/70 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-amber-400">
                          {auction.car.brandDef.rarity} Lot · {auction.car.brandDef.country} · {auction.car.brandDef.horsepower} HP
                        </p>
                        <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                          {auction.car.brandDef.brand} {auction.car.brandDef.model}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                          Dust {Math.round(auction.car.dirtLevel)}% · Damage {Math.round(auction.car.damageLevel)}% ·
                          Clean Value <span className="font-mono-num text-emerald-400">${auction.car.brandDef.basePrice.toLocaleString()}</span>
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-[11px] text-slate-400">Gavel Timer</span>
                        <p
                          className={`font-mono-num text-2xl font-bold ${
                            auction.timeLeftSec <= 5 ? 'text-rose-400' : 'text-amber-400'
                          }`}
                        >
                          {auction.finished ? 'SOLD' : `${auction.timeLeftSec}s`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <div>
                        <span className="text-xs text-slate-400">Current Highest Bid</span>
                        <p className="font-mono-num text-2xl font-bold text-emerald-400">
                          ${auction.currentBid.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-slate-400">Leading Bidder</span>
                        <p className="text-sm font-bold text-white">{auction.highestBidder}</p>
                      </div>
                    </div>
                  </div>

                  {/* Bid Log */}
                  <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 h-28 overflow-y-auto custom-scroll space-y-1 text-xs text-slate-300">
                    {auction.log.map((entry, idx) => (
                      <p key={idx}>{entry}</p>
                    ))}
                  </div>

                  {!auction.finished ? (
                    <div className="grid grid-cols-3 gap-2.5">
                      {[5000, 20000, 75000].map((inc) => {
                        const nextBid = auction.currentBid + inc;
                        const canBid = playerCash >= nextBid && auction.highestBidder !== 'You';
                        return (
                          <button
                            key={inc}
                            type="button"
                            disabled={!canBid}
                            onClick={() => onPlaceAuctionBid(inc)}
                            className={`rounded-xl py-3 text-xs font-bold transition-colors ${
                              canBid
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            +${(inc / 1000).toFixed(0)}k Bid
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-center text-sm font-semibold text-amber-300">
                        {auction.wonByPlayer
                          ? 'Congratulations! The car has been delivered to your Showroom / Driveway.'
                          : `Sold to ${auction.highestBidder}. Ready for the next luxury lot!`}
                      </p>
                      <button
                        type="button"
                        onClick={onStartNewAuction}
                        className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
                      >
                        Bring Next Exotic Car to Stage
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 text-center space-y-3">
                  <p className="text-sm text-slate-300">The auction stage is ready for the next high-value luxury car.</p>
                  <button
                    type="button"
                    onClick={onStartNewAuction}
                    className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Start Luxury Auction
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
