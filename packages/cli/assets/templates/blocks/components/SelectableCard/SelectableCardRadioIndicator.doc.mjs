// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  name: 'Radio indicator through renderIndicator',
  displayName: 'Radio indicator through renderIndicator',
  description:
    "A single-choice card group that draws Core's RadioIndicator through renderIndicator. The first argument of renderIndicator is the props RadioIndicator takes, so it passes straight through.",
  exampleFor: 'SelectableCard',
  isReady: true,
  aspectRatio: 4 / 3,
  componentsUsed: [
    'SelectableCardGroup',
    'SelectableCard',
    'RadioIndicator',
    'VStack',
    'Text',
  ],
};
