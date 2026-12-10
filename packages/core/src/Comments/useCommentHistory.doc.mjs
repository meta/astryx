// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useCommentHistory',
  displayName: 'useCommentHistory',
  registry: {aliases: ['lab/use-comment-history']},
  keywords: ['edit history', 'versions', 'comment history'],
  params: [],
  returns: [
    {
      name: 'canOpen',
      type: 'boolean',
      description: 'Whether history can load: the provider has `loadVersions`.',
    },
    {
      name: 'open',
      type: '(comment: CommentData) => void',
      description:
        'Opens the comment’s edit history in the history dialog, from the versions `loadVersions` returns at once or as a Promise.',
    },
    {
      name: 'comment',
      type: 'CommentData | null',
      description: 'The comment whose history is open, or null.',
    },
    {
      name: 'versions',
      type: 'readonly CommentVersion[]',
      description: 'The open history’s versions, newest first, once loaded.',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      description: 'Whether the open history is still loading.',
    },
  ],
  usage: {
    description:
      'Opens a comment’s edit history from a control you place yourself. Call it inside a CommentsProvider, CommentList, or CommentThread.',
  },
  relatedComponents: ['CommentHistoryVersion', 'CommentsProvider'],
};
