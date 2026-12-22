// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lazySurface.ts
 * @input A function that imports a surface's component on demand
 * @output Exports `lazySurface`, a lazy component that loads again after a
 *   failed import; `LazySurfaceBoundary`, which shows a surface's fallback
 *   when its import fails instead of passing the failure up; and
 *   `lazyLoadWhenIdle`, which starts a load once the page has loaded and the
 *   browser is idle
 * @position Internal utility for the surfaces that load on demand. A failed
 *   lazy load throws while React renders; with no boundary, the error reaches
 *   the root, and React unmounts the whole app. The idle load serves any
 *   deferred surface's preload, not only those that load through `React.lazy`.
 */

import {
  Component,
  createElement,
  lazy,
  Suspense,
  type ComponentType,
  type ReactNode,
} from 'react';
import {warnOnce} from './devWarning';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

// Each failed import of a `lazySurface`, with the functions that let each
// surface that failed with it load again: surfaces that share one chunk request
// fail with one error. Only these errors are caught; an error while the
// surface renders is not.
// Per copy of Core on purpose: see this binding's entry in
// `scripts/shared-identity.baseline.json`.
const retries = new WeakMap<object, (() => void)[]>();

/**
 * A component that loads its module on first render, as `React.lazy` does.
 * The surface keeps a failed import until a `LazySurfaceBoundary` has caught
 * it, so React's own retry of the render sees the same failure instead of
 * starting another download. After that, the next render imports again.
 */
export function lazySurface<T extends ComponentType<never>>(
  load: () => Promise<{default: T}>,
): T {
  let current: ComponentType<object>;
  const importSurface = (async () =>
    load().catch((error: unknown) => {
      retries.set(error as object, [
        ...(retries.get(error as object) ?? []),
        create,
      ]);
      throw error;
    })) as unknown as () => Promise<{default: ComponentType<object>}>;
  const create = () => (current = lazy(importSurface));
  create();
  return ((props: object) => createElement(current, props)) as unknown as T;
}

interface LazySurfaceBoundaryProps {
  /** Shows while the surface loads and after its import fails. */
  fallback?: ReactNode;
  /**
   * After a failed import, a change to a truthy value (the next open or
   * intent) renders the surface again, so it imports again.
   */
  resetKey?: unknown;
  /** Called when the import fails. */
  onLoadFailure?: () => void;
  children?: ReactNode;
}

/**
 * Renders a `lazySurface` in Suspense. When its import fails, it shows the
 * fallback, calls `onLoadFailure`, warns once in development builds, and keeps
 * the rest of the page mounted. Any other error passes up the tree.
 */
export class LazySurfaceBoundary extends Component<
  LazySurfaceBoundaryProps,
  {failure?: [unknown]}
> {
  state: {failure?: [unknown]} = {};

  static getDerivedStateFromError(error: unknown) {
    return {failure: [error]};
  }

  componentDidCatch(error: unknown): void {
    const retry = retries.get(error as object);
    if (retry) {
      retry.forEach(create => create());
      if (process.env.NODE_ENV !== 'production') {
        const detail = error instanceof Error ? error.message : String(error);
        warnOnce(
          `lazy-surface:${detail}`,
          'LazySurfaceBoundary',
          `Part of a component did not load, so it is not shown: ${detail}`,
        );
      }
      this.props.onLoadFailure?.();
    }
  }

  componentDidUpdate(previous: LazySurfaceBoundaryProps): void {
    const {resetKey} = this.props;
    if (this.state.failure && resetKey && previous.resetKey !== resetKey) {
      this.setState({failure: undefined});
    }
  }

  render(): ReactNode {
    const {failure} = this.state;
    const {fallback} = this.props;
    if (!failure) {
      return createElement(Suspense, {fallback}, this.props.children);
    }
    if (!retries.has(failure[0] as object)) {
      throw failure[0];
    }
    return fallback;
  }
}

/**
 * Starts `load` once the page has loaded and the browser is idle, so a
 * deferred surface is ready before its first intent. The page's own load goes
 * first. Without `requestIdleCallback`, a short timer starts the load. Call it
 * only in the browser: after mount, or when a module loads behind a check for
 * `window`. Never call it in the server or hydrating render.
 * @returns a function that cancels the load if it has not started
 */
export function lazyLoadWhenIdle(load: () => void): () => void {
  let cancel = () => {};
  const startWhenIdle = () => {
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(load, {timeout: 5000});
      cancel = () => window.cancelIdleCallback(handle);
    } else {
      const handle = window.setTimeout(load, 1);
      cancel = () => window.clearTimeout(handle);
    }
  };
  if (document.readyState === 'complete') {
    startWhenIdle();
  } else {
    window.addEventListener('load', startWhenIdle, {once: true});
    cancel = () => window.removeEventListener('load', startWhenIdle);
  }
  return () => cancel();
}
