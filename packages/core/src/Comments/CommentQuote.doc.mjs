// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentQuote',
  displayName: 'Comment Quote',
  registry: {aliases: ['lab/comment-quote']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['quote', 'anchor', 'passage', 'inline comment'],
  description:
    'The passage an inline comment discusses, quoted under its author’s name in Markdown’s blockquote style. Its rule takes the highlight color; an orphaned passage, marked Outdated, and a resolved thread’s passage take a neutral rule.',
  usage: {
    description:
      'A thread’s first comment quotes its `anchor` on its own. Place CommentQuote in a Comment’s children, after CommentActions, to quote a passage there yourself.',
  },
  props: [
    {
      name: 'anchor',
      type: 'CommentAnchor',
      required: true,
      description: 'The passage, and whether edits removed it.',
    },
  ],
  examples: [
    {
      label: 'A quoted passage',
      code: `import {CommentQuote} from '@astryxdesign/core';

<CommentQuote anchor={{quote: 'The final cohort completes rollout in two days.'}} />`,
    },
  ],
};
