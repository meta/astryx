// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  name: 'Checkbox indicator through renderIndicator',
  displayName: 'Checkbox indicator through renderIndicator',
  description:
    "A multiple-choice card group that draws Core's CheckboxIndicator through renderIndicator. The first argument of renderIndicator is the props CheckboxIndicator takes, so it passes straight through.",
  exampleFor: 'SelectableCard',
  isReady: true,
  aspectRatio: 4 / 3,
  componentsUsed: [
    'SelectableCardGroup',
    'SelectableCard',
    'CheckboxIndicator',
    'VStack',
    'Text',
  ],
};
