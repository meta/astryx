// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'Tokenizer',
  name: 'Tokenizer \u2014 Max Entries',
  displayName: 'Tokenizer \u2014 Max Entries',
  description: 'Tokenizer with a maximum selection limit. At the limit the input is visually hidden but stays focusable, so no more items can be added and Backspace still removes the last token.',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['Tokenizer', 'Layout', 'Text'],
};
