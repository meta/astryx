// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export default {
  type: 'block',
  name: 'TableColumnSettingsMenu — Many Columns',
  displayName: 'TableColumnSettingsMenu — Many Columns',
  description:
    'Twelve columns in three named groups. The menu caps its height and scrolls, and Show all and Hide all announce the new count.',
  exampleFor: 'TableColumnSettingsMenu',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: [
    'TableColumnSettingsMenu',
    'Table',
    'Toolbar',
    'Text',
    'VStack',
  ],
};
