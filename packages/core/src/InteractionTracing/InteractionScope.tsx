// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InteractionScope.tsx
 * @input React, InteractionTracerContext, TracedInteractionContext
 * @output Exports InteractionScope and InteractionScopeProps
 * @position Public component that puts one interaction in scope for a
 *   subtree; Core surfaces use it for the interactions they start
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/InteractionTracing/index.ts
 * - /packages/core/src/InteractionTracing/InteractionScope.doc.mjs
 */

import {use, type ReactNode} from 'react';
import {
  InteractionTracerContext,
  TracedInteractionContext,
} from './InteractionTracingContext';
import type {TracedInteraction} from './types';

export interface InteractionScopeProps {
  /** The interaction that the subtree joins, or null for none. */
  interaction: TracedInteraction | null;
  /** The subtree. */
  children: ReactNode;
}

/**
 * Puts an interaction in scope for its subtree.
 *
 * Core loaders in the subtree mark this interaction as pending, and Core
 * surfaces in it join this interaction instead of starting their own. Use it
 * to give Core components an interaction that your code started, for example
 * a page load or a click that opens a composed card.
 *
 * @example
 * ```
 * <InteractionScope interaction={pageLoad}>
 *   <Page />
 * </InteractionScope>
 * ```
 */
export function InteractionScope({
  interaction,
  children,
}: InteractionScopeProps) {
  const HostScope = use(InteractionTracerContext)?.Scope;
  return (
    <TracedInteractionContext value={interaction}>
      {HostScope == null ? (
        children
      ) : (
        <HostScope interaction={interaction}>{children}</HostScope>
      )}
    </TracedInteractionContext>
  );
}

InteractionScope.displayName = 'InteractionScope';
