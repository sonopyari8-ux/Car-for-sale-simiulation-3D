import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CAR_BRANDS } from '../data/carBrands';

interface BrandCatalogModalProps {
  onClose: () => void;
}

export const BrandCatalogModal: React.FC<BrandCatalogModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'all' | 'market' | 'village' | 'auction'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CAR_BRANDS.filter((b) => {
      const matchesQuery =
        !q ||
        b.brand.toLowerCase().includes(q) ||
        b.model.toLowerCase().includes(q) ||
        b.country.toLowerCase().includes(q);
      const matchesZone = zoneFilter === 'all' || b.spawnPool.includes(zoneFilter);
      return matchesQuery && matchesZone;
    });
  }, [query, zoneFilter]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Global Automotive Encyclopedia ({CAR_BRANDS.length} Brands)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Every brand spawns dynamically across the Car Market, Oakwood Village, and Grand Auction.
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

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 border-b border-white/10 px-5 py-3 bg-slate-950/40">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brand, model, or country..."
              className="w-full rounded-lg border border-white/15 bg-slate-950 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
            {(['all', 'market', 'village', 'auction'] as const).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize whitespace-nowrap shrink-0 transition-colors ${
                  zoneFilter === z
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {z === 'all' ? 'All Zones' : z}
              </button>
            ))}
          </div>
        </div>

        {/* Brand Grid */}
        <div className="p-5 overflow-y-auto custom-scroll grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5 flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: item.paintColor }}
                      className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                    />
                    <span className="font-display font-bold text-white text-sm truncate">
                      {item.brand}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 shrink-0">
                    {item.rarity}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">{item.model}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {item.country} · {item.bodyStyle} · {item.horsepower} HP
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs">
                <span className="font-mono-num font-bold text-emerald-400">
                  ${item.basePrice.toLocaleString()}
                </span>
                <span className="text-[11px] text-sky-400 capitalize">
                  {item.spawnPool.join(' / ')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
