// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file lazySurface.tsx
 * @input A function that imports a surface's component on demand
 * @output Exports `lazySurface`, a lazy component that loads again after a
 *   failed load, and `LazySurfaceBoundary`, which shows a surface's fallback
 *   when its load fails instead of passing the failure up the tree
 * @position Internal utility for the surfaces that load through `React.lazy`.
 *   A failed lazy load throws while React renders. With no boundary, the error
 *   reaches the root, and React unmounts the whole app.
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

// A symbol from the global registry, so a boundary from one copy of Core
// knows a failure that another copy's surface marked.
const LOAD_FAILED = Symbol.for('astryx.lazySurface.loadFailed');

// The errors browsers and bundlers raise for a chunk that did not download.
// A module that throws while it runs raises its own error, which is not one.
const DOWNLOAD_FAILURE =
  /dynamically imported module|importing a module script failed|loading (?:css )?chunk [^ ]+ failed/i;

function isDownloadFailure(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current instanceof Error; depth++) {
    if (
      current.name === 'ChunkLoadError' ||
      DOWNLOAD_FAILURE.test(current.message)
    ) {
      return true;
    }
    current = current.cause;
  }
  return false;
}

// The mark holds the function that lets the failed surface load again.
function markLoadFailure(error: unknown, retry: () => void): Error {
  if (typeof error === 'object' && error !== null) {
    try {
      Object.defineProperty(error, LOAD_FAILED, {value: retry});
      return error as Error;
    } catch {
      // A frozen error takes no mark; a wrapper carries it.
    }
  }
  const wrapped = new Error('A lazy surface did not load.', {cause: error});
  Object.defineProperty(wrapped, LOAD_FAILED, {value: retry});
  return wrapped;
}

function retryOf(error: unknown): (() => void) | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }
  const retry = (error as Record<symbol, unknown>)[LOAD_FAILED];
  return typeof retry === 'function' ? (retry as () => void) : null;
}

/**
 * A component that loads its module on first render, as `React.lazy` does.
 * A failed download is marked for `LazySurfaceBoundary`. The surface keeps
 * the failure until that boundary has caught it, so React's own retry of the
 * render sees the same failure instead of starting another download; then
 * the next render downloads again. Render it inside a `LazySurfaceBoundary`.
 */
export function lazySurface<T extends ComponentType<never>>(
  load: () => Promise<{default: T}>,
): T {
  const create = (): T => {
    const surface = lazy(async () => {
      try {
        return (await load()) as unknown as {default: ComponentType<object>};
      } catch (error) {
        if (!isDownloadFailure(error)) {
          throw error;
        }
        throw markLoadFailure(error, () => {
          if (current === surface) {
            current = create();
          }
        });
      }
    }) as unknown as T;
    return surface;
  };
  let current = create();
  function LazySurface(props: object) {
    return createElement(current as ComponentType<object>, props);
  }
  return LazySurface as unknown as T;
}

interface LazySurfaceBoundaryProps {
  /** The component the development warning names. */
  component: string;
  /** Shows while the surface loads and after its load fails. Default: nothing. */
  fallback?: ReactNode;
  /**
   * The surface's open state. After a failed download, the next open (a new
   * truthy value) renders the surface again, so it downloads again. Without
   * it, the fallback stays until the page reloads.
   */
  resetKey?: unknown;
  /** Called when the download fails, for example to close the surface's host. */
  onLoadFailure?: () => void;
  children?: ReactNode;
}

interface LazySurfaceBoundaryState {
  hasFailed: boolean;
  error: unknown;
}

/**
 * Renders a lazy surface in Suspense. When the surface's download fails, it
 * shows the fallback, calls `onLoadFailure`, warns once in development builds,
 * and keeps the rest of the page mounted. The next truthy `resetKey` tries
 * the surface again. Any other error passes up the tree, as before.
 */
export class LazySurfaceBoundary extends Component<
  LazySurfaceBoundaryProps,
  LazySurfaceBoundaryState
> {
  constructor(props: LazySurfaceBoundaryProps) {
    super(props);
    this.state = {hasFailed: false, error: null};
  }

  static getDerivedStateFromError(
    error: unknown,
  ): Partial<LazySurfaceBoundaryState> {
    return {hasFailed: true, error};
  }

  componentDidCatch(error: unknown): void {
    const retry = retryOf(error);
    if (retry === null) {
      return;
    }
    // Caught, so the next render of the surface downloads again.
    retry();
    warnOnce(
      `lazy-surface:${this.props.component}`,
      this.props.component,
      this.props.resetKey === undefined
        ? 'Part of this component could not load, so it is not shown. A page reload tries again.'
        : 'Part of this component could not load, so it is not shown. The next open tries again.',
    );
    this.props.onLoadFailure?.();
  }

  // The next open renders a failed surface again.
  componentDidUpdate(previous: LazySurfaceBoundaryProps): void {
    if (
      this.state.hasFailed &&
      !Object.is(previous.resetKey, this.props.resetKey) &&
      Boolean(this.props.resetKey)
    ) {
      this.setState({hasFailed: false, error: null});
    }
  }

  render(): ReactNode {
    const {fallback = null} = this.props;
    if (this.state.hasFailed) {
      if (retryOf(this.state.error) === null) {
        throw this.state.error;
      }
      return fallback;
    }
    return <Suspense fallback={fallback}>{this.props.children}</Suspense>;
  }
}
