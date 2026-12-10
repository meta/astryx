// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentHistoryVersion',
  displayName: 'Comment History Version',
  registry: {aliases: ['lab/comment-history-version']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['edit history', 'version', 'revision'],
  description:
    'One version in a comment’s edit history: when it was saved, who saved it, whether it is the current text, and its body. The current version takes a muted fill.',
  usage: {
    description:
      'The edit history dialog shows a CommentHistoryVersion for each version `loadVersions` returns. Use it in a history view you build with `useCommentHistory`, with a body you draw yourself as its child.',
  },
  props: [
    {
      name: 'version',
      type: 'CommentVersion',
      required: true,
      description:
        'The version: its body, when it was saved, and who saved it.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'A body you draw yourself, in place of the version’s Markdown.',
    },
  ],
  examples: [
    {
      label: 'A version',
      code: `import {CommentHistoryVersion} from '@astryxdesign/core';

<CommentHistoryVersion version={{id: 'v1', body: 'Earlier wording', editedAt}} />`,
    },
  ],
};
