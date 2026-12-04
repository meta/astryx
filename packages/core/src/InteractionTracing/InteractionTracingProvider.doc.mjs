// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'InteractionTracingProvider',
  displayName: 'Interaction Tracing Provider',
  group: 'Utilities',
  category: 'Utility',
  isHiddenFromOverview: true,
  keywords: [
    'tracing',
    'performance',
    'instrumentation',
    'provider',
    'loading',
  ],
  usage: {
    description:
      'Wraps your app to connect Astryx components to your tracing library. A Dialog starts an interaction when it opens, and a Spinner in it marks that interaction as pending. Without this provider, nothing is traced and nothing more is rendered.',
  },
  props: [
    {
      name: 'tracer',
      type: 'InteractionTracer',
      required: true,
      description:
        'The tracer that Astryx surfaces and loaders in the subtree call: `startInteraction` when a surface opens with no interaction in scope, and the optional `getLoadingProps`, `trackSurface` and `Scope`. Keep it stable, for example a module-level constant.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      required: true,
      description: 'The subtree.',
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Wraps app to connect Astryx components to a tracing library; Dialog open starts an interaction, Spinner inside marks it pending. No provider => nothing traced.',
  usage: {
    description:
      'Wraps app to connect Astryx components to a tracing library; Dialog open starts an interaction, Spinner inside marks it pending. No provider => nothing traced.',
  },
  propDescriptions: {
    tracer:
      'tracer called by surfaces and loaders in subtree: startInteraction, optional getLoadingProps, trackSurface, Scope. Keep stable.',
    children: 'Subtree.',
  },
};
