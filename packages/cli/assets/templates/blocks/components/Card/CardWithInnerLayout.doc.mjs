// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  exampleFor: 'Card',
  name: 'Card — Layout',
  displayName: 'Card — Layout',
  description: 'A card with a structured header, content area, and footer with action buttons. Use for forms, dialogs, or settings panels that need clear sections. Pair Card with Layout for the sections. Set hasDivider on LayoutHeader and LayoutFooter to draw dividers, and align footer actions to the end with HStack hAlign="end".',
  isReady: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['Card', 'Layout', 'Button', 'Text'],
};
