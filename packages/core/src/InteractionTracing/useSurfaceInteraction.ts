// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useSurfaceInteraction.ts
 * @input React, InteractionTracerContext, TracedInteractionContext
 * @output Exports useSurfaceInteraction
 * @position Internal hook for a Core surface (Dialog) that opens and closes.
 *   Not exported from the package
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/InteractionTracing/InteractionTracing.test.tsx
 */

import {use, useLayoutEffect, useState, type RefObject} from 'react';
import {
  InteractionTracerContext,
  TracedInteractionContext,
} from './InteractionTracingContext';
import type {InteractionName, TracedInteraction} from './types';

/**
 * Returns the interaction that an open surface belongs to, or null.
 *
 * An open surface joins the interaction in scope. With none in scope, it
 * starts its own through the tracer, and cancels it when it closes or
 * unmounts. The tracer also observes `surfaceRef`'s element while the
 * interaction runs.
 */
export function useSurfaceInteraction(
  name: InteractionName,
  isOpen: boolean,
  surfaceRef: RefObject<HTMLElement | null>,
): TracedInteraction | null {
  const tracer = use(InteractionTracerContext);
  const inherited = use(TracedInteractionContext);
  const [owned, setOwned] = useState<TracedInteraction | null>(null);

  // Syncs the app's tracer with the surface's open state. The start runs in a
  // layout effect, not in render, so a render that React discards starts
  // nothing. The update lands before the browser paints, and the subtree then
  // renders in the new interaction's scope.
  useLayoutEffect(() => {
    if (tracer == null || !isOpen || inherited != null) {
      return;
    }
    const started = tracer.startInteraction(name);
    if (started == null) {
      return;
    }
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- the interaction starts on the commit that opens the surface, and its subtree must render in that interaction's scope
    setOwned(started);
    return () => {
      started.cancel?.();
      setOwned(null);
    };
  }, [tracer, name, isOpen, inherited]);

  const interaction = isOpen ? (inherited ?? owned) : null;

  // Syncs the app's tracer with the surface element while the interaction
  // runs, so the tracer can observe the content that the user sees.
  useLayoutEffect(() => {
    const element = surfaceRef.current;
    if (
      tracer?.trackSurface == null ||
      interaction == null ||
      element == null
    ) {
      return;
    }
    return tracer.trackSurface(interaction, element);
  }, [tracer, interaction, surfaceRef]);

  return interaction;
}
