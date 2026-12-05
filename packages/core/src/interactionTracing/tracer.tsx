// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tracer.tsx
 * @input React, sharedState, createSharedContext, the tracer contract
 * @output setInteractionTracer_experimental (public); InteractionScope,
 *   useSurfaceInteraction and useInteractionLoadingProps (internal)
 * @position The tracer slot and the interaction scope that Dialog and Spinner
 *   read. Each copy of Core in one page reads the same slot and scope
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/interactionTracing/setInteractionTracer_experimental.doc.mjs
 * - /packages/core/src/interactionTracing/tracer.test.tsx
 */

import {
  use,
  useLayoutEffect,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {createSharedContext} from '../utils/sharedContext';
import {sharedState} from '../utils/sharedRealm';
import type {
  InteractionTracer_experimental,
  TracedInteraction_experimental,
} from './types';

const tracerSlot = sharedState(
  'interaction-tracing/tracer/state',
  1,
  (): {tracer: InteractionTracer_experimental | null} => ({tracer: null}),
);

// Inside a closed or untraced modal surface, `false` means that the content
// has no interaction and starts none.
const TracedInteractionContext = createSharedContext<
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
