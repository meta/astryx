// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file types.ts
 * @input React types
 * @output InteractionTracer, TracedInteraction, InteractionName,
 *   InteractionLoadingProps, InteractionScopeHostProps
 * @position The contract between Core components and an app's tracing
 *   library: Core calls it, and the app implements it
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/InteractionTracing/index.ts
 * - /packages/core/src/InteractionTracing/InteractionTracingProvider.doc.mjs
 */

import type {ComponentType, ReactNode} from 'react';

/** The operations a Core surface starts when no interaction is in scope. */
export type InteractionName = 'dialog.open';

/**
 * One operation that the app's tracing library measures, for example a
 * dialog open. Core keeps the value and gives it back to the tracer. Core
 * reads no field of it.
 */
export interface TracedInteraction {
  /**
   * Core calls this when the surface that started the interaction closes or
   * unmounts. A tracer ignores the call when the interaction already ended.
   */
  cancel?(): void;
}

/** Data attributes that a blocking loader renders while its interaction runs. */
export type InteractionLoadingProps = Readonly<
  Record<`data-${string}`, string>
>;

/** Props that the tracer's optional `Scope` component receives. */
export interface InteractionScopeHostProps {
  /** The interaction in scope, or null when there is none. */
  interaction: TracedInteraction | null;
  children: ReactNode;
}

/**
 * Connects Core components to an app's tracing library. Install one with
 * InteractionTracingProvider. Without a tracer, Core starts no interaction
 * and renders nothing more.
 */
export interface InteractionTracer {
  /**
   * Starts an interaction when a Core surface opens and no interaction is in
   * scope. Return null to leave the operation untraced.
   */
  startInteraction(name: InteractionName): TracedInteraction | null;
  /**
   * Returns the attributes that mark a blocking loader, such as a Spinner,
   * as pending work of `interaction`.
   */
  getLoadingProps?(
    interaction: TracedInteraction,
  ): InteractionLoadingProps | undefined;
  /**
   * Observes the element that shows the content of `interaction`. Return a
   * function that stops the observation, or undefined.
   */
  trackSurface?(
    interaction: TracedInteraction,
    element: HTMLElement,
  ): (() => void) | undefined;
  /**
   * Wraps the content of each interaction scope, so the tracing library can
   * give that content its own React context. Core renders it for each scope,
   * also when the interaction is null, so the tree keeps its shape.
   */
  Scope?: ComponentType<InteractionScopeHostProps>;
}
