// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'InteractionScope',
  displayName: 'Interaction Scope',
  group: 'Utilities',
  category: 'Utility',
  isHiddenFromOverview: true,
  keywords: ['tracing', 'performance', 'instrumentation', 'scope', 'loading'],
  usage: {
    description:
      'Puts an interaction that your code started in scope for a subtree. Astryx loaders in the subtree mark it as pending, and Astryx surfaces in it join it instead of starting their own.',
  },
  props: [
    {
      name: 'interaction',
      type: 'TracedInteraction | null',
      required: true,
      description: 'The interaction that the subtree joins, or null for none.',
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
    'Puts a caller-started interaction in scope; loaders in subtree mark it pending, surfaces join it.',
  usage: {
    description:
      'Puts a caller-started interaction in scope; loaders in subtree mark it pending, surfaces join it.',
  },
  propDescriptions: {
    interaction: 'interaction the subtree joins, or null.',
    children: 'Subtree.',
  },
};
