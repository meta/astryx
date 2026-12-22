// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Measuring the inspector's registrations (docs/showcase/inspector.md): each live registration's host measured in
 * window coordinates (`measureInWindow`), dropped when it has no size, lies wholly outside the given bounds, sits in
 * a mounted but unfocused screen (an inactive tab, a screen under a pushed one) or under a view with opacity 0. The
 * result is plain data, so an overlay in another JavaScript runtime (an embedder) can draw it too.
 */
import type {InspectHost, InspectRegistry} from './registry';
import {reportUnknownProps} from '../../../platform/src/warnings';

/** One measured registration (window coordinates, points). */
export interface InspectSnapshotItem {
  readonly id: number;
  readonly name: string;
  readonly parentId: number | null;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly variant?: string;
  readonly size?: string;
}

export interface InspectBounds {
  readonly width: number;
  readonly height: number;
}

export interface MeasureOptions {
  /**
   * Skip hosts that draw nothing although they have layout: inside a screen that is mounted but not focused (an inactive
   * tab, a screen under a pushed one), or under a view whose opacity is 0 (a glyph that fades in during a drag). Default
   * true. See `isHostHidden`.
   */
  readonly skipHidden?: boolean;
}

/** The navigation object a screen provides (React Navigation's shape), as far as this check reads it. */
interface ScreenNavigation {
  isFocused(): boolean;
  navigate: unknown;
}

interface FiberLike {
  type?: unknown;
  return?: FiberLike | null;
  memoizedProps?: {value?: unknown; style?: unknown} | null;
}

/** One measuring pass's verdicts per React fiber, so hosts that share ancestors walk them once. */
export type HiddenCache = Map<object, boolean>;

/** The opacity a style ends up with (later entries win, as in StyleSheet.flatten); Animated values at their value. */
function effectiveOpacity(style: unknown): number | undefined {
  if (Array.isArray(style)) {
    let result: number | undefined;
    for (const entry of style) {
      const value = effectiveOpacity(entry);
      if (value !== undefined) {
        result = value;
      }
    }
    return result;
  }
  if (style === null || typeof style !== 'object') {
    return undefined;
  }
  const opacity = (style as {opacity?: unknown}).opacity;
  if (typeof opacity === 'number') {
    return opacity;
  }
  if (
    opacity !== null &&
    typeof opacity === 'object' &&
    typeof (opacity as {__getValue?: unknown}).__getValue === 'function'
  ) {
    const value = (opacity as {__getValue: () => unknown}).__getValue();
    return typeof value === 'number' ? value : undefined;
  }
  return undefined;
}

/** A fiber's own verdict: a navigation context value that is not focused, or a host view with opacity 0. */
function fiberHides(fiber: FiberLike): boolean {
  const props = fiber.memoizedProps;
  if (!props) {
    return false;
  }
  const value = props.value as Partial<ScreenNavigation> | null | undefined;
  if (
    value &&
    typeof value === 'object' &&
    typeof value.isFocused === 'function' &&
    typeof value.navigate === 'function'
  ) {
    try {
      if (value.isFocused() === false) {
        return true;
      }
    } catch {
      // A navigation object that cannot answer counts as focused.
    }
  }
  return typeof fiber.type === 'string' && effectiveOpacity(props.style) === 0;
}

/**
 * Whether a host draws nothing although it has layout. Lab heuristic: React Native's element keeps its React
 * instance handle (`__internalInstanceHandle`, what the DevTools read); the walk up its owners asks a context value
 * shaped like a React Navigation `navigation` object `isFocused()`, and reads each host view's committed `opacity`. No
 * navigation library is imported; without the handle (as in Jest) every host counts as drawn. Pass one `cache` per
 * measuring pass: ancestors shared by many hosts are walked once.
 */
export function isHostHidden(
  host: InspectHost,
  cache: HiddenCache = new Map(),
): boolean {
  const visited: object[] = [];
  let fiber =
    (host as {__internalInstanceHandle?: FiberLike}).__internalInstanceHandle ??
    null;
  let hidden = false;
  for (let depth = 0; fiber && depth < 10000; depth += 1) {
    const known = cache.get(fiber);
    if (known !== undefined) {
      hidden = known;
      break;
    }
    visited.push(fiber);
    if (fiberHides(fiber)) {
      hidden = true;
      break;
    }
    fiber = fiber.return ?? null;
  }
  // Below a hiding fiber everything is hidden; above it nothing was found, so only the walked part is recorded.
  for (const each of visited) {
    cache.set(each, hidden);
  }
  return hidden;
}

/** Whether a host sits inside a mounted but unfocused screen (or under a view with opacity 0): `isHostHidden`. */
export function isInUnfocusedScreen(host: InspectHost): boolean {
  return isHostHidden(host);
}

/** Hosts that do not call back within this are skipped (a detached host on some platforms never answers). */
const MEASURE_TIMEOUT_MS = 250;

function measureHost(
  host: InspectHost,
): Promise<{x: number; y: number; width: number; height: number} | null> {
  return new Promise(resolve => {
    if (typeof host.measureInWindow !== 'function') {
      resolve(null);
      return;
    }
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(null);
      }
    }, MEASURE_TIMEOUT_MS);
    try {
      host.measureInWindow((x, y, width, height) => {
        if (done) {
          return;
        }
        done = true;
        clearTimeout(timer);
        resolve({x, y, width, height});
      });
    } catch {
      done = true;
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/** Whether a rect with this geometry is visible within `bounds` (some area on screen). */
export function isOnScreen(
  rect: {x: number; y: number; width: number; height: number},
  bounds: InspectBounds,
): boolean {
  if (!(rect.width > 0 && rect.height > 0)) {
    return false;
  }
  return (
    rect.x < bounds.width &&
    rect.y < bounds.height &&
    rect.x + rect.width > 0 &&
    rect.y + rect.height > 0
  );
}

/**
 * Measures every live registration, in registration order (outer first), keeping those on screen within `bounds`.
 * A kept item whose parent was culled points at its nearest kept ancestor.
 */
export async function measureInspectables(
  registry: InspectRegistry,
  bounds: InspectBounds,
  options: MeasureOptions = {},
): Promise<InspectSnapshotItem[]> {
  if (__DEV__) {
    reportUnknownProps('measureInspectables', options);
  }
  let skip = options.skipHidden;
  skip ??= true;
  const cache: HiddenCache = new Map();
  const registrations = registry
    .list()
    .filter(
      registration =>
        !(
          skip &&
          registration.ref.current &&
          isHostHidden(registration.ref.current, cache)
        ),
    );
  const rects = await Promise.all(
    registrations.map(registration =>
      registration.ref.current
        ? measureHost(registration.ref.current)
        : Promise.resolve(null),
    ),
  );
  const parents = new Map(
    registrations.map(registration => [registration.id, registration.parentId]),
  );
  const kept = new Set<number>();
  const items: InspectSnapshotItem[] = [];
  registrations.forEach((registration, index) => {
    const rect = rects[index];
    if (!rect || !isOnScreen(rect, bounds)) {
      return;
    }
    kept.add(registration.id);
    items.push({
      id: registration.id,
      name: registration.name,
      parentId: registration.parentId,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      ...(registration.variant !== undefined
        ? {variant: registration.variant}
        : null),
      ...(registration.size !== undefined ? {size: registration.size} : null),
    });
  });
  const nearestKept = (id: number | null): number | null => {
    let current = id;
    for (let depth = 0; current !== null && depth < 4096; depth += 1) {
      if (kept.has(current)) {
        return current;
      }
      current = parents.get(current) ?? null;
    }
    return null;
  };
  return items.map(item =>
    item.parentId === null || kept.has(item.parentId)
      ? item
      : {...item, parentId: nearestKept(item.parentId)},
  );
}
