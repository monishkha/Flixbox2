import { useCallback, useEffect, useRef, useState } from 'react';
import { Columns2, Eye, RotateCw, Sparkles } from 'lucide-react';
import { ExploreAllModal } from './components/ExploreAllModal';
import { LiveTvView } from './components/LiveTvView';
import { MovieDetailModal } from './components/MovieDetailModal';
import { NexaMovixHome } from './components/NexaMovixHome';
import { OttPlatformHome } from './components/OttPlatformHome';
import { OttRail } from './components/OttRail';
import { OttSplashOverlay } from './components/OttSplashOverlay';
import { SearchModal } from './components/SearchModal';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { OTT_PLATFORMS, OttPlatform } from './constants/platforms';
import { setWorldRegionMode } from './services/api';
import {
  loadContinueWatching,
  loadSavedIds,
  loadWorldRegionPref,
  persistSavedIds,
  saveWorldRegionPref,
} from './services/storage';
import {
  CatalogItem,
  ContinueWatchingEntry,
  SeriesEpisode,
  getTmdbId,
  isSeriesItem,
  parseCatalogItem,
} from './types/catalog';

interface PlayerSession {
  title: string;
  item: CatalogItem;
  platformId: string;
  season?: number;
  episode?: number;
  seriesEpisodes: SeriesEpisode[];
  initialPositionMs: number;
  directUrl?: string;
  isLive?: boolean;
}

type ShimmerViewMode = 'live' | 'shimmer' | 'compare';

export default function App() {
  const [platform, setPlatform] = useState<OttPlatform>(OTT_PLATFORMS[0]);
  const [viewMode, setViewMode] = useState<ShimmerViewMode>('live');
  const [reloadTrigger, setReloadTrigger] = useState(0);

  const [splashState, setSplashState] = useState<{
    platform: OttPlatform;
    isAppLaunch: boolean;
  } | null>({ platform: OTT_PLATFORMS[0], isAppLaunch: true });

  const [worldRegion, setWorldRegion] = useState<boolean>(() => {
    const initial = loadWorldRegionPref();
    setWorldRegionMode(initial);
    return initial;
  });

  const [savedIds, setSavedIds] = useState<Set<string>>(() => loadSavedIds());
  const [continueWatching, setContinueWatching] = useState<ContinueWatchingEntry[]>(
    () => loadContinueWatching(),
  );

  const [searchState, setSearchState] = useState<{
    open: boolean;
    catalog: CatalogItem[];
  }>({ open: false, catalog: [] });

  const [exploreState, setExploreState] = useState<{
    open: boolean;
    title: string;
    items: CatalogItem[];
  }>({ open: false, title: '', items: [] });

  const [detailState, setDetailState] = useState<{
    item: CatalogItem;
    resume?: ContinueWatchingEntry;
  } | null>(null);

  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(null);
  const detailOpenRef = useRef(false);
  const playerOpenRef = useRef(false);
  const closingViaButtonRef = useRef(false);
  detailOpenRef.current = Boolean(detailState);
  playerOpenRef.current = Boolean(playerSession);

  const refreshContinueWatching = useCallback(() => {
    setContinueWatching(loadContinueWatching());
  }, []);

  useEffect(() => {
    setWorldRegionMode(worldRegion);
    saveWorldRegionPref(worldRegion);
  }, [worldRegion]);

  // Phone hardware Back / Browser Back stack synchronization
  useEffect(() => {
    const onPopState = (ev: PopStateEvent) => {
      if (closingViaButtonRef.current) {
        closingViaButtonRef.current = false;
        return;
      }
      const st = (ev.state as { modal?: string } | null)?.modal;
      if (playerOpenRef.current && st !== 'player') {
        refreshContinueWatching();
        setPlayerSession(null);
        return;
      }
      if (detailOpenRef.current && st !== 'detail' && st !== 'player') {
        setDetailState(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [refreshContinueWatching]);

  const handleSelectPlatform = useCallback(
    (next: OttPlatform) => {
      if (next.id === platform.id) return;
      setPlatform(next);
      setDetailState(null);
      setExploreState({ open: false, title: '', items: [] });
      setSearchState({ open: false, catalog: [] });
      if (viewMode === 'live' && next.id !== 'live_tv') {
        setSplashState({ platform: next, isAppLaunch: false });
      } else {
        setSplashState(null);
      }
    },
    [platform.id, viewMode],
  );

  const handleToggleSaved = useCallback((item: CatalogItem) => {
    const tmdbId = getTmdbId(item);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tmdbId) || next.has(item.id)) {
        next.delete(tmdbId);
        next.delete(item.id);
      } else {
        if (tmdbId) next.add(tmdbId);
        if (item.id) next.add(item.id);
      }
      persistSavedIds(next);
      return next;
    });
  }, []);

  const findResumeEntry = useCallback(
    (item: CatalogItem, platformId: string): ContinueWatchingEntry | undefined => {
      const tmdbId = getTmdbId(item);
      const series = isSeriesItem(item);
      return continueWatching.find(
        (c) =>
          c.platformId === platformId &&
          c.id === tmdbId &&
          isSeriesItem(parseCatalogItem(c.item)) === series,
      );
    },
    [continueWatching],
  );

  const openDetail = useCallback(
    (item: CatalogItem, explicitResume?: ContinueWatchingEntry) => {
      const resume = explicitResume ?? findResumeEntry(item, platform.id);
      if (!detailOpenRef.current) {
        try {
          window.history.pushState({ modal: 'detail' }, '');
        } catch {
          // ignore sandbox history restriction
        }
      }
      setDetailState({ item, resume });
    },
    [findResumeEntry, platform.id],
  );

  const openPlayer = useCallback((session: PlayerSession) => {
    if (!playerOpenRef.current) {
      try {
        window.history.pushState({ modal: 'player' }, '');
      } catch {
        // ignore sandbox history restriction
      }
    }
    setPlayerSession(session);
  }, []);

  const closeDetailUi = useCallback(() => {
    const currentModal = (window.history.state as { modal?: string } | null)?.modal;
    setDetailState(null);
    if (currentModal === 'detail') {
      closingViaButtonRef.current = true;
      window.history.back();
    }
  }, []);

  const closePlayerUi = useCallback(() => {
    const currentModal = (window.history.state as { modal?: string } | null)?.modal;
    refreshContinueWatching();
    setPlayerSession(null);
    if (currentModal === 'player') {
      closingViaButtonRef.current = true;
      window.history.back();
    }
  }, [refreshContinueWatching]);

  const isItemSaved = (item: CatalogItem) =>
    savedIds.has(getTmdbId(item)) || savedIds.has(item.id);

  const renderPlatformView = (forceShimmer: boolean) => {
    if (platform.id === 'desiflix') {
      return (
        <NexaMovixHome
          platform={platform}
          worldRegion={worldRegion}
          onToggleWorldRegion={() => setWorldRegion((w) => !w)}
          continueWatching={continueWatching}
          savedIds={savedIds}
          onSelectPlatform={handleSelectPlatform}
          onOpenSearch={(catalog) => setSearchState({ open: true, catalog })}
          onOpenDetail={(item, resume) => openDetail(item, resume)}
          onResumeEntry={(entry, item) =>
            openPlayer({
              title: item.title,
              item,
              platformId: 'desiflix',
              season: entry.season,
              episode: entry.episode,
              seriesEpisodes: [],
              initialPositionMs: entry.positionMs || 0,
            })
          }
          onExploreAll={(title, items) =>
            setExploreState({ open: true, title, items })
          }
          forceShimmer={forceShimmer}
          suppressShimmer={Boolean(splashState)}
          reloadTrigger={reloadTrigger}
        />
      );
    }

    if (platform.id === 'live_tv') {
      return (
        <LiveTvView
          onPlayChannel={(ch, asItem) =>
            openPlayer({
              title: ch.name,
              item: asItem,
              platformId: 'live_tv',
              seriesEpisodes: [],
              initialPositionMs: 0,
              directUrl: ch.url,
              isLive: true,
            })
          }
          forceShimmer={forceShimmer}
          reloadTrigger={reloadTrigger}
        />
      );
    }

    return (
      <OttPlatformHome
        platform={platform}
        worldRegion={worldRegion}
        onToggleWorldRegion={() => setWorldRegion((w) => !w)}
        continueWatching={continueWatching}
        savedIds={savedIds}
        onToggleSaved={handleToggleSaved}
        onOpenSearch={(catalog) => setSearchState({ open: true, catalog })}
        onOpenDetail={(item, resume) => openDetail(item, resume)}
        onResumeEntry={(entry, item) =>
          openPlayer({
            title: item.title,
            item,
            platformId: platform.id,
            season: entry.season,
            episode: entry.episode,
            seriesEpisodes: [],
            initialPositionMs: entry.positionMs || 0,
          })
        }
        onExploreAll={(title, items) =>
          setExploreState({ open: true, title, items })
        }
        forceShimmer={forceShimmer}
        suppressShimmer={Boolean(splashState)}
        reloadTrigger={reloadTrigger}
      />
    );
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#07060F] text-[#F5F6FA] flex flex-col lg:flex-row">
      {/* Desktop / TV Vertical OTT Rail */}
      <div className="hidden lg:flex h-full">
        <OttRail selected={platform} onSelected={handleSelectPlatform} vertical />
      </div>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
        {/* Mobile / Tablet Horizontal OTT Rail */}
        <div className="lg:hidden">
          <OttRail selected={platform} onSelected={handleSelectPlatform} />
        </div>

        {viewMode === 'compare' ? (
          <div className="flex-1 grid grid-cols-1 xl:grid-cols-2 min-h-0 divide-y xl:divide-y-0 xl:divide-x divide-white/15">
            <div className="flex flex-col min-w-0 min-h-0 relative">
              <div className="px-4 py-1.5 bg-[#0C0E18] border-b border-white/10 flex items-center justify-between text-[11px] font-bold text-white/75 shrink-0">
                <span>{platform.name} — Live UI</span>
                <span style={{ color: platform.color }}>Populated</span>
              </div>
              <div className="flex-1 flex flex-col min-h-0">
                {renderPlatformView(false)}
              </div>
            </div>
            <div className="flex flex-col min-w-0 min-h-0 relative">
              <div className="px-4 py-1.5 bg-[#0C0E18] border-b border-white/10 flex items-center justify-between text-[11px] font-bold text-white/75 shrink-0">
                <span>{platform.name} — 1:1 Shimmer UI</span>
                <span style={{ color: platform.color }}>Skeleton Match</span>
              </div>
              <div className="flex-1 flex flex-col min-h-0">
                {renderPlatformView(true)}
              </div>
            </div>
          </div>
        ) : (
          renderPlatformView(viewMode === 'shimmer')
        )}

        {/* Shimmer Mode Inspector Dock */}
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1 p-1.5 rounded-2xl bg-[#0D101B]/95 border border-white/15 shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setViewMode('live')}
            style={{
              backgroundColor: viewMode === 'live' ? platform.color : 'transparent',
              color:
                viewMode === 'live' &&
                (platform.id === 'apple' || platform.id === 'prime')
                  ? '#05070B'
                  : viewMode === 'live'
                    ? '#FFFFFF'
                    : '#9CA3AF',
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eye size={14} />
            <span>Live UI</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('shimmer')}
            style={{
              backgroundColor:
                viewMode === 'shimmer' ? platform.color : 'transparent',
              color:
                viewMode === 'shimmer' &&
                (platform.id === 'apple' || platform.id === 'prime')
                  ? '#05070B'
                  : viewMode === 'shimmer'
                    ? '#FFFFFF'
                    : '#9CA3AF',
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles size={14} />
            <span>Shimmer</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('compare')}
            style={{
              backgroundColor:
                viewMode === 'compare' ? platform.color : 'transparent',
              color:
                viewMode === 'compare' &&
                (platform.id === 'apple' || platform.id === 'prime')
                  ? '#05070B'
                  : viewMode === 'compare'
                    ? '#FFFFFF'
                    : '#9CA3AF',
            }}
            className="hidden sm:flex px-3 py-1.5 rounded-xl text-xs font-bold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Columns2 size={14} />
            <span>1:1 Compare</span>
          </button>

          <span className="h-4 w-px bg-white/15 mx-0.5" />

          <button
            type="button"
            onClick={() => {
              setViewMode('live');
              setReloadTrigger((n) => n + 1);
            }}
            className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-white/80 hover:text-white hover:bg-white/10 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Replay natural loading shimmer"
          >
            <RotateCw size={13} />
            <span className="hidden sm:inline">Replay</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      <SearchModal
        open={searchState.open}
        platform={platform}
        localCatalog={searchState.catalog}
        forceShimmer={viewMode === 'shimmer'}
        onClose={() => setSearchState({ open: false, catalog: [] })}
        onSelectItem={(item) => openDetail(item)}
      />

      <ExploreAllModal
        open={exploreState.open}
        title={exploreState.title}
        items={exploreState.items}
        platformId={platform.id}
        accentColor={platform.color}
        forceShimmer={viewMode === 'shimmer'}
        onClose={() => setExploreState({ open: false, title: '', items: [] })}
        onSelectItem={(item) => openDetail(item)}
      />

      {detailState && (
        <MovieDetailModal
          item={detailState.item}
          platform={platform}
          isSaved={isItemSaved(detailState.item)}
          resumeEntry={detailState.resume}
          forceShimmer={viewMode === 'shimmer'}
          onToggleSaved={handleToggleSaved}
          onClose={closeDetailUi}
          onSelectRelated={(rel) => openDetail(rel)}
          onPlay={({
            item,
            season,
            episode,
            seriesEpisodes,
            initialPositionMs,
          }) =>
            openPlayer({
              title: item.title,
              item,
              platformId: platform.id,
              season,
              episode,
              seriesEpisodes,
              initialPositionMs,
            })
          }
        />
      )}

      {playerSession && (
        <VideoPlayerModal
          title={playerSession.title}
          item={playerSession.item}
          platformId={playerSession.platformId}
          season={playerSession.season}
          episode={playerSession.episode}
          seriesEpisodes={playerSession.seriesEpisodes}
          initialPositionMs={playerSession.initialPositionMs}
          directUrl={playerSession.directUrl}
          isLive={playerSession.isLive}
          onProgressSaved={refreshContinueWatching}
          onClose={closePlayerUi}
          onPlayNextEpisode={(next) =>
            setPlayerSession((prev) =>
              prev
                ? {
                    ...prev,
                    title: prev.item.title,
                    season: next.season,
                    episode: next.episode,
                    initialPositionMs: 0,
                  }
                : null,
            )
          }
        />
      )}

      {splashState && (
        <OttSplashOverlay
          platform={splashState.platform}
          isAppLaunch={splashState.isAppLaunch}
          onDone={() => setSplashState(null)}
        />
      )}
    </div>
  );
}
