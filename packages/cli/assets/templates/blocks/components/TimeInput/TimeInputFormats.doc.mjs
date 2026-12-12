// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'TimeInput',
  name: 'TimeInput — Formats',
  displayName: 'TimeInput — Formats',
  description: '24-hour and with-seconds formats side by side. Use hourFormat=\'24h\' only when the field needs a fixed format, such as a technical context (otherwise the field follows the locale\'s hour cycle), and hasSeconds for precise timing.',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['TimeInput', 'Layout', 'Text'],
};
