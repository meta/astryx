// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentsProvider',
  displayName: 'Comments Provider',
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
  ],
  examples: [
    {
      label: 'A comments pane',
      code: `import {
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
} from '@astryxdesign/lab';

<CommentsProvider currentUser={viewer} onSubmit={post} onReact={react}>
  <CommentLayout composer={<CommentComposer />}>
    <CommentList comments={comments} />
  </CommentLayout>
</CommentsProvider>`,
    },
    {
      label: 'A thread with a composer below it',
      code: `import {CommentComposer, CommentThread, CommentsProvider} from '@astryxdesign/lab';

<CommentsProvider currentUser={viewer} onSubmit={post} onReact={react}>
  <CommentThread comment={thread} />
  <CommentComposer />
</CommentsProvider>`,
    },
  ],
};
