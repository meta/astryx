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

/** A render request. `cache: false` skips the cache (for per-frame renders). */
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
  key(opts: CacheRequest): string;
}

let nextId = 1;
const ids = new WeakMap<object, number>();

/** Keys use the icon object's identity, so two models never collide. */
function iconId(icon: object): number {
  let id = ids.get(icon);
  if (!id) {
    id = nextId++;
    ids.set(icon, id);
  }
  return id;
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

function round(x: number | null | undefined, step: number): number {
  return Math.round((x || 0) / step) * step;
}

/** Weight, roundness and size are rounded so that animation frames between theme values do not flood the cache. */
function keyOf(opts: CacheRequest): string {
  const c = opts.colors || {};
  return [
    iconId(opts.icon),
    opts.variant || 'outline',
    round(opts.weight, 0.001).toFixed(3),
    Math.round(opts.size || 24),
    opts.roundness === undefined ? '' : round(opts.roundness, 0.01).toFixed(2),
    opts.protectDots === false ? 0 : 1,
    opts.transform ? opts.transform.join(',') : '',
    c.ink || '',
    c.wash || '',
    c.washOpacity === undefined ? '' : c.washOpacity,
    c.secondary || '',
    opts.title || '',
  ].join('|');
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
    if (opts.cache === false) {
      return renderer.renderIcon(opts);
    }
    const key = keyOf(opts);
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
      const key = keyOf(request);
      if (map.has(key) || seen.has(key)) {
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

/** One cache for the whole page. */
export const shared = create();
