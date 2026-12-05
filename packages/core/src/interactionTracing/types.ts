// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file types.ts
 * @input React types
 * @output InteractionTracer_experimental, TracedInteraction_experimental,
 *   InteractionScopeHostProps_experimental
 * @position The experimental contract between Core components and an app's
 *   tracing library: Core calls it, and the app implements it
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/interactionTracing/setInteractionTracer_experimental.doc.mjs
 * - /packages/core/src/index.ts
 */

import type {ComponentType, ReactNode} from 'react';

/**
 * One operation that the app's tracing library measures, for example a
 * dialog open. Core keeps the value and gives it back to the tracer. It is
 * opaque to Core apart from its optional `cancel`, which Core calls.
 *
 * @experimental It can change or be removed in a patch release.
 */
export interface TracedInteraction_experimental {
  /**
   * Core calls this when the surface that started the interaction stops
   * owning it: the surface closes, unmounts or becomes inline, an interaction
   * comes into scope above it, or the surface renders with another tracer. A
   * tracer ignores the call when the interaction already ended.
   */
  cancel?(): void;
}

/**
 * Props that the tracer's optional `Scope` component receives.
 *
 * @experimental It can change or be removed in a patch release.
 */
export interface InteractionScopeHostProps_experimental {
  /** The interaction in scope, or null when there is none. */
  interaction: TracedInteraction_experimental | null;
  children: ReactNode;
}

/**
 * Connects Core components to an app's tracing library. Set it with
 * setInteractionTracer_experimental. Without a tracer, Core starts no
 * interaction and renders nothing more.
 *
 * @experimental It can change or be removed in a patch release.
 */
export interface InteractionTracer_experimental {
  /**
   * Starts an interaction when a modal Dialog opens with no interaction in
   * scope, unless the Dialog is inside a closed or untraced modal Dialog.
   * Return null to leave the open untraced.
   */
  startInteraction(name: 'dialog.open'): TracedInteraction_experimental | null;
  /**
   * Returns the data attributes that mark a Spinner in the scope of
   * `interaction` as pending work.
   */
  getLoadingProps?(
    interaction: TracedInteraction_experimental,
  ): Readonly<Record<`data-${string}`, string>> | undefined;
  /**
   * Observes the element that shows the content of `interaction`. Return a
   * function that stops the observation, or undefined.
   */
  trackSurface?(
    interaction: TracedInteraction_experimental,
    element: HTMLElement,
  ): (() => void) | undefined;
  /**
   * Wraps the content of each traced surface, so the tracing library can give
   * that content its own React context. Core renders it also when the
   * interaction is null, so the content keeps its place in the tree.
   */
  Scope?: ComponentType<InteractionScopeHostProps_experimental>;
}
