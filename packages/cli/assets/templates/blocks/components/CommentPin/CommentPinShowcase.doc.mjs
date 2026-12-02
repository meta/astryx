// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  name: 'Avatar-first annotations',
  displayName: 'Avatar-first annotations',
  description:
    'Avatar-first annotation markers over an image: reviewers see who commented where and open a discussion from its pin. The host maps each anchor point to the pin’s logical bottom-start corner and keeps one pin selected through isSelected and onSelectedChange. A grouped pin caps its participants at three circles and adds its total and an unread dot. Also called comment pins, review markers, or image hotspots.',
  exampleFor: 'CommentPin',
  isReady: true,
  isShowcase: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['AspectRatio', 'Card', 'CommentPin', 'Text', 'VStack'],
};
