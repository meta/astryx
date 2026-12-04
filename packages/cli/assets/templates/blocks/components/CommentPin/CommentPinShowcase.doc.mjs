// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  name: 'Avatar-first annotations',
  displayName: 'Avatar-first annotations',
  description:
    'Avatar-first annotation markers over an image: reviewers see who commented where and open a discussion from its pin. The host maps each anchor point to the pin’s logical bottom-start corner and opens each pin’s thread in its own popover, whose trigger props give the pin its `aria-expanded` and `aria-controls`; opening one pin’s thread closes the other. A grouped pin caps its participants at three circles and adds its total and an unread dot. Also called comment pins, review markers, or image hotspots.',
  exampleFor: 'CommentPin',
  isReady: true,
  isShowcase: true,
  aspectRatio: 16 / 9,
  componentsUsed: ['AspectRatio', 'Card', 'CommentPin', 'Text', 'VStack'],
};
