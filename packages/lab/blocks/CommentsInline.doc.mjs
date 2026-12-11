// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export default {
  type: 'block',
  name: 'Inline comments',
  displayName: 'Inline comments',
  description:
    'A realistic Markdown document review with highlighted passages synchronized to a comment list beside them. Selecting an unannotated passage starts a quoted thread; replies and resolution update host-owned data.',
  exampleFor: 'CommentList',
  isReady: true,
  aspectRatio: 3 / 2,
  componentsUsed: [
    'Button',
    'Card',
    'CommentsProvider',
    'CommentLayout',
    'CommentList',
    'CommentComposer',
    'CommentComposerFooter',
    'CommentComposerEmojiButton',
    'EmojiPicker',
    'HStack',
    'Text',
    'VStack',
  ],
};
