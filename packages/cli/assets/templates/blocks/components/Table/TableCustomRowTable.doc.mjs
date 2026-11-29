// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'Table',
  name: 'Table — Custom Row',
  displayName: 'Table — Custom Row',
  description:
    'An orders table where a small plugin renders each cancelled order as one full-width row with a message. transformBodyCell sets isContentSuppressed so the column renderers do not run for that row, and transformBodyRow replaces its cells with one TableCell that spans every column.',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['Table', 'TableCell', 'Text'],
};
