import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Play, Radio, RefreshCw, Search, Tv } from 'lucide-react';
import { OTT_PLATFORMS } from '../constants/platforms';
import { loadLiveTvChannels } from '../services/api';
import { CatalogItem, LiveChannel } from '../types/catalog';
import { OttBrandMark } from './OttRail';
import { LiveTvShimmer } from './OttShimmers';

interface LiveTvViewProps {
  onPlayChannel: (ch: LiveChannel, asItem: CatalogItem) => void;
  forceShimmer?: boolean;
  reloadTrigger?: number;
}

export const LiveTvView: React.FC<LiveTvViewProps> = ({
  onPlayChannel,
  forceShimmer = false,
  reloadTrigger = 0,
}) => {
  const livePlatform =
    OTT_PLATFORMS.find((p) => p.id === 'live_tv') ?? OTT_PLATFORMS[9];

  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [category, setCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchChannels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await loadLiveTvChannels();
      setChannels(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load Live TV channels.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChannels();
  }, [fetchChannels, reloadTrigger]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of channels) {
      const cat = c.category.trim() || 'General';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    const topCats = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)
      .slice(0, 10);
    return ['All', ...topCats];
  }, [channels]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels
      .filter((c) => {
        if (category !== 'All' && c.category !== category) return false;
        if (
          q &&
          !c.name.toLowerCase().includes(q) &&
          !c.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 120);
  }, [channels, category, query]);

  const toCatalogItem = (ch: LiveChannel): CatalogItem => ({
    id: `live-${ch.id}`,
    tmdbId: ch.id,
    type: 'live',
    title: ch.name,
    overview: ch.category,
    year: '',
    voteAverage: null,
    posterPath: ch.logo,
    backdropPath: ch.logo,
    genres: [ch.category],
    platforms: ['live_tv'],
    originalLanguage: '',
    raw: { stream_url: ch.url, is_live: true },
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#07060F]">
      <header className="h-14 px-4 sm:px-6 bg-[#0B0D17]/95 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <OttBrandMark platform={livePlatform} size={32} />
          <span className="hidden md:inline text-[11px] font-bold tracking-wider uppercase text-[#94A3B8] truncate">
            Live News, Sports & Channels
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#111522] border border-white/10">
            <Search size={14} className="text-[#37E0C0]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search channels…"
              className="bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none w-36 md:w-48"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#37E0C0] px-2">
            <Radio size={14} />
            <span className="tabular-nums">{channels.length}</span>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto pb-12">
        {forceShimmer || loading ? (
          <LiveTvShimmer platform={livePlatform} />
        ) : error ? (
          <div className="h-80 flex flex-col items-center justify-center text-center px-6 gap-4">
            <p className="text-white/80 text-sm">{error}</p>
            <button
              type="button"
              onClick={fetchChannels}
              className="px-5 py-2.5 rounded-xl bg-[#37E0C0] text-[#05070B] font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw size={15} />
              Retry
            </button>
          </div>
        ) : (
          <div className="p-4 sm:p-6 space-y-6">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {categories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#37E0C0]/20 text-[#37E0C0] border-[#37E0C0]'
                        : 'bg-[#111522] text-[#94A3B8] border-white/10 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onPlayChannel(ch, toCatalogItem(ch))}
                  className="group text-left rounded-xl border border-white/10 hover:border-[#37E0C0]/60 overflow-hidden bg-[#111522] transition-all cursor-pointer focus:outline-none"
                >
                  <div className="relative aspect-video p-3 flex flex-col justify-between bg-gradient-to-br from-[#162033] via-[#0B0F1A] to-[#07060F]">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-black tracking-wider">
                        LIVE
                      </span>
                      <span className="px-2 py-0.5 rounded bg-black/50 border border-white/15 text-white/85 text-[10px] font-bold">
                        {ch.category}
                      </span>
                    </div>

                    <div className="flex items-center justify-center flex-1 py-2">
                      {ch.logo ? (
                        <img
                          src={ch.logo}
                          alt={ch.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="max-h-14 max-w-[140px] object-contain"
                        />
                      ) : (
                        <Tv size={32} className="text-[#37E0C0]/70" />
                      )}
                    </div>

                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/35">
                      <span className="w-11 h-11 rounded-full bg-[#37E0C0] text-[#05070B] flex items-center justify-center shadow-lg">
                        <Play size={18} className="fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5">
                    <h3 className="text-white font-bold text-sm truncate">
                      {ch.name}
                    </h3>
                    <p className="text-[#94A3B8] text-xs truncate mt-0.5">
                      {ch.category} · Live Stream
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
