// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export default {
  type: 'block',
  name: 'Inside a card',
  displayName: 'Inside a card',
  description:
    'Inside a Card, threads become divider-bounded Sections, so cards never nest, and the composer docks at the bottom of the card.',
  exampleFor: 'CommentList',
  isReady: true,
  aspectRatio: 3 / 4,
  alsoExampleFor: ['CommentLayout'],
  componentsUsed: [
    'CommentsProvider',
    'CommentLayout',
    'CommentList',
    'CommentComposer',
    'CommentComposerFooter',
    'CommentComposerEmojiButton',
    'EmojiPicker',
    'Card',
  ],
};
