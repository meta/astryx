// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file iconCache.ts
 * @input Render requests (renderIcon options)
 * @output Exports create, a bounded LRU render cache with idle-time warming,
 *   and shared, one cache for the whole page
 * @position Internal to Lab; sits in front of renderer.ts
 *
 * A page shows the same few icons many times. The cache builds each
 * (glyph, variant, axis values, size, colours) once and shares the result,
 * so a repeat instance costs a Map lookup instead of a render.
 */

import {type RenderOptions, type RenderResult, renderIcon} from './renderer';
import type {IconColors} from '../format/types';
import {realmValue} from '../format/realm';

/**
 * A render request. `cache: false` skips the cache (for per-frame renders).
 * A request with an option the key does not know also skips the cache.
 */
export type CacheRequest = RenderOptions & {cache?: boolean};

/** The renderer a cache calls. */
export interface CacheRenderer<Result> {
  renderIcon(opts: CacheRequest): Result;
}

export interface CacheOptions<Result> {
  /** Maximum entries before the least recently used one is evicted. Default 512. */
  max?: number;
  renderer?: CacheRenderer<Result>;
}

export interface WarmOptions {
  /** Main-thread time of one slice, in ms. One build is never split, so a slice can run over by one build. */
  budgetMs?: number;
  /** Runs the next slice. Default: requestIdleCallback, else setTimeout. */
  schedule?: (fn: () => void) => void;
  now?: () => number;
}

export interface WarmHandle {
  /** Resolves with the number of renders built. */
  done: Promise<number>;
  cancel(): void;
}

export interface CacheStats {
  size: number;
  max: number;
  hits: number;
  misses: number;
  evictions: number;
}

export interface IconCache<Result> {
  render(opts: CacheRequest): Result;
  /**
   * Builds the requests that are not cached yet in idle slices, for a theme
   * switch. The page keeps the old icons until `done` resolves, then renders
   * from the cache in one cheap pass.
   */
  warm(requests: CacheRequest[], warmOptions?: WarmOptions): WarmHandle;
  /** Drops every entry when the theme version changes. */
  setTheme(version: unknown): void;
  clear(): void;
  stats(): CacheStats;
  /** The cache key of a request, or null when the request is not cacheable. */
  key(opts: CacheRequest): string | null;
}

interface ObjectIds {
  next: number;
  ids: WeakMap<object, number>;
}

function isObjectIds(value: unknown): value is ObjectIds {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as {next?: unknown}).next === 'number' &&
    (value as {ids?: unknown}).ids instanceof WeakMap
  );
}

/**
 * Every copy of this module in the page shares one id per object, so caches
 * in two copies key the same model or icon the same way.
 */
const objectIds = realmValue(
  Symbol.for('@astryxdesign/lab/topoicon/object-ids/v1'),
  (): ObjectIds => ({next: 1, ids: new WeakMap()}),
  isObjectIds,
);

/** Keys use an object's identity, so two models or icons never collide. */
function objectId(value: object | null | undefined): number {
  if (!value) {
    return 0;
  }
  let id = objectIds.ids.get(value);
  if (!id) {
    id = objectIds.next++;
    objectIds.ids.set(value, id);
  }
  return id;
}

/**
 * Every render option and colour. The types make each list complete, so a
 * new option does not compile until the key includes it.
 */
const KEYED_OPTIONS: Record<keyof RenderOptions | 'cache', true> = {
  variant: true,
  icon: true,
  weight: true,
  size: true,
  smallSizeTopology: true,
  minFeaturePx: true,
  transform: true,
  protectDots: true,
  colors: true,
  title: true,
  model: true,
  loops: true,
  quant: true,
  filledRule: true,
  liveArea: true,
  safeMargin: true,
  containment: true,
  pixelSnap: true,
  cache: true,
};
const KEYED_COLORS: Record<keyof IconColors, true> = {
  ink: true,
  secondary: true,
  wash: true,
  washOpacity: true,
};

function onlyKnownKeys(value: object, known: object): boolean {
  return Object.keys(value).every(name => Object.hasOwn(known, name));
}

/**
 * One build can take about 10 ms on a slow phone, and a slice finishes the
 * build it started, so 4 ms keeps every slice inside one 60 fps frame.
 */
const WARM_BUDGET_MS = 4;

function defaultSchedule(fn: () => void): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => fn(), {timeout: 100});
  } else {
    setTimeout(fn, 0);
  }
}

function defaultNow(): number {
  return typeof performance !== 'undefined' && performance.now
    ? performance.now()
    : Date.now();
}

/**
 * Every option enters the key as given, so a hit returns exactly the render
 * the request asks for. An object option (model, loops, filled rule) enters
 * by identity. A request with an unknown option or colour gets no key,
 * because the cache cannot know whether that option changes the output.
 */
function keyOf(opts: CacheRequest): string | null {
  const c = opts.colors || {};
  if (!onlyKnownKeys(opts, KEYED_OPTIONS) || !onlyKnownKeys(c, KEYED_COLORS)) {
    return null;
  }
  return JSON.stringify([
    objectId(opts.icon),
    opts.variant || 'outline',
    opts.weight ?? 0,
    opts.size ?? 24,
    opts.smallSizeTopology ?? null,
    opts.minFeaturePx ?? null,
    opts.protectDots === false ? 0 : 1,
    opts.transform ?? null,
    c.ink ?? null,
    c.wash ?? null,
    c.washOpacity ?? null,
    c.secondary ?? null,
    opts.title || '',
    objectId(opts.model),
    objectId(opts.loops),
    opts.quant ?? null,
    opts.filledRule === undefined ? -1 : objectId(opts.filledRule),
    opts.liveArea ?? null,
    opts.safeMargin ?? null,
    opts.containment ?? null,
    opts.pixelSnap ?? null,
  ]);
}

/** Creates a bounded cache. Without a renderer it calls renderIcon. */
export function create(options?: {max?: number}): IconCache<RenderResult>;
export function create<Result>(options: {
  max?: number;
  renderer: CacheRenderer<Result>;
}): IconCache<Result>;
export function create<Result>(
  options: CacheOptions<Result> = {},
): IconCache<Result | RenderResult> {
  const max = options.max || 512;
  const renderer: CacheRenderer<Result | RenderResult> = options.renderer || {
    renderIcon,
  };
  const map = new Map<string, Result | RenderResult>();
  let theme: unknown = null;
  let hits = 0;
  let misses = 0;
  let evictions = 0;

  function render(opts: CacheRequest): Result | RenderResult {
    const key = opts.cache === false ? null : keyOf(opts);
    if (key === null) {
      return renderer.renderIcon(opts);
    }
    const found = map.get(key);
    if (found) {
      hits++;
      // Move the entry to the most recently used end.
      map.delete(key);
      map.set(key, found);
      return found;
    }
    misses++;
    const out = renderer.renderIcon(opts);
    map.set(key, out);
    if (map.size > max) {
      map.delete(map.keys().next().value as string);
      evictions++;
    }
    return out;
  }

  function warm(
    requests: CacheRequest[],
    warmOptions: WarmOptions = {},
  ): WarmHandle {
    const budgetMs =
      warmOptions.budgetMs === undefined
        ? WARM_BUDGET_MS
        : warmOptions.budgetMs;
    const schedule = warmOptions.schedule || defaultSchedule;
    const now = warmOptions.now || defaultNow;
    const queue: CacheRequest[] = [];
    const seen = new Set<string>();
    for (const request of requests) {
      const key = request.cache === false ? null : keyOf(request);
      // Warming builds entries; a request with no key has no entry to build.
      if (key === null || map.has(key) || seen.has(key)) {
        continue;
      }
      seen.add(key);
      queue.push(request);
    }
    let cancelled = false;
    let built = 0;
    let at = 0;
    const done = new Promise<number>(resolve => {
      function slice(): void {
        if (cancelled) {
          resolve(built);
          return;
        }
        const start = now();
        while (at < queue.length) {
          render(queue[at++]);
          built++;
          if (now() - start >= budgetMs) {
            break;
          }
        }
        if (at < queue.length) {
          schedule(slice);
        } else {
          resolve(built);
        }
      }
      if (queue.length) {
        schedule(slice);
      } else {
        resolve(0);
      }
    });
    return {
      done,
      cancel: () => {
        cancelled = true;
      },
    };
  }

  return {
    render,
    warm,
    setTheme: version => {
      if (version !== theme) {
        map.clear();
        theme = version;
      }
    },
    clear: () => map.clear(),
    stats: () => ({size: map.size, max, hits, misses, evictions}),
    key: keyOf,
  };
}

function isIconCache(value: unknown): value is IconCache<RenderResult> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as {render?: unknown}).render === 'function' &&
    typeof (value as {warm?: unknown}).warm === 'function' &&
    typeof (value as {key?: unknown}).key === 'function'
  );
}

/**
 * One cache for the whole page. Every copy of this module in the page uses
 * the same cache.
 */
export const shared = realmValue(
  Symbol.for('@astryxdesign/lab/topoicon/render-cache/v1'),
  () => create(),
  isIconCache,
);
