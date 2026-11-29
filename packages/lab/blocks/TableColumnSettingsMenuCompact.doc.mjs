// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export default {
  type: 'block',
  name: 'TableColumnSettingsMenu — Compact',
  displayName: 'TableColumnSettingsMenu — Compact',
  description:
    'A toolbar Columns menu above a members Table. Each column is a checkable menu item; Name is always shown and says so. Hide Email and show it again: it returns to its place in the column order.',
  exampleFor: 'TableColumnSettingsMenu',
  isReady: true,
  isShowcase: true,
  aspectRatio: 16 / 9,
  componentsUsed: [
    'TableColumnSettingsMenu',
    'Table',
    'Toolbar',
    'Text',
    'VStack',
  ],
};
