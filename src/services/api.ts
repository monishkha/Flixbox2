import {
  CatalogItem,
  getImdbId,
  getTmdbId,
  LiveChannel,
  parseCatalogItem,
  SeriesEpisode,
} from '../types/catalog';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
let worldRegionMode = false;

const GLOBAL_BRANDS = new Set([
  'apple',
  'sonyliv',
  'discovery',
  'aha',
  'jiohotstar',
]);

/* -------------------------------------------------------------------------- */
/* Fast In-Memory + SessionStorage SWR Cache + Request Deduplication          */
/* -------------------------------------------------------------------------- */
interface CacheEntry<T = unknown> {
  ts: number;
  data: T;
}

const MEMORY_CACHE = new Map<string, CacheEntry>();
const INFLIGHT_MAP = new Map<string, Promise<unknown>>();
const STORAGE_PREFIX = 'flixbox_api_v2:';
const FRESH_TTL_MS = 5 * 60 * 1000; // 5 min fresh
const STALE_TTL_MS = 30 * 60 * 1000; // 30 min stale-while-revalidate

function readCache<T>(key: string): { data: T; fresh: boolean } | null {
  const now = Date.now();
  const mem = MEMORY_CACHE.get(key);
  if (mem) {
    const age = now - mem.ts;
    if (age <= STALE_TTL_MS) {
      return { data: mem.data as T, fresh: age <= FRESH_TTL_MS };
    }
    MEMORY_CACHE.delete(key);
  }

  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.ts !== 'number') return null;
    const age = now - parsed.ts;
    if (age > STALE_TTL_MS) {
      sessionStorage.removeItem(STORAGE_PREFIX + key);
      return null;
    }
    MEMORY_CACHE.set(key, parsed);
    return { data: parsed.data, fresh: age <= FRESH_TTL_MS };
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { ts: Date.now(), data };
  MEMORY_CACHE.set(key, entry);
  try {
    const serialized = JSON.stringify(entry);
    if (serialized.length < 450_000) {
      sessionStorage.setItem(STORAGE_PREFIX + key, serialized);
    }
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function setWorldRegionMode(world: boolean): void {
  worldRegionMode = world;
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | undefined>,
  worldRegionOverride?: boolean,
): string {
  const query = new URLSearchParams();
  const cleanParams: Record<string, string> = {};

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') {
        cleanParams[k] = String(v);
      }
    }
  }

  if (path.startsWith('/catalog/')) {
    const useWorld = worldRegionOverride ?? worldRegionMode;
    const brand = (cleanParams.brand ?? '').toLowerCase();
    const isGlobalBrand = GLOBAL_BRANDS.has(brand);

    if (useWorld) {
      delete cleanParams.language;
    }

    if (isGlobalBrand) {
      delete cleanParams.region;
      delete cleanParams.language;
    } else if (useWorld) {
      delete cleanParams.region;
    } else {
      cleanParams.region = 'IN';
    }
  }

  for (const [k, v] of Object.entries(cleanParams)) {
    query.set(k, v);
  }

  const qs = query.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ''}`;
}

async function fetchFreshJson<T>(url: string, cacheKey: string): Promise<T> {
  const existing = INFLIGHT_MAP.get(cacheKey);
  if (existing) return existing as Promise<T>;

  const p = (async () => {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`API HTTP ${res.status}: ${url}`);
    }
    const json = (await res.json()) as T;
    writeCache(cacheKey, json);
    return json;
  })().finally(() => {
    INFLIGHT_MAP.delete(cacheKey);
  });

  INFLIGHT_MAP.set(cacheKey, p);
  return p;
}

async function apiGet<T = unknown>(
  path: string,
  params?: Record<string, string | number | undefined>,
  worldRegionOverride?: boolean,
): Promise<T> {
  const url = buildUrl(path, params, worldRegionOverride);
  const cacheKey = url;
  const cached = readCache<T>(cacheKey);

  if (cached) {
    if (!cached.fresh) {
      // Stale-while-revalidate quietly in background
      void fetchFreshJson<T>(url, cacheKey).catch(() => {});
    }
    return cached.data;
  }

  return fetchFreshJson<T>(url, cacheKey);
}

async function apiPost<T = unknown>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data
        ? String((data as Record<string, unknown>).error)
        : `API HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

function extractItems(payload: unknown): CatalogItem[] {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as Record<string, unknown>).data ??
        (payload as Record<string, unknown>).items ??
        (payload as Record<string, unknown>).results ??
        [])
      : [];

  if (!Array.isArray(list)) return [];
  return list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry) => parseCatalogItem(entry));
}

export function peekCachedBrowse(
  type: 'movie' | 'series',
  apiBrand: string,
  tab = 'All',
  limit = 0,
  worldRegion?: boolean,
): CatalogItem[] | null {
  const params: Record<string, string | number | undefined> = {
    type,
    brand: apiBrand || 'all',
    tab: tab || 'All',
  };
  if (limit > 0) params.limit = limit;
  const url = buildUrl('/catalog/category', params, worldRegion);
  const cached = readCache<unknown>(url);
  if (!cached) return null;
  const items = extractItems(cached.data);
  return limit > 0 ? items.slice(0, limit) : items;
}

export function peekCachedLanguage(
  type: 'movie' | 'series',
  brand: string,
  language: string,
): CatalogItem[] | null {
  const url = buildUrl(
    '/catalog/category',
    {
      type,
      brand: brand || 'all',
      tab: 'All',
      language,
    },
    false,
  );
  const cached = readCache<unknown>(url);
  if (!cached) return null;
  return extractItems(cached.data);
}

export async function loadDashboardCategories(apiBrand: string): Promise<string[]> {
  try {
    const res = await apiGet<unknown>('/catalog/categories', {
      brand: apiBrand || 'none',
    });
    const list = Array.isArray(res)
      ? res
      : res && typeof res === 'object' && Array.isArray((res as Record<string, unknown>).data)
        ? ((res as Record<string, unknown>).data as unknown[])
        : [];
    const seen = new Set<string>();
    const names: string[] = [];
    for (const entry of list) {
      const label =
        typeof entry === 'string'
          ? entry
          : entry && typeof entry === 'object'
            ? String(
                (entry as Record<string, unknown>).name ??
                  (entry as Record<string, unknown>).label ??
                  '',
              )
            : '';
      if (label && !seen.has(label.toLowerCase())) {
        seen.add(label.toLowerCase());
        names.push(label);
      }
    }
    return names.length > 0 ? names : ['All'];
  } catch {
    return ['All'];
  }
}

export async function loadBrowseData(
  type: 'movie' | 'series',
  apiBrand: string,
  tab = 'All',
  limit = 0,
  worldRegion?: boolean,
): Promise<CatalogItem[]> {
  const params: Record<string, string | number | undefined> = {
    type,
    brand: apiBrand || 'all',
    tab: tab || 'All',
  };
  if (limit > 0) {
    params.limit = limit;
  }
  const data = await apiGet<unknown>('/catalog/category', params, worldRegion);
  const items = extractItems(data);
  return limit > 0 ? items.slice(0, limit) : items;
}

export async function loadLanguageData(
  type: 'movie' | 'series',
  brand: string,
  language: string,
): Promise<CatalogItem[]> {
  const data = await apiGet<unknown>(
    '/catalog/category',
    {
      type,
      brand: brand || 'all',
      tab: 'All',
      language,
    },
    false,
  );
  return extractItems(data);
}

export async function loadBrandLanguageMerged(
  apiBrand: string,
  langCode: string,
): Promise<CatalogItem[]> {
  if (langCode === 'all') {
    const [m, s] = await Promise.all([
      loadBrowseData('movie', apiBrand, 'All', 0).catch(() => []),
      loadBrowseData('series', apiBrand, 'All', 0).catch(() => []),
    ]);
    return [...m, ...s];
  }
  const [m, s] = await Promise.all([
    loadLanguageData('movie', apiBrand, langCode).catch(() => []),
    loadLanguageData('series', apiBrand, langCode).catch(() => []),
  ]);
  return [...m, ...s];
}

export async function loadAllIndianLanguages(apiBrand: string): Promise<CatalogItem[]> {
  const langs = ['hi', 'te', 'ta', 'ml'];
  const brand = apiBrand || 'none';
  const requests = langs.flatMap((l) => [
    loadLanguageData('movie', brand, l).catch(() => []),
    loadLanguageData('series', brand, l).catch(() => []),
  ]);
  const results = await Promise.all(requests);
  const merged = results.flat();
  const seen = new Set<string>();
  return merged.filter((item) => {
    const key = `${item.type}:${getTmdbId(item) || item.title.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

let prefetchStarted = false;
export function warmTopPlatformsCache(
  brands: string[],
  worldRegion: boolean,
): void {
  if (prefetchStarted) return;
  prefetchStarted = true;

  // Low-priority staggered background warming so the active tab isn't slowed down
  const queue = [...brands.filter(Boolean)];
  const step = async () => {
    const brand = queue.shift();
    if (!brand) return;
    try {
      await Promise.allSettled([
        loadBrowseData('movie', brand, 'All', 0, worldRegion),
        loadBrowseData('series', brand, 'All', 0, worldRegion),
      ]);
    } catch {
      // ignore background errors
    }
    if (queue.length > 0) {
      window.setTimeout(() => {
        void step();
      }, 280);
    }
  };

  window.setTimeout(() => {
    void step();
  }, 1600);
}

export async function searchMovies(
  query: string,
  skip = 0,
  limit = 24,
): Promise<CatalogItem[]> {
  const data = await apiGet<unknown>('/catalog/search', {
    query,
    skip,
    limit,
  });
  return extractItems(data).slice(0, limit);
}

function parseEpisodeObj(
  ep: Record<string, unknown>,
  fallbackSeason: number,
): SeriesEpisode {
  const season = Number(ep.season ?? ep.season_number ?? fallbackSeason) || fallbackSeason;
  const episode = Number(ep.episode ?? ep.episode_number ?? 1) || 1;
  const rawTitle = String(ep.title ?? ep.name ?? '').trim();
  const title =
    rawTitle && !rawTitle.includes('${') && !rawTitle.includes('{episode}')
      ? rawTitle
      : `Episode ${episode}`;
  return {
    season,
    episode,
    title,
    overview: String(ep.overview ?? ep.description ?? ''),
    thumbnail: String(ep.still_path ?? ep.thumbnail ?? ep.image ?? ''),
    url: String(ep.url ?? ep.link ?? ''),
    durationMin: Number(ep.runtime) || undefined,
  };
}

export async function loadSeriesDetail(
  item: CatalogItem,
): Promise<{ seasons: number[]; episodes: SeriesEpisode[] }> {
  const raw = item.raw ?? {};
  const episodes: SeriesEpisode[] = [];

  if (Array.isArray(raw.seasons)) {
    for (const sVal of raw.seasons) {
      if (!sVal || typeof sVal !== 'object') continue;
      const sObj = sVal as Record<string, unknown>;
      const sNum = Number(sObj.season_number ?? sObj.season ?? 1) || 1;
      if (Array.isArray(sObj.episodes)) {
        for (const epVal of sObj.episodes) {
          if (epVal && typeof epVal === 'object') {
            episodes.push(parseEpisodeObj(epVal as Record<string, unknown>, sNum));
          }
        }
      }
    }
  }

  if (episodes.length === 0 && Array.isArray(raw.episodes)) {
    for (const epVal of raw.episodes) {
      if (epVal && typeof epVal === 'object') {
        episodes.push(parseEpisodeObj(epVal as Record<string, unknown>, 1));
      }
    }
  }

  if (episodes.length === 0 && Array.isArray(raw.videos)) {
    for (const epVal of raw.videos) {
      if (epVal && typeof epVal === 'object') {
        episodes.push(parseEpisodeObj(epVal as Record<string, unknown>, 1));
      }
    }
  }

  const seasons = Array.from(new Set(episodes.map((e) => e.season))).sort(
    (a, b) => a - b,
  );
  return { seasons, episodes };
}

export async function loadLiveTvChannels(): Promise<LiveChannel[]> {
  const data = await apiGet<Record<string, unknown>>('/live-tv/channels');
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray(data.channels)
      ? data.channels
      : Array.isArray(data.data)
        ? data.data
        : [];

  return rawList
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((ch, idx) => {
      const streamUrl = String(ch.streamUrl ?? ch.url ?? '').trim();
      return {
        id: String(ch.id ?? `ch-${idx}`),
        name: String(ch.name ?? 'Live Channel'),
        category: String(ch.category ?? 'General'),
        logo: String(ch.logo ?? ''),
        streamUrl,
        url: streamUrl,
      };
    })
    .filter((ch) => Boolean(ch.url));
}

export interface PlaybackCandidate {
  url: string;
  directUrl: string;
  provider: string;
  quality?: string;
  contentType?: string;
  isHls: boolean;
}

function encodeB64UrlUtf8(obj: Record<string, string>): string {
  try {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function buildStreamProxyUrl(
  rawUrl: string,
  headers?: Record<string, unknown>,
): string {
  const qs = new URLSearchParams({ url: rawUrl });
  if (headers && typeof headers === 'object') {
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      if (typeof v === 'string' && v.trim()) {
        clean[k] = v.trim();
      }
    }
    if (Object.keys(clean).length > 0) {
      const encoded = encodeB64UrlUtf8(clean);
      if (encoded) qs.set('h', encoded);
    }
  }
  return `${API_BASE}/stream-proxy?${qs.toString()}`;
}

interface RawPlaybackSource {
  url?: unknown;
  provider?: unknown;
  quality?: unknown;
  contentType?: unknown;
  description?: unknown;
  headers?: unknown;
  status?: unknown;
  verified?: unknown;
}

function isHlsStream(url: string, contentType: string): boolean {
  const u = url.toLowerCase();
  const ct = contentType.toLowerCase();
  return (
    ct.includes('mpegurl') ||
    ct.includes('m3u8') ||
    /\.m3u8(\?|$)/i.test(u)
  );
}

function scoreSourceForBrowser(src: RawPlaybackSource): number {
  const url = String(src.url ?? '').toLowerCase();
  const ct = String(src.contentType ?? '').toLowerCase();
  const desc = String(src.description ?? '').toLowerCase();
  const prov = String(src.provider ?? '').toLowerCase();
  const quality = String(src.quality ?? '').toLowerCase();

  let score = 0;

  if (isHlsStream(url, ct)) score += 160;
  else if (ct.includes('video/mp4') || /\.mp4(\?|$)/i.test(url)) score += 140;
  else if (ct.includes('video/webm') || /\.webm(\?|$)/i.test(url)) score += 110;
  else if (ct.includes('octet-stream')) score += 30;

  // Matroska / HEVC frequently fail to decode audio/video cleanly in browser <video>
  if (ct.includes('matroska') || ct.includes('mkv') || /\.mkv(\?|$)/i.test(url) || desc.includes('.mkv')) {
    score -= 170;
  }
  if (desc.includes('hevc') || desc.includes('h.265') || desc.includes('x265')) {
    score -= 90;
  }
  if (desc.includes('x264') || desc.includes('avc') || desc.includes('h.264')) {
    score += 45;
  }
  if (desc.includes('aac') || desc.includes('mp4a')) {
    score += 20;
  }
  if (desc.includes('ac3') || desc.includes('eac3') || desc.includes('dts')) {
    score -= 45;
  }

  if (quality.includes('1080')) score += 35;
  else if (quality.includes('720')) score += 28;
  else if (quality.includes('4k') || quality.includes('2160')) score += 18;

  if (prov.includes('hdhub') || prov.includes('stravo') || prov.includes('r2')) score += 15;
  if (url.includes('pixeldrain') && ct.includes('matroska')) score -= 60;
  if (src.verified === true) score += 15;
  if (src.status === 200 || src.status === 206) score += 10;

  return score;
}

function buildCandidatesFromSources(sources: RawPlaybackSource[]): PlaybackCandidate[] {
  const valid = sources.filter(
    (s) => typeof s?.url === 'string' && /^https?:\/\//i.test(String(s.url)),
  );
  const ranked = [...valid].sort(
    (a, b) => scoreSourceForBrowser(b) - scoreSourceForBrowser(a),
  );

  const out: PlaybackCandidate[] = [];
  const seen = new Set<string>();

  for (const s of ranked) {
    const rawUrl = String(s.url).trim();
    if (!rawUrl || seen.has(rawUrl)) continue;
    seen.add(rawUrl);

    const ct = String(s.contentType ?? '');
    const hls = isHlsStream(rawUrl, ct);
    const hdrObj =
      s.headers && typeof s.headers === 'object'
        ? (s.headers as Record<string, unknown>)
        : undefined;
    const hasCustomHeaders =
      Boolean(hdrObj) &&
      Object.values(hdrObj ?? {}).some(
        (v) => typeof v === 'string' && v.trim().length > 0,
      );

    // Always proxy HLS (.m3u8) and header-protected MP4 streams so CORS & Referer work cleanly
    const needsProxy = hasCustomHeaders || hls;
    const proxyUrl = buildStreamProxyUrl(rawUrl, hdrObj);

    const providerLabel = [
      String(s.provider ?? '').trim(),
      String(s.quality ?? '').trim(),
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 56);

    out.push({
      url: needsProxy ? proxyUrl : rawUrl,
      directUrl: rawUrl,
      provider: providerLabel || 'Stream Ready',
      quality: String(s.quality ?? '') || undefined,
      contentType: ct || undefined,
      isHls: hls,
    });

    // If primary is direct, also add a proxied fallback right behind in case CDN blocks browser CORS/IP
    if (!needsProxy && out.length < 18) {
      out.push({
        url: proxyUrl,
        directUrl: rawUrl,
        provider: `${providerLabel || 'Stream'} (Relay)`,
        quality: String(s.quality ?? '') || undefined,
        contentType: ct || undefined,
        isHls: hls,
      });
    }
  }

  return out;
}

export async function resolvePlaybackCandidates(
  item: CatalogItem,
  season?: number,
  episode?: number,
): Promise<PlaybackCandidate[]> {
  const isSeries =
    (season !== undefined && episode !== undefined) ||
    item.type === 'series' ||
    item.raw.media_type === 'tv' ||
    Boolean(item.raw.first_air_date);

  const resolvedSeason = isSeries ? season ?? 1 : undefined;
  const resolvedEpisode = isSeries ? episode ?? 1 : undefined;
  const imdbId = getImdbId(item);
  const yearNum = Number(item.year);

  const body: Record<string, unknown> = {
    type: isSeries ? 'tv' : 'movie',
    title: item.title,
  };
  if (item.year) {
    body.year = Number.isFinite(yearNum) && yearNum > 0 ? yearNum : item.year;
  }
  if (isSeries) {
    body.season = resolvedSeason;
    body.episode = resolvedEpisode;
  }

  if (imdbId) {
    body.imdbId = imdbId;

    // 1. Prefer multi-source endpoint so Chrome gets HLS/MP4 instead of MKV/HEVC
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await apiPost<Record<string, unknown>>(
          '/playback/imdb/sources',
          body,
        );
        if (res.status === 'processing' && attempt < 2) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        if (Array.isArray(res.sources) && res.sources.length > 0) {
          const ranked = buildCandidatesFromSources(
            res.sources as RawPlaybackSource[],
          );
          if (ranked.length > 0) return ranked;
        }
        if (typeof res.url === 'string' && res.url) {
          return buildCandidatesFromSources([res as unknown as RawPlaybackSource]);
        }
        break;
      } catch {
        break;
      }
    }

    // 2. Fallback to single-source /playback/imdb
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await apiPost<Record<string, unknown>>('/playback/imdb', body);
        if (res.status === 'processing' && attempt < 2) {
          await new Promise((r) => setTimeout(r, 900));
          continue;
        }
        if (res.ok === true && typeof res.url === 'string' && res.url) {
          return buildCandidatesFromSources([
            {
              url: res.url,
              provider: res.provider,
              headers: res.headers,
              contentType: res.contentType,
            },
          ]);
        }
        break;
      } catch {
        break;
      }
    }
  }

  // 3. Fallback to /playback/addon (uses itemId + catalog metadata when imdbId is missing or failed)
  const addonBody: Record<string, unknown> = {
    ...body,
    itemId: item.id,
    catalogId: String(item.raw?.catalog_id ?? item.raw?.catalogId ?? ''),
    catalogType: String(item.raw?.catalog_type ?? (isSeries ? 'series' : 'movie')),
  };
  delete addonBody.imdbId;

  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await apiPost<Record<string, unknown>>(
      '/playback/addon',
      addonBody,
    );
    if (result.status === 'processing' && attempt < 2) {
      await new Promise((r) => setTimeout(r, 900));
      continue;
    }
    if (Array.isArray(result.sources) && result.sources.length > 0) {
      const ranked = buildCandidatesFromSources(
        result.sources as RawPlaybackSource[],
      );
      if (ranked.length > 0) return ranked;
    }
    if (
      result.ok === true &&
      result.status === 'ready' &&
      typeof result.url === 'string' &&
      result.url
    ) {
      return buildCandidatesFromSources([
        {
          url: result.url,
          provider: result.provider,
          headers: result.headers,
          contentType: result.contentType,
        },
      ]);
    }
    throw new Error(
      String(
        result.error ??
          result.reason ??
          'Playback source unavailable for this title.',
      ),
    );
  }

  throw new Error('Playback source unavailable for this title.');
}

export async function resolvePlaybackSource(
  item: CatalogItem,
  season?: number,
  episode?: number,
): Promise<{ url: string; provider: string }> {
  const candidates = await resolvePlaybackCandidates(item, season, episode);
  return {
    url: candidates[0].url,
    provider: candidates[0].provider,
  };
}
