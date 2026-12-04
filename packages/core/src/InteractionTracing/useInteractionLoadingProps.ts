// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useInteractionLoadingProps.ts
 * @input React, InteractionTracerContext, TracedInteractionContext
 * @output Exports useInteractionLoadingProps
 * @position Internal hook for a Core loader (Spinner). Not exported from the
 *   package
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/InteractionTracing/InteractionTracing.test.tsx
 */

import {use} from 'react';
import {
  InteractionTracerContext,
  TracedInteractionContext,
} from './InteractionTracingContext';
import type {InteractionLoadingProps} from './types';

/**
 * Returns the attributes that mark a blocking loader as pending work of the
 * interaction in scope. Returns undefined when the app installs no tracer or
 * no interaction is in scope, so the loader renders as it does today.
 */
export function useInteractionLoadingProps():
  InteractionLoadingProps | undefined {
  const tracer = use(InteractionTracerContext);
  const interaction = use(TracedInteractionContext);
  if (tracer?.getLoadingProps == null || interaction == null) {
    return undefined;
  }
  return tracer.getLoadingProps(interaction);
}
