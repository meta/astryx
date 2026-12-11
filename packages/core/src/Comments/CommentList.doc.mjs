// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentList',
  displayName: 'Comment List',
  group: 'Comments',
  category: 'Chat',
  keywords: [
    'discussion',
    'comments',
    'comment thread',
    'threads',
    'replies',
    'reactions',
    'activity',
    'timeline',
    'inline comments',
    'annotations',
    'conversation',
  ],
  description:
    'The comments on one item: comment threads with one level of replies, reactions, edit history, inline-comment quotes, and activity events in time order, in a labelled log. Built from parts you can arrange yourself. Controlled: your app owns the data and every mutation; the list owns presentation, selection, and focus.',
  usage: {
    description:
      'A comment list shows the conversation about a document, task, or record: its comment threads and activity. For a side panel or section that fills a sized container, hold it in a CommentLayout, which scrolls it and docks a composer after it. Alone, it takes its content height, as inside a card or popover, and you place a CommentComposer where you need it. It renders a CommentThread for each thread and a CommentEvent for each event; place your own parts as its children to arrange it yourself. Render a single thread with CommentThread, a single comment with Comment, and a standalone composer with CommentComposer.',
    anatomy: [
      {
        name: 'Thread',
        required: true,
        description:
          'A CommentThread: an outlined Card on the page, or an edge-to-edge Section with 1px dividers inside a Card, Dialog, BottomSheet, or Popover. Selecting it opens the thread: the body unclamps, replies show, and the reply composer opens, taking focus on a pointer press.',
      },
      {
        name: 'Avatar',
        required: true,
        description:
          'A 28×28 picture or initials: a circle for people, a rounded square for agents. In an open thread a 2px rail joins the avatars in segments.',
      },
      {
        name: 'Header',
        required: true,
        description:
          'One avatar tall: name, relative time, Edited (opens the edit history), and Resolved. Mark as resolved or Reopen, Add reaction, Reply, Copy link, and the more menu (Edit, Delete) appear while the pointer or focus is on the thread, collapsing into the more menu when room runs out.',
      },
      {
        name: 'Quoted passage',
        required: false,
        description:
          'An inline comment quotes its passage as an italic blockquote whose rule takes the highlight color. A passage edited away keeps a neutral rule and an Outdated badge.',
      },
      {
        name: 'Body',
        required: true,
        description:
          'Markdown, clamped to three lines until the thread opens. Images open in a Lightbox. A comment still being written shows its progress instead.',
      },
      {
        name: 'Reactions',
        required: false,
        description:
          'A toggle for each reaction, pressed where the viewer reacted; its tooltip names who reacted.',
      },
      {
        name: 'Replies',
        required: false,
        description:
          'One level, behind View replies. A host-marked unread reply reveals without selecting the thread, moving focus, or opening the reply composer. Replying to a reply posts to the thread.',
      },
      {
        name: 'Live state',
        required: false,
        description:
          'A typing line you place in a thread, from the people `useCommentThread` gives, follows the conversation: in a row that starts with a CommentAvatarColumn, its marker lines up with the avatars and its text with the comment text.',
      },
      {
        name: 'Activity event',
        required: false,
        description:
          'A CommentEvent: a timeline row for a status change or other event, interleaved with threads by time.',
      },
      {
        name: 'Composer',
        required: false,
        description:
          'A CommentComposer. A CommentLayout docks the one you pass as its `composer` after the log. Without a layout, place it where you need it; as the list’s first child, it sits before the threads, and the log never reads out the viewer’s typing.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep the data controlled: update `comments` after each callback. Return a Promise so the panel shows the pending state and, when it rejects, an error with Retry.',
      },
      {
        guidance: true,
        description:
          'Match the surface: for a pane, give a CommentLayout a definite height and hold the list in it; inside a card or popover, use the list alone at its content height. Inside a Card, Dialog, BottomSheet, or Popover, threads become divider-bounded Sections so cards never nest.',
      },
      {
        guidance: true,
        description:
          'For inline comments, keep anchoring in your app: pass each thread its `anchor`, mark it `orphaned` when it no longer resolves, and sync `selectedThreadId` with the passage you highlight.',
      },
      {
        guidance: true,
        description:
          'Keep live state controlled and transport-neutral: map your collaboration layer to `typingUsers`, place a typing line in each thread from `useCommentThread`, and use `onComposerDraftChange` to publish local activity. Debounce and expire transient activity in your app.',
      },
      {
        guidance: false,
        description:
          'Put data fetching, authorization, or telemetry in the parts you place. Keep them in your app and pass the results as data.',
      },
      {
        guidance: false,
        description:
          'Assume `selectedThreadId` moves focus or opens a composer. It reveals and scrolls the controlled thread without interrupting the viewer; only their Reply action opens the reply composer.',
      },
      {
        guidance: true,
        description:
          "Replace a Comments glyph through the theme's icon registry by its key, for example `defineTheme({icons: {'comment:reply': <MyReplyIcon />}})`. The keys are comment:addReaction, comment:reply, comment:copyLink, comment:resolve, comment:edit, comment:delete, comment:attach, comment:emoji and comment:event; the exported COMMENT_ICON_KEYS maps each name to its key.",
      },
    ],
    accessibility: [
      {
        name: 'Comment list',
        category: 'Semantics',
        description:
          'The threads sit in a log named after the region, such as "Threads in Launch plan", in a pane and on its own, so screen readers hear new comments politely. A composer placed in the list keeps the viewer\'s typing out of the log. Each comment is an article named by its author and its creation time, to the minute, and the region reports busy while comments load.',
      },
      {
        name: 'Live updates',
        category: 'Content',
        criterion: '4.1.3 Status Messages',
        description:
          'A typing line placed in a thread inside the list is delivered by the list’s log, once per change in who is typing; the line itself carries no live role.',
      },
      {
        name: 'Thread toggle',
        category: 'Keyboard',
        criterion: '2.1.1 Keyboard',
        description:
          'Each thread has one toggle button (the WAI-ARIA Button pattern, with aria-pressed) named "Thread by" and its author. Enter or Space opens or closes it and keeps focus on it; a pointer press on the thread opens it with focus in the reply composer. The whole surface takes the system focus ring while the toggle has focus.',
      },
      {
        name: 'Replies and actions',
        category: 'Keyboard',
        description:
          'View replies is a disclosure button with aria-expanded and aria-controls (the WAI-ARIA Disclosure pattern). The more menu follows the Menu Button pattern; when an edit is saved or cancelled, or the delete dialog closes, focus returns to it.',
      },
      {
        name: 'Focus after changes',
        category: 'Keyboard',
        criterion: '2.4.3 Focus Order',
        description:
          'Focus never drops to the page. Mark as resolved and Reopen hand focus to each other. When the header has no room for the one that replaces it, focus goes to the more menu button that holds it. When one picked from the more menu is replaced by a header button, that button takes focus; if the menu still holds other actions, focus returns to the more menu button. After a delete it moves to the next thread, or to the thread when a reply was deleted. Load earlier comments keeps focus on itself, or on the Retry that replaces it when loading fails. A thread selected when the panel mounts opens without taking focus.',
      },
      {
        name: 'Busy actions',
        category: 'Keyboard',
        description:
          'Post and reactions stay focusable while a request is in flight and refuse a second press, so focus never drops to the page mid-request.',
      },
      {
        name: 'Errors',
        category: 'Content',
        criterion: '4.1.3 Status Messages',
        description:
          'Failures show in error Banners next to the thing that failed, each with Retry when the action can be repeated. A Banner carries no live role of its own: its failure is announced once, assertively, through the shared announcement channel, unless it sits inside the chat log, which delivers it. The progress label of a comment still being written follows the same rule, politely. The edit-history dialog announces its failure through an alert region inside the dialog. A failed delete is announced once, assertively, as the confirmation dialog changes its text.',
      },
    ],
  },
  theming: {
    targets: [
      {
        className: 'astryx-comment-list',
        visualProps: ['layout', 'density', 'container'],
      },
      {
        className: 'astryx-comment-thread',
        visualProps: ['container'],
      },
      {
        className: 'astryx-comment',
      },
      {
        className: 'astryx-comment-actions',
      },
      {
        className: 'astryx-comment-quote',
      },
      {
        className: 'astryx-comment-event',
      },
      {
        className: 'astryx-comment-history-version',
      },
      {
        className: 'astryx-comment-avatar-column',
      },
      {
        className: 'astryx-comment-composer',
      },
      {
        className: 'astryx-comment-composer-footer',
      },
    ],
  },
  components: [
    {
      name: 'CommentList',
      displayName: 'Comment List',
      registry: {aliases: ['lab/comment-list', 'lab/comments']},
      description:
        'Comment threads and activity events in time order, in a labelled log, with the dialogs threads open.',
      props: [
        {
          name: 'comments',
          type: 'readonly CommentThreadData[]',
          description:
            'The threads: each thread’s first comment, carrying `replies` (one level), `reactions`, transient `typingUsers`, `anchor` for inline comments, `isResolved`, `status`, `progress`, and per-comment permissions. Shown in time order with `events` as a CommentThread each; with children, it still tells an embedded list on a card its first and last thread.',
        },
        {
          name: 'events',
          type: 'readonly CommentActivityEvent[]',
          description:
            'Activity on the item, interleaved with the threads by `createdAt` as CommentEvent rows.',
        },
        {
          name: 'children',
          type: 'ReactNode',
          description:
            'The list’s content, in place of a CommentThread for each thread and a CommentEvent for each event: your threads, with the pieces you place in them, your activity rows, a CommentComposer before them, and your own content when there are no threads.',
        },
        {
          name: 'currentUser',
          type: 'CommentUser',
          description:
            'The viewer: their own comments get Edit and Delete, and their avatar sits beside the reply composer. Authorization stays with your app. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'mode',
          type: "'interactive' | 'non-editable' | 'read-only'",
          default: "'interactive'",
          description:
            '`interactive` enables every permitted action; `non-editable` keeps create, reply, and react but removes edit and delete; `read-only` removes every control that changes data. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'label',
          type: 'string',
          description:
            'Accessible name of the list’s region. Defaults to the localized "Comments".',
        },
        {
          name: 'composerPlaceholder',
          type: 'string',
          description:
            'Placeholder of the new-comment composer. Defaults to the localized "Write a comment…", with replies saying "Reply to <name>…"; a custom value replaces both. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'selectedThreadId',
          type: 'string | null',
          description:
            'The open thread, controlled, for hosts that sync threads with a document. A host-selected thread opens its body and replies and scrolls into view without moving focus or opening the reply composer. Ignored inside a CommentsProvider, which owns selection and drafts: pass it to the provider there.',
        },
        {
          name: 'onSelectedThreadChange',
          type: '(threadId: string | null) => void',
          description:
            'Called when the viewer opens a thread or closes the open one. Ignored inside a CommentsProvider, which owns selection and drafts: pass it to the provider there.',
        },
        {
          name: 'highlightColor',
          type: "'blue' | 'cyan' | 'gray' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
          default: "'yellow'",
          description:
            'The palette color your app highlights passages in. Quotes draw their rule in its `--color-border-<color>` token. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'isLoading',
          type: 'boolean',
          default: 'false',
          description:
            'Shows comment-shaped placeholders and reports the region busy.',
        },
        {
          name: 'loadError',
          type: 'string',
          description:
            'Shows an error Banner above the threads, for comments that failed to load.',
        },
        {
          name: 'onRetryLoad',
          type: '() => void | Promise<void>',
          description:
            'Adds Retry to the `loadError` Banner; a Promise keeps Retry busy until it settles.',
        },
        {
          name: 'hasOlderComments',
          type: 'boolean',
          default: 'false',
          description: 'Shows Load earlier comments above the threads.',
        },
        {
          name: 'isLoadingOlder',
          type: 'boolean',
          default: 'false',
          description:
            'Holds Load earlier comments busy while your app fetches the page. A Promise from `onLoadOlder` does the same on its own.',
        },
        {
          name: 'onLoadOlder',
          type: '() => void | Promise<void>',
          description:
            'Loads the previous page: prepend it to `comments`. A rejected Promise shows an error Banner whose Retry takes the button’s place.',
        },
        {
          name: 'isSubmitting',
          type: 'boolean',
          default: 'false',
          description:
            'Host-controlled pending state for the composers. Promise callbacks get a built-in pending state as well. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onComposerDraftChange',
          type: '(value: string, context: CommentComposerContext) => void',
          description:
            'Reports the drafts the list owns: new comments, replies, and edits. It includes programmatic seeds and reports an empty value after submit, cancel, or a target switch. Route each update by `context`; debounce and expire typing in your app. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'reactionOptions',
          type: 'readonly CommentReactionOption[]',
          default: 'DEFAULT_COMMENT_REACTIONS',
          description:
            'The reactions Add reaction offers: Like, Love, Haha, Wow, Sad, and Celebrate by default, named in the viewer’s language. Give your own options a `description` to name them. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onSubmit',
          type: '(content: string, parentCommentId?: string) => void | Promise<void>',
          description:
            'Posts a comment or a reply. Replies always receive the thread’s first comment as the parent. A rejected Promise restores the draft and shows an error with Retry. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onSaveEdit',
          type: '(commentId: string, content: string) => void | Promise<void>',
          description:
            'Adds Edit to the viewer’s own comments and saves the new Markdown. A rejected Promise shows an error Banner with Retry. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onDelete',
          type: '(commentId: string) => void | Promise<void>',
          description:
            'Adds Delete to the viewer’s own comments, confirmed in a dialog first. A rejected Promise keeps the dialog open with the error. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onRetryComment',
          type: '(commentId: string) => void | Promise<void>',
          description:
            'Adds Retry to a comment whose `status` is `error`. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onReact',
          type: '(commentId: string, reactionKey: string, option?: CommentReactionOption) => void | Promise<void>',
          description:
            'Toggles the viewer’s reaction by its stable key. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onResolveThread',
          type: '(commentId: string) => void | Promise<void>',
          description:
            'Adds Mark as resolved to open threads. Set `isResolved` when the call succeeds, and filter resolved threads where they should not show. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onReopenThread',
          type: '(commentId: string) => void | Promise<void>',
          description:
            'Adds Reopen to resolved threads. Clear `isResolved` when the call succeeds. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'loadVersions',
          type: '(commentId: string) => Promise<readonly CommentVersion[]>',
          description:
            'Loads a comment’s edit history, newest first. `previousVersions` works when the data is already loaded. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'onUploadImages',
          type: '(files: readonly File[], context: CommentComposerContext) => CommentUploadedImage[] | Promise<CommentUploadedImage[]>',
          description:
            'Uploads images attached, pasted, or dropped in a composer and appends them as Markdown images. Your endpoint authorizes the viewer and validates the files. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'composerTriggers',
          type: 'readonly ChatComposerTrigger[]',
          description:
            'Typeahead triggers for every composer, such as an `@` people search whose tokens your Markdown plugins render. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'agentCommands',
          type: 'readonly CommentAgentCommand[]',
          description:
            'Agents a comment can address: typing `/` lists them, and a posted comment shows the command as the agent’s chip. Your app runs the agent. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'markdownPlugins',
          type: 'readonly MarkdownPluginEntry[]',
          description:
            'Block Markdown plugins for comment bodies, such as embeds for your own entities. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'markdownInlinePlugins',
          type: 'readonly MarkdownInlinePlugin[]',
          description:
            'Inline Markdown plugins for comment bodies, such as the mentions your triggers insert. Optional; read from CommentsProvider when omitted.',
        },
        {
          name: 'getReplyMention',
          type: '(author: CommentUser) => string | undefined',
          description:
            'Seeds a reply to a reply with a mention of its author in your mention format. Optional; read from CommentsProvider when omitted.',
        },
      ],
    },
    {name: 'CommentLayout'},
    {name: 'CommentsProvider'},
    {name: 'CommentThread'},
    {name: 'Comment'},
    {name: 'CommentActions'},
    {name: 'CommentQuote'},
    {name: 'CommentEvent'},
    {name: 'CommentHistoryVersion'},
    {name: 'CommentAvatarColumn'},
    {name: 'CommentComposer'},
    {name: 'CommentComposerFooter'},
    {name: 'CommentComposerEmojiButton'},
  ],
  playground: {
    defaults: {
      comments: [
        {
          id: 'preview-root',
          author: {id: 'avery', name: 'Avery Kim'},
          body: 'The final states are ready for review.',
          createdAt: '2026-09-30T19:00:00Z',
          reactions: [
            {
              key: 'like',
              emoji: '👍',
              count: 2,
              isSelected: true,
            },
          ],
          replies: [
            {
              id: 'preview-reply',
              author: {id: 'maya', name: 'Maya Chen'},
              body: 'Reviewed the empty and error states.',
              createdAt: '2026-09-30T19:10:00Z',
            },
          ],
        },
      ],
      events: [
        {
          id: 'preview-event',
          label: 'Status changed to Ready for review',
          createdAt: '2026-09-30T19:15:00Z',
        },
      ],
      currentUser: {id: 'avery', name: 'Avery Kim'},
      mode: 'read-only',
    },
  },
  examples: [
    {
      label: 'Comments panel',
      code: `import {useState} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
  type CommentThreadData,
} from '@astryxdesign/core';

const viewer = {id: 'avery', name: 'Avery Kim'};

export default function Example() {
  const [comments, setComments] = useState<CommentThreadData[]>([
    {
      id: 'root',
      author: {id: 'maya', name: 'Maya Chen'},
      body: 'Can you review the rollout plan before Friday?',
      createdAt: '2026-09-30T19:00:00Z',
    },
  ]);
  const post = (body: string, parentId?: string) => {
    const comment = {
      id: 'comment-' + Date.now(),
      author: viewer,
      body,
      createdAt: new Date().toISOString(),
    };
    setComments(current =>
      parentId == null
        ? [...current, comment]
        : current.map(root =>
            root.id === parentId
              ? {...root, replies: [...(root.replies ?? []), comment]}
              : root,
          ),
    );
  };
  return (
    <VStack width={560} height={420}>
      <CommentsProvider currentUser={viewer} onSubmit={post}>
        <CommentLayout density="compact" composer={<CommentComposer />}>
          <CommentList comments={comments} />
        </CommentLayout>
      </CommentsProvider>
    </VStack>
  );
}`,
    },
    {
      label: 'Inside a card',
      code: `import {Card} from '@astryxdesign/core/Card';
import {
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
} from '@astryxdesign/core';

<Card padding={0} width={360} height={440}>
  <CommentsProvider currentUser={viewer} onSubmit={post}>
    <CommentLayout density="compact" composer={<CommentComposer />}>
      <CommentList comments={comments} />
    </CommentLayout>
  </CommentsProvider>
</Card>`,
    },
    {
      label: 'Embedded in a popover',
      code: `import {Button} from '@astryxdesign/core/Button';
import {Popover} from '@astryxdesign/core/Popover';
import {
  CommentComposer,
  CommentList,
  CommentThread,
  type CommentThreadData,
} from '@astryxdesign/core';

<Popover
  label="Comments"
  width={380}
  padding={0}
  content={
    <CommentList comments={comments} currentUser={viewer} onSubmit={post}>
      <CommentComposer />
      {comments.map((thread: CommentThreadData) => (
        <CommentThread key={thread.id} comment={thread} />
      ))}
    </CommentList>
  }>
  <Button label="Show comments" />
</Popover>`,
    },
    {
      label: 'Read-only, with your own empty state',
      code: `import {EmptyState} from '@astryxdesign/core/EmptyState';
import {CommentLayout, CommentList} from '@astryxdesign/core';

<CommentLayout
  emptyState={<EmptyState title="No feedback yet" isCompact />}>
  <CommentList comments={comments} mode="read-only" />
</CommentLayout>`,
    },
    {
      label: 'Inline comments',
      code: `import {
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
} from '@astryxdesign/core';

<CommentsProvider
  currentUser={viewer}
  selectedThreadId={selectedThreadId}
  onSelectedThreadChange={setSelectedThreadId}
  onSubmit={post}>
  <CommentLayout
    composer={
      <CommentComposer
        anchor={selection}
        onAnchorDismiss={() => setSelection(undefined)}
      />
    }>
    <CommentList
      comments={[
        {
          id: 'inline',
          author: {id: 'maya', name: 'Maya Chen'},
          body: 'Should this say three days?',
          createdAt: '2026-09-30T19:00:00Z',
          anchor: {quote: 'The final cohort completes rollout in two days.'},
        },
      ]}
    />
  </CommentLayout>
</CommentsProvider>`,
    },
    {
      label: 'Live collaboration state',
      code: `import {
  Comment,
  CommentAvatarColumn,
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
  CommentThread,
  useCommentThread,
  type CommentThreadData,
} from '@astryxdesign/core';
import {HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

function TypingLine() {
  const {isOpen, typingUsers} = useCommentThread();
  return isOpen && typingUsers.length > 0 ? (
    <HStack gap={2} align="center">
      <CommentAvatarColumn>
        <Text type="supporting" color="secondary">
          •••
        </Text>
      </CommentAvatarColumn>
      <Text type="supporting" color="secondary">
        {typingUsers.map(user => user.name).join(', ')} typing…
      </Text>
    </HStack>
  ) : null;
}

<CommentsProvider
  currentUser={viewer}
  onSubmit={post}
  onComposerDraftChange={(value, context) =>
    publishTyping({context, isTyping: value.trim() !== ''})
  }>
  <CommentLayout composer={<CommentComposer />}>
    <CommentList comments={threads}>
      {threads.map((thread: CommentThreadData) => (
        <CommentThread
          key={thread.id}
          comment={{...thread, typingUsers: typingUsersByThread[thread.id] ?? []}}>
          <Comment comment={thread} />
          {thread.replies?.map(reply => (
            <Comment key={reply.id} comment={reply} />
          ))}
          <TypingLine />
          <CommentComposer />
        </CommentThread>
      ))}
    </CommentList>
  </CommentLayout>
</CommentsProvider>`,
    },
    {
      label: 'Resolved threads',
      code: `import {CommentList, type CommentThreadData} from '@astryxdesign/core';

<CommentList
  comments={showResolved ? comments : comments.filter((c: CommentThreadData) => !c.isResolved)}
  currentUser={viewer}
  onSubmit={post}
  onResolveThread={id => setResolved(id, true)}
  onReopenThread={id => setResolved(id, false)}
/>`,
    },
  ],
};
