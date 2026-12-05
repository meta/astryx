// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'setInteractionTracer_experimental',
  displayName: 'setInteractionTracer_experimental',
  // A setup function documented as a hook: listed with the utilities, as
  // createReorderable is.
  group: 'Utilities',
  stability: 'experimental',
  keywords: [
    'tracing',
    'performance',
    'interaction',
    'instrumentation',
    'loading',
    'dialog',
    'spinner',
  ],
  params: [
    {
      name: 'tracer',
      type: 'InteractionTracer_experimental | null',
      description:
        "The app's adapter to its tracing library, or null to remove it. `startInteraction('dialog.open')` runs when a modal Dialog opens with no interaction in scope, unless the Dialog is inside a closed or untraced modal Dialog; return null to leave the open untraced. The optional `getLoadingProps` returns the data attributes that mark a Spinner with an interaction in scope as pending work, `trackSurface` observes the open `<dialog>` element, and `Scope` wraps the dialog content. Core calls `cancel` on an interaction that a Dialog started when the Dialog closes, unmounts or becomes inline, when an interaction comes into scope above it, or when it renders with another tracer.",
      required: true,
    },
  ],
  returns: [],
  usage: {
    description:
      'Experimental: this function and its types can change or be removed in a patch release. It connects Astryx components to your tracing library, so the library can measure when opened content is usable. Call it once, before the app renders. Without a tracer, Astryx starts no interaction and renders nothing more. A modal Dialog with no interaction in scope starts a `dialog.open` interaction when it opens, unless it is inside a closed or untraced modal Dialog; there it starts nothing. Inside an open traced Dialog it joins that interaction. An inline Dialog starts nothing, and its content keeps the interaction in scope. A Spinner with an interaction in scope renders the attributes from `getLoadingProps`.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Call it once at app startup, before the first render: components read the tracer when they render, and a later change does not render them again.',
      },
      {
        guidance: false,
        description:
          'Return attributes from `getLoadingProps` that the app styles: they are tracing markers, not styling hooks.',
      },
    ],
  },
  relatedComponents: ['Dialog', 'Spinner'],
  importPath: '@astryxdesign/core',
  category: 'utility',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'Experimental (may change or go in a patch): sets the tracer Astryx calls; a modal Dialog that opens with no interaction in scope starts dialog.open, unless inside a closed or untraced modal Dialog; a Spinner in scope marks it pending.',
  paramDescriptions: {
    tracer:
      'startInteraction, optional getLoadingProps, trackSurface, Scope; null removes it. cancel on close, unmount, inline, scope above, new tracer.',
  },
  returnDescriptions: {},
  usage: {
    description:
      'Call once before render. No tracer => nothing traced. Inline Dialog starts nothing; a Dialog opening inside an open traced modal Dialog joins its interaction; inside a closed or untraced modal Dialog it starts none.',
    bestPractices: [
      {guidance: true, description: 'Set it once at startup.'},
      {guidance: false, description: 'Style the loading attributes.'},
    ],
  },
};
