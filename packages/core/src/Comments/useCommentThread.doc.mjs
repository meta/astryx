// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useCommentThread',
  displayName: 'useCommentThread',
  registry: {aliases: ['lab/use-comment-thread']},
  keywords: ['comment thread', 'typing', 'replies', 'open state'],
  params: [],
  returns: [
    {
      name: 'thread',
      type: 'CommentThreadData',
      description: 'The thread: its first comment, which carries its replies.',
    },
    {
      name: 'isOpen',
      type: 'boolean',
      description:
        'Whether the thread is open: its body unclamped and its replies shown.',
    },
    {
      name: 'replies',
      type: 'readonly CommentData[]',
      description: 'Its replies, oldest first.',
    },
    {
      name: 'typingUsers',
      type: 'readonly CommentUser[]',
      description:
        'Other people typing in the thread, each once, without the viewer.',
    },
  ],
  usage: {
    description:
      'Reads the CommentThread around the caller, for a piece you place in it, such as a typing line. Throws outside a CommentThread.',
  },
  relatedComponents: ['CommentThread', 'CommentList'],
};
