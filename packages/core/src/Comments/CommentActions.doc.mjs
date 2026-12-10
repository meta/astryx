// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentActions',
  displayName: 'Comment Actions',
  registry: {aliases: ['lab/comment-actions']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['comment actions', 'reply', 'react', 'more menu'],
  description:
    'A comment’s actions in its header’s top-end corner: Mark as resolved or Reopen, Add reaction, Reply, Copy link, and the more menu, revealed while the pointer or focus is on the thread. Your own actions go inside it.',
  usage: {
    description:
      'A Comment with no children shows its actions on its own. To add your own action, give the Comment children that start with CommentActions, with your action inside, then the body.',
  },
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Your own actions, after the built-in buttons and before the more menu. Keep each one a small ghost button.',
    },
  ],
  examples: [
    {
      label: 'A product action',
      code: `import {Comment, CommentActions} from '@astryxdesign/core';

<Comment comment={comment}>
  <CommentActions>
    <IconButton label="Flag" icon={<Icon icon="warning" />} variant="ghost" size="sm" />
  </CommentActions>
</Comment>`,
    },
  ],
};
