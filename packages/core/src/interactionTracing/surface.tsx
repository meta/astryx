// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file surface.tsx
 * @input React, the tracer slot and interaction context from tracer.ts
 * @output InteractionScope and useSurfaceInteraction (internal)
 * @position Surface code for interaction tracing: a surface that opens and
 *   closes (Dialog) starts or joins an interaction and scopes its content
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/interactionTracing/tracer.ts
 * - /packages/core/src/interactionTracing/tracer.test.tsx
 */

import {
  use,
  useLayoutEffect,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {TracedInteractionContext, tracerSlot} from './tracer';
import type {TracedInteraction_experimental} from './types';

/** Puts `interaction` in scope for the subtree, inside the tracer's Scope. */
export function InteractionScope({
  interaction,
  children,
}: {
  interaction: TracedInteraction_experimental | false | null;
  children: ReactNode;
}) {
  const HostScope = tracerSlot.tracer?.Scope;
  return (
    <TracedInteractionContext value={interaction}>
      {HostScope == null ? (
        children
      ) : (
        <HostScope interaction={interaction || null}>{children}</HostScope>
      )}
    </TracedInteractionContext>
  );
}

/**
 * Returns the interaction that a surface's content belongs to, or false when
 * the content belongs to none.
 *
 * An inline surface is not an operation: its content keeps the interaction in
 * scope. A closed surface shows nothing, so its content belongs to none. An
 * open surface joins the interaction in scope. With none in scope, it starts
 * its own through the tracer, unless it is inside a closed or untraced modal
 * surface: there it starts none.
 */
export function useSurfaceInteraction(
  name: 'dialog.open',
  isOpen: boolean,
  isInline: boolean,
  surfaceRef: RefObject<HTMLElement | null>,
): TracedInteraction_experimental | false | null {
  const {tracer} = tracerSlot;
  const inherited = use(TracedInteractionContext);
  const [owned, setOwned] = useState<TracedInteraction_experimental | null>(
    null,
  );

  // Syncs the app's tracer with the open surface: it starts or joins an
  // interaction and lets the tracer observe the surface element. A callback
  // ref cannot do this, because the element stays attached while the surface
  // is closed.
  useLayoutEffect(() => {
    if (tracer == null || !isOpen || isInline || inherited === false) {
      return;
    }
    const started = inherited == null ? tracer.startInteraction(name) : null;
    const interaction = inherited ?? started;
    if (interaction == null) {
      return;
    }
    if (started != null) {
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- the content renders in the scope of the interaction that the open commit starts
      setOwned(started);
    }
    const element = surfaceRef.current;
    const stopTracking = element && tracer.trackSurface?.(interaction, element);
    return () => {
      stopTracking?.();
      if (started != null) {
        started.cancel?.();
        setOwned(null);
      }
    };
  }, [tracer, name, isOpen, isInline, inherited, surfaceRef]);

  if (isInline) {
    return inherited;
  }
  return (isOpen && (inherited || owned)) || false;
}
