// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').TemplateDoc} */
export const doc = {
  type: 'block',
  name: 'A comment on its own',
  displayName: 'A comment on its own',
  description:
    'One edited comment outside a thread, with a plain-text body drawn as its child and a History action that opens its edit history through useCommentHistory; its earlier version is listed with CommentHistoryVersion.',
  exampleFor: 'Comment',
  alsoExampleFor: [
    'CommentsProvider',
    'CommentActions',
    'CommentHistoryVersion',
    'useCommentHistory',
  ],
  isReady: true,
  isShowcase: true,
  aspectRatio: 4 / 3,
  componentsUsed: [
    'CommentsProvider',
    'Comment',
    'CommentActions',
    'CommentHistoryVersion',
    'Button',
    'Text',
    'VStack',
  ],
};
