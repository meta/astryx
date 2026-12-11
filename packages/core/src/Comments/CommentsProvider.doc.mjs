// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentsProvider',
  displayName: 'Comments Provider',
  registry: {aliases: ['lab/comments-provider']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['comments context', 'comments state', 'comment actions'],
  description:
    'Holds the Comments family’s behavior for the parts inside it: the viewer, the mode, the actions (post, edit, delete, react, retry, resolve, reopen), drafts, selection, and edit history. Renders no element of its own.',
  usage: {
    description:
      'Use it when parts you place apart share one viewer, set of actions, drafts, and selection: a CommentLayout’s docked composer and the CommentList it holds, a thread with a composer below it, or threads in a document’s margin beside a side list. Every part takes the same behavior props, each optional. With no provider around it, a part shows its content and offers only the behavior whose props it gets. Inside a provider, a part reads each behavior it does not get from the provider, and a prop passed to a part wins over the provider’s value for that part. Selection and drafts are the exception: the provider alone owns them, so a part’s own selection props are ignored inside it, with a development warning.',
  },
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'The parts that share this behavior.',
    },
    {
      name: 'currentUser',
      type: 'CommentUser',
      description:
        'The viewer: their own comments get Edit and Delete, and their avatar sits beside the reply composer.',
    },
    {
      name: 'mode',
      type: "'interactive' | 'non-editable' | 'read-only'",
      default: "'interactive'",
      description:
        '`interactive` enables every permitted action; `non-editable` keeps create, reply, and react but removes edit and delete; `read-only` removes every control that changes data.',
    },
    {
      name: 'onSubmit',
      type: '(content: string, parentCommentId?: string) => void | Promise<void>',
      description:
        'Posts a comment or a reply. A rejected Promise restores the draft and shows an error with Retry.',
    },
    {
      name: 'loadVersions',
      type: '(commentId: string) => readonly CommentVersion[] | Promise<readonly CommentVersion[]>',
      description:
        'Returns a comment’s full edit history, newest first, at once or as a Promise. An edited comment opens its history only when this is set.',
    },
    {
      name: 'selectedThreadId',
      type: 'string | null',
      description:
        'The selected thread’s id, for hosts that sync selection with a document. Omit it to let the family own selection.',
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
      name: 'onReact',
      type: '(commentId: string, reactionKey: string, option?: CommentReactionOption) => void | Promise<void>',
      description: 'Toggles the viewer’s reaction by its stable key.',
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
      name: 'onUploadImages',
      type: '(files: readonly File[], context: CommentComposerContext) => CommentUploadedImage[] | Promise<CommentUploadedImage[]>',
      description:
        'Uploads images attached, pasted, or dropped in the reply composer and appends them as Markdown images.',
    },
    {
      name: 'onSelectedThreadChange',
      type: '(threadId: string | null) => void',
      description:
        'Called when the viewer opens a thread or closes the open one.',
    },
  ],
  examples: [
    {
      label: 'A comments pane',
      code: `import {
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
} from '@astryxdesign/core';

<CommentsProvider currentUser={viewer} onSubmit={post} onReact={react}>
  <CommentLayout composer={<CommentComposer />}>
    <CommentList comments={comments} />
  </CommentLayout>
</CommentsProvider>`,
    },
    {
      label: 'A thread with a composer below it',
      code: `import {CommentComposer, CommentThread, CommentsProvider} from '@astryxdesign/core';

<CommentsProvider currentUser={viewer} onSubmit={post} onReact={react}>
  <CommentThread comment={thread} />
  <CommentComposer />
</CommentsProvider>`,
    },
  ],
};
