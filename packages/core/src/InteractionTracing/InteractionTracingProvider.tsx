// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InteractionTracingProvider.tsx
 * @input React, InteractionTracerContext, InteractionTracer
 * @output Exports InteractionTracingProvider and InteractionTracingProviderProps
 * @position Public provider that installs an app's tracer for every Core
 *   component in its subtree
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/InteractionTracing/index.ts
 * - /packages/core/src/InteractionTracing/InteractionTracingProvider.doc.mjs
 */

import type {ReactNode} from 'react';
import {InteractionTracerContext} from './InteractionTracingContext';
import type {InteractionTracer} from './types';

export interface InteractionTracingProviderProps {
  /**
   * The tracer that Core surfaces and loaders in the subtree call. Keep it
   * stable, for example a module-level constant: a new tracer restarts the
   * open interactions.
   */
  tracer: InteractionTracer;
  /** The subtree. */
  children: ReactNode;
}

/**
 * Connects Core components in the subtree to an app's tracing library.
 *
 * Install it once, near the app root. A Dialog then starts an interaction
 * when it opens, and a Spinner in it marks that interaction as pending. Without
 * this provider, Core starts no interaction and renders nothing more.
 *
 * @example
 * ```
 * const tracer = {
 *   startInteraction: name => myTracing.start(name),
 *   getLoadingProps: () => ({'data-loading': 'true'}),
 * };
 * <InteractionTracingProvider tracer={tracer}>
 *   <App />
 * </InteractionTracingProvider>
 * ```
 */
export function InteractionTracingProvider({
  tracer,
  children,
}: InteractionTracingProviderProps) {
  return (
    <InteractionTracerContext value={tracer}>
      {children}
    </InteractionTracerContext>
  );
}

InteractionTracingProvider.displayName = 'InteractionTracingProvider';
