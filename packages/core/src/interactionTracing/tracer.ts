// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tracer.ts
 * @input React, sharedState, createSharedContext, the tracer contract
 * @output setInteractionTracer_experimental (public); the tracer slot, the
 *   interaction context and useInteractionLoadingProps (internal)
 * @position The tracer slot and the interaction scope that loaders such as
 *   Spinner read. Each copy of Core in one page reads the same slot and scope.
 *   Surface code lives in surface.tsx, so a page that loads only a loader
 *   loads none of it
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/interactionTracing/surface.tsx
 * - /packages/core/src/interactionTracing/setInteractionTracer_experimental.doc.mjs
 * - /packages/core/src/interactionTracing/tracer.test.tsx
 */

import {use} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import {sharedState} from '../utils/sharedRealm';
import type {
  InteractionTracer_experimental,
  TracedInteraction_experimental,
} from './types';

export const tracerSlot = sharedState(
  'interaction-tracing/tracer/state',
  1,
  (): {tracer: InteractionTracer_experimental | null} => ({tracer: null}),
);

// Inside a closed or untraced modal surface, `false` means that the content
// has no interaction and starts none.
export const TracedInteractionContext = createSharedContext<
  TracedInteraction_experimental | false | null
>('InteractionContext', 1, null);

/**
 * Sets the tracer that Core components call, or removes it with null.
 *
 * Call it once, before the app renders. Components read the tracer when they
 * render; a change does not render them again.
 *
 * @experimental It can change or be removed in a patch release.
 *
 * @example
 * ```
 * setInteractionTracer_experimental({
 *   startInteraction: name => myTracing.start(name),
 *   getLoadingProps: () => ({'data-loading': 'true'}),
 * });
 * ```
 */
export function setInteractionTracer_experimental(
  tracer: InteractionTracer_experimental | null,
): void {
  tracerSlot.tracer = tracer;
}

/**
 * Returns the tracer's attributes that mark a loader as pending work of the
 * interaction in scope, or undefined when no tracer or no interaction applies.
 */
export function useInteractionLoadingProps():
  Readonly<Record<`data-${string}`, string>> | undefined {
  const interaction = use(TracedInteractionContext);
  return interaction
    ? tracerSlot.tracer?.getLoadingProps?.(interaction)
    : undefined;
}
