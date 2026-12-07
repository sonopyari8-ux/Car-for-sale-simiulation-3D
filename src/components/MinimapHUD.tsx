import React from 'react';
import {
  BookOpen,
  Compass,
  Navigation,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MAP_PLAYABLE_RADIUS, ZONE_WAYPOINTS } from '../data/worldLayout';
import { PlayerProgress, WorldCarInstance } from '../types/game';
import { PlayerTelemetry } from './GameViewport';

interface MinimapHUDProps {
  progress: PlayerProgress;
  telemetry: PlayerTelemetry;
  cars: WorldCarInstance[];
  isDriving: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenCatalog: () => void;
  onOpenGps: () => void;
}

export const MinimapHUD: React.FC<MinimapHUDProps> = ({
  progress,
  telemetry,
  cars,
  isDriving,
  muted,
  onToggleMute,
  onOpenCatalog,
  onOpenGps,
}) => {
  const ownedCount = cars.filter((c) => c.ownership === 'player').length;

  // Map [-R..R] into [0..100]%
  const toPct = (val: number) => 50 + (val / (MAP_PLAYABLE_RADIUS * 1.08)) * 46;

  const px = toPct(telemetry.x);
  const pz = toPct(telemetry.z);
  const headingDeg = (-telemetry.yaw * 180) / Math.PI;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between p-3 sm:p-4 gap-3">
      {/* Top-Left: Clean Dealership HUD Bar */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3 rounded-xl border border-white/15 bg-slate-950/88 px-3.5 py-2.5 shadow-xl">
        <div className="flex flex-col">
          <span className="text-[11px] font-medium text-slate-400">Cash Balance</span>
          <span className="font-mono-num text-base sm:text-lg font-bold text-emerald-400">
            ${progress.cash.toLocaleString()}
          </span>
        </div>

        <div className="h-7 w-px bg-white/10" />

        <div className="flex items-center gap-3 text-xs text-slate-300">
          <div>
            <span className="text-slate-400">Day </span>
            <span className="font-mono-num font-bold text-white">{progress.day}</span>
          </div>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <div>
            <span className="text-slate-400">Garage </span>
            <span className="font-mono-num font-bold text-sky-400">{ownedCount}</span>
          </div>
          <span aria-hidden="true" className="hidden sm:inline text-slate-600">·</span>
          <div className="hidden sm:block">
            <span className="text-slate-400">Sold </span>
            <span className="font-mono-num font-bold text-amber-400">{progress.carsSold}</span>
          </div>
        </div>

        <div className="h-7 w-px bg-white/10 hidden sm:block" />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenCatalog}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800/90 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-400" />
            <span>95 Brands</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-800/90 text-slate-200 hover:bg-slate-700"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Top-Right: Live GPS Minimap + Speedometer */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={onOpenGps}
          title="Open World Map & Fast Travel"
          className="group relative h-28 w-28 sm:h-32 sm:w-32 overflow-hidden rounded-2xl border-2 border-white/20 bg-slate-950/90 shadow-xl hover:border-sky-400/70 transition-colors"
        >
          {/* Boundary circle */}
          <div className="absolute inset-2 rounded-full border border-white/15 bg-emerald-950/35" />

          {/* Outer Ring Highway Loop */}
          <div className="absolute inset-4 rounded-sm border border-slate-600/80" />

          {/* Road cross */}
          <div className="absolute left-1/2 top-2 bottom-2 w-1 -translate-x-1/2 bg-slate-700/75" />
          <div className="absolute top-[48%] left-2 right-2 h-1 -translate-y-1/2 bg-slate-700/75" />

          {/* Zone markers */}
          {ZONE_WAYPOINTS.map((z) => (
            <div
              key={z.id}
              style={{
                left: `${toPct(z.x)}%`,
                top: `${toPct(z.z)}%`,
                backgroundColor: z.color,
              }}
              className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80"
            />
          ))}

          {/* Player owned cars */}
          {cars
            .filter((c) => c.ownership === 'player')
            .map((c) => (
              <div
                key={c.uid}
                style={{
                  left: `${toPct(c.position.x)}%`,
                  top: `${toPct(c.position.z)}%`,
                }}
                className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-sky-300"
              />
            ))}

          {/* Player arrow */}
          <div
            style={{
              left: `${px}%`,
              top: `${pz}%`,
              transform: `translate(-50%, -50%) rotate(${headingDeg}deg)`,
            }}
            className="absolute flex items-center justify-center text-white drop-shadow"
          >
            <Navigation className="h-3.5 w-3.5 fill-white text-slate-950" />
          </div>

          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-slate-950/85 py-0.5 text-[10px] font-semibold text-sky-300">
            <Compass className="h-2.5 w-2.5" />
            <span>MAP</span>
          </div>
        </button>

        {isDriving && (
          <div className="rounded-xl border border-white/15 bg-slate-950/90 px-3 py-1.5 text-right shadow-lg">
            <span className="font-mono-num text-xl font-bold text-white">
              {Math.round(telemetry.speedKmh)}
            </span>
            <span className="ml-1 text-[11px] font-semibold text-slate-400">KM/H</span>
          </div>
        )}
      </div>
    </div>
  );
};
