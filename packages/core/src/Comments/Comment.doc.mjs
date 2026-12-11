// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'Comment',
  displayName: 'Comment',
  registry: {aliases: ['lab/comment']},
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
    {
      name: 'mode',
      type: "'interactive' | 'non-editable' | 'read-only'",
      default: "'interactive'",
      description: 'Which actions show, as on CommentList.',
    },
    {
      name: 'composerPlaceholder',
      type: 'string',
      description:
        'Placeholder of the reply composer. Defaults to the localized "Reply to <name>…".',
    },
    {
      name: 'highlightColor',
      type: "'blue' | 'cyan' | 'gray' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
      default: "'yellow'",
      description:
        'The palette color your app highlights the thread’s passage in.',
    },
    {
      name: 'reactionOptions',
      type: 'readonly CommentReactionOption[]',
      default: 'DEFAULT_COMMENT_REACTIONS',
      description: 'The reactions Add reaction offers.',
    },
    {
      name: 'agentCommands',
      type: 'readonly CommentAgentCommand[]',
      description: 'Agents a reply can address with a `/` command.',
    },
    {
      name: 'composerTriggers',
      type: 'readonly ChatComposerTrigger[]',
      description:
        'Typeahead triggers for the reply composer, such as an `@` people search.',
    },
    {
      name: 'markdownPlugins',
      type: 'readonly MarkdownPluginEntry[]',
      description: 'Block Markdown plugins for comment bodies.',
    },
    {
      name: 'markdownInlinePlugins',
      type: 'readonly MarkdownInlinePlugin[]',
      description:
        'Inline Markdown plugins for comment bodies, such as mentions.',
    },
    {
      name: 'getReplyMention',
      type: '(author: CommentUser) => string | undefined',
      description: 'Seeds a reply to a reply with a mention of its author.',
    },
    {
      name: 'isSubmitting',
      type: 'boolean',
      default: 'false',
      description: 'Host-controlled pending state for the reply composer.',
    },
    {
      name: 'onComposerDraftChange',
      type: '(value: string, context: CommentComposerContext) => void',
      description:
        'Reports internally owned reply and edit drafts, including seeds and an empty value after submit, cancel, or a target switch. Route updates by `context` and own transport timing in your app.',
    },
    {
      name: 'onSubmit',
      type: '(content: string, parentCommentId?: string) => void | Promise<void>',
      description:
        'Posts a comment the viewer writes from this comment, such as a reply inside a thread. A rejected Promise restores the draft and shows an error with Retry.',
    },
    {
      name: 'onSaveEdit',
      type: '(commentId: string, content: string) => void | Promise<void>',
      description:
        'Adds Edit to the viewer’s own comments and saves the new Markdown.',
    },
    {
      name: 'onDelete',
      type: '(commentId: string) => void | Promise<void>',
      description:
        'Adds Delete to the viewer’s own comments, confirmed in a dialog first.',
    },
    {
      name: 'onRetryComment',
      type: '(commentId: string) => void | Promise<void>',
      description: 'Adds Retry to a comment whose `status` is `error`.',
    },
    {
      name: 'onResolveThread',
      type: '(commentId: string) => void | Promise<void>',
      description: 'Adds Mark as resolved to an open thread.',
    },
    {
      name: 'onReopenThread',
      type: '(commentId: string) => void | Promise<void>',
      description: 'Adds Reopen to a resolved thread.',
    },
    {
      name: 'loadVersions',
      type: '(commentId: string) => readonly CommentVersion[] | Promise<readonly CommentVersion[]>',
      description:
        'Returns a comment’s full edit history, newest first, current version included, at once or as a Promise.',
    },
    {
      name: 'onUploadImages',
      type: '(files: readonly File[], context: CommentComposerContext) => CommentUploadedImage[] | Promise<CommentUploadedImage[]>',
      description:
        'Uploads images attached, pasted, or dropped in the reply composer and appends them as Markdown images.',
    },
  ],
  examples: [
    {
      label: 'A comment on its own',
      code: `import {Comment} from '@astryxdesign/core';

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
