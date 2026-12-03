// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'CodeDiff',
  name: 'CodeDiff — Viewed files',
  displayName: 'Code Diff — Viewed files',
  description:
    'The file list of a review page: one CodeDiff per changed file, each with a "Viewed" checkbox in endContent. Checking it folds the file through a controlled collapsible, and the file header still opens and closes the file on its own.',
  isReady: true,
  aspectRatio: 4 / 3,
  componentsUsed: ['CodeDiff', 'CheckboxInput', 'VStack'],
};
