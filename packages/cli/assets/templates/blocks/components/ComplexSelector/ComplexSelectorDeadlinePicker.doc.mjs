// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'ComplexSelector',
  name: 'ComplexSelector — Deadline Picker',
  displayName: 'Complex Selector — Deadline Picker',
  description:
    'A multi-step deadline field: pick a preset like Today or Next week, or switch to a custom date and time before applying. Edits stay in a draft until Apply commits them and closes the popup; dismissing the popup discards them.',
  isReady: true,
  aspectRatio: 4 / 3,
  componentsUsed: [
    'ComplexSelector',
    'RadioList',
    'DateInput',
    'TimeInput',
    'Button',
  ],
};
