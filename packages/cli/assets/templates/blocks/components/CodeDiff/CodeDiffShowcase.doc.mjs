// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  name: 'Unified and split view',
  displayName: 'Unified and split view',
  description:
    'Two versions of a file passed to CodeDiff as one source, before and after, and rendered in unified or split view. Clicking a line number selects that line and opens an annotation row under it, the way a review comment would appear.',
  exampleFor: 'CodeDiff',
  isReady: true,
  isShowcase: true,
  aspectRatio: 16 / 9,
  componentsUsed: [
    'CodeDiff',
    'Button',
    'HStack',
    'StackItem',
    'VStack',
    'Text',
  ],
};
