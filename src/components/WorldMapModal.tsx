import React from 'react';
import { Navigation, X } from 'lucide-react';
import { ZONE_WAYPOINTS } from '../data/worldLayout';
import { ZoneWaypoint } from '../types/game';

interface WorldMapModalProps {
  playerX: number;
  playerZ: number;
  onTeleport: (wp: ZoneWaypoint) => void;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  playerX,
  playerZ,
  onTeleport,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">World GPS & Fast Travel</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Drive along the paved roads or jump directly to any district.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-2.5 max-h-[75vh] overflow-y-auto custom-scroll">
          {ZONE_WAYPOINTS.map((wp) => {
            const dist = Math.round(Math.hypot(playerX - wp.x, playerZ - wp.z));
            return (
              <div
                key={wp.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3.5"
              >
                <div className="flex items-start gap-3">
                  <span
                    style={{ backgroundColor: wp.color }}
                    className="mt-1 h-3 w-3 rounded-full shrink-0"
                  />
                  <div>
                    <p className="text-sm font-bold text-white">
                      {wp.name} · <span className="font-mono-num text-xs text-slate-400">{dist}m</span>
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">{wp.description}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onTeleport(wp)}
                  className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 whitespace-nowrap shrink-0"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Go</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
