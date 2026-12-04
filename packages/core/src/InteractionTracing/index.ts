// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file index.ts
 * @input Imports InteractionTracingProvider, InteractionScope, types
 * @output Exports the public interaction tracing components and types
 * @position Module entry point; re-exported by /packages/core/src/index.ts
 *
 * SYNC: When modified, update this header and the module's .doc.mjs files
 */

export {InteractionTracingProvider} from './InteractionTracingProvider';
export type {InteractionTracingProviderProps} from './InteractionTracingProvider';

export {InteractionScope} from './InteractionScope';
export type {InteractionScopeProps} from './InteractionScope';

export type {
  InteractionLoadingProps,
  InteractionName,
  InteractionScopeHostProps,
  InteractionTracer,
  TracedInteraction,
} from './types';
