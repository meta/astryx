// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'Comment',
  displayName: 'Comment',
  group: 'Comments',
  category: 'Chat',
  keywords: ['comment', 'single comment', 'reply', 'annotation'],
  description:
    'One comment: its author, avatar, time, edited, unread and resolved state, quoted passage, body, reactions, and actions, as an article named by its author and creation time. Stands on its own, or renders inside a CommentThread or CommentList.',
  usage: {
    description:
      'A comment shows one person’s or agent’s message in a discussion. It takes every CommentsProvider behavior prop, each optional. On its own, with no provider, it shows its content and offers only the actions whose callbacks it receives; inside a CommentsProvider or CommentThread it reads each behavior it does not get from them, and a prop you pass wins over theirs for this comment. Give it children to draw the content under its author line yourself: start with CommentActions to keep the actions, add CommentQuote for a passage, then your own body.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Extend the Markdown body through `markdownPlugins` and `markdownInlinePlugins`; draw a body yourself only when Markdown cannot show it.',
      },
      {
        guidance: false,
        description:
          'Leave out CommentActions when you pass children and still expect the header actions; the children replace the default content.',
      },
    ],
    accessibility: [
      {
        name: 'Article',
        category: 'Semantics',
        description:
          'Each comment is an article named by its author and its creation time in the viewer’s locale, to the minute, so a screen reader lists two comments by one author in one thread separately. The live relative time stays out of the name.',
      },
    ],
  },
  props: [
    {
      name: 'comment',
      type: 'CommentData | CommentThreadData',
      required: true,
      description:
        'The comment: a thread’s first comment or one of its replies.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'The content under the author line, in place of the default actions, quoted passage, and Markdown body. Start with CommentActions to keep the actions.',
    },
    {
      name: 'currentUser',
      type: 'CommentUser',
      description:
        'The viewer: their own comments get Edit and Delete. Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'onReact',
      type: '(commentId: string, reactionKey: string, option?: CommentReactionOption) => void | Promise<void>',
      description:
        'Adds Add reaction and makes reactions toggles. Optional; read from CommentsProvider when omitted.',
    },
  ],
  examples: [
    {
      label: 'A comment on its own',
      code: `import {Comment} from '@astryxdesign/lab';

<Comment
  comment={{
    id: 'one',
    author: {id: 'maya', name: 'Maya Chen'},
    body: 'Ship it on **Friday**.',
    createdAt: '2026-09-30T19:00:00Z',
  }}
  onReact={(id, key) => toggleReaction(id, key)}
/>`,
    },
  ],
};
