import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, X } from 'lucide-react';
import { OttPlatform } from '../constants/platforms';
import { searchMovies } from '../services/api';
import { CatalogItem } from '../types/catalog';
import { MovieCard } from './MovieCard';
import { SearchModalShimmer } from './OttShimmers';

interface SearchModalProps {
  open: boolean;
  platform: OttPlatform;
  localCatalog: CatalogItem[];
  forceShimmer?: boolean;
  onClose: () => void;
  onSelectItem: (item: CatalogItem) => void;
}

const GENRE_SHORTCUTS = ['Action', 'Drama', 'Sci-Fi', 'Thriller', 'Comedy', 'Horror'];

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  platform,
  localCatalog,
  forceShimmer = false,
  onClose,
  onSelectItem,
}) => {
  const [query, setQuery] = useState('');
  const [remoteResults, setRemoteResults] = useState<CatalogItem[] | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setRemoteResults(null);
      return;
    }

    const q = query.trim();
    if (q.length < 2) {
      setRemoteResults(null);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchMovies(q, 0, 30);
        if (!cancelled) setRemoteResults(res);
      } catch {
        if (!cancelled) setRemoteResults(null);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return localCatalog.slice(0, 30);
    if (remoteResults && remoteResults.length > 0) return remoteResults;
    return localCatalog.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.overview.toLowerCase().includes(q) ||
        item.genres.some((g) => g.toLowerCase().includes(q)),
    );
  }, [localCatalog, query, remoteResults]);

  if (!open) return null;

  return (
    <div
      style={{ backgroundColor: platform.background }}
      className="fixed inset-0 z-40 flex flex-col animate-fade-in"
    >
      <header className="h-16 px-4 sm:px-6 border-b border-white/10 flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="p-2 -ml-2 rounded-full hover:bg-white/10 text-white cursor-pointer"
          title="Back"
        >
          <ArrowLeft size={20} />
        </button>

        <div
          style={{ backgroundColor: platform.surface }}
          className="flex-1 max-w-2xl h-10 px-3.5 rounded-xl border border-white/15 flex items-center gap-2.5"
        >
          <Search size={16} style={{ color: platform.color }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search titles, genres on ${platform.name}…`}
            autoFocus
            className="flex-1 bg-transparent text-white text-sm placeholder:text-white/40 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-white/60 hover:text-white cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-7xl mx-auto space-y-5">
          {forceShimmer || searching ? (
            <SearchModalShimmer platform={platform} />
          ) : (
            <>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {GENRE_SHORTCUTS.map((g) => {
                  const active = query.toLowerCase() === g.toLowerCase();
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setQuery(active ? '' : g)}
                      style={{
                        backgroundColor: active
                          ? platform.color
                          : platform.surface,
                        color:
                          active && (platform.id === 'apple' || platform.id === 'prime')
                            ? '#05070B'
                            : '#FFFFFF',
                        borderColor: active
                          ? platform.color
                          : 'rgba(255,255,255,0.1)',
                      }}
                      className="px-3.5 py-1.5 rounded-full text-xs font-bold border shrink-0 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {g}
                    </button>
                  );
                })}
              </div>

              {results.length === 0 ? (
                <div className="py-16 text-center text-white/60 text-sm">
                  No matching titles found for “{query}”.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                  {results.map((item, idx) => (
                    <MovieCard
                      key={`${item.id}-${idx}`}
                      item={item}
                      platformId={platform.id}
                      fullWidth
                      onTap={(selected) => {
                        onClose();
                        onSelectItem(selected);
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
