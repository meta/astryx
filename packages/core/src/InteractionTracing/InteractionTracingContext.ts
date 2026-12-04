// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InteractionTracingContext.ts
 * @input createSharedContext, InteractionTracer, TracedInteraction
 * @output InteractionTracerContext and TracedInteractionContext
 * @position Shared contexts for interaction tracing. Each copy of Core on
 *   one React reads the same tracer and the same interaction in scope
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/InteractionTracing/InteractionTracingProvider.tsx
 * - /packages/core/src/InteractionTracing/InteractionScope.tsx
 */

import {createSharedContext} from '../utils/sharedContext';
import type {InteractionTracer, TracedInteraction} from './types';

/** The app's tracer. Null when the app installs none. */
export const InteractionTracerContext =
  createSharedContext<InteractionTracer | null>(
    'InteractionTracerContext',
    1,
    null,
  );
InteractionTracerContext.displayName = 'InteractionTracerContext';

/** The interaction that the subtree's loaders and surfaces join. */
export const TracedInteractionContext =
  createSharedContext<TracedInteraction | null>(
    'TracedInteractionContext',
    1,
    null,
  );
TracedInteractionContext.displayName = 'TracedInteractionContext';
