// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'Tooltip',
  alsoExampleFor: ['Tooltip', 'useTooltip'],
  alsoShowcaseFor: ['useTooltip'],
  name: 'Tooltip — Hook Usage',
  displayName: 'Tooltip — Hook Usage',
  description:
    'The useTooltip hook wired to a custom trigger without the Tooltip wrapper: the hook supplies the ref, aria-describedby and the rendered tooltip.',
  isReady: true,
  aspectRatio: 4 / 3,
  componentsUsed: ['Button', 'Center'],
};
