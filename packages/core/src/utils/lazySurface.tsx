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
 * A failed load is marked for `LazySurfaceBoundary`, which can let it load
 * again: the surface keeps the failure until then, so React's own retry of
 * the render sees the same failure instead of starting another load. Render
 * it inside a `LazySurfaceBoundary`.
 */
export function lazySurface<T extends ComponentType<never>>(
  load: () => Promise<{default: T}>,
): T {
  const create = (): T => {
    const surface = lazy(async () => {
      try {
        return (await load()) as unknown as {default: ComponentType<object>};
      } catch (error) {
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
  /** A new value (a new intent) renders the surface again, so it loads again. */
  resetKey?: unknown;
  children?: ReactNode;
}

interface LazySurfaceBoundaryState {
  hasFailed: boolean;
  error: unknown;
}

/**
 * Renders a lazy surface in Suspense. When the surface's load fails, it shows
 * the fallback, warns once in development builds, and keeps the rest of the
 * page mounted. A new `resetKey` tries the surface again. An error
 * that is not a failed load passes up the tree, as before.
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
    if (retryOf(error) !== null) {
      warnOnce(
        `lazy-surface:${this.props.component}`,
        this.props.component,
        'Part of this component could not load, so it is not shown. A later use tries again.',
      );
    }
  }

  // A new intent lets a failed surface load again, then renders it.
  componentDidUpdate(previous: LazySurfaceBoundaryProps): void {
    if (
      this.state.hasFailed &&
      !Object.is(previous.resetKey, this.props.resetKey)
    ) {
      retryOf(this.state.error)?.();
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
