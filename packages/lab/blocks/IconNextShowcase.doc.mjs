// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file IconNextShowcase.doc.mjs
 * @input IconNextShowcase.tsx
 * @output Showcase ownership and preview metadata
 * @position Lab integration template registration for IconNext
 */

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export default {
  type: 'block',
  name: 'IconNext',
  displayName: 'IconNext',
  description:
    'One topoicon glyph set at three weights, filled and duotone, with no file per variant.',
  exampleFor: 'IconNext',
  isShowcase: true,
  aspectRatio: 4 / 3,
  componentsUsed: ['IconNext', 'HStack', 'VStack'],
};
