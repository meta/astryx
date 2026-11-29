// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'Table',
  name: 'Table — Custom Row',
  displayName: 'Table — Custom Row',
  description:
    "An orders table where a small plugin renders each cancelled order as one full-width row with a message. transformBodyRow replaces the row's cells with one TableCell that spans every column, before the cells mount, so the column renderers do not run for that row.",
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['Table', 'TableCell', 'Text'],
};
