// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentLayout',
  displayName: 'Comment Layout',
  registry: {aliases: ['lab/comment-layout']},
  group: 'Comments',
  category: 'Chat',
  keywords: [
    'comments panel',
    'comments pane',
    'comments sidebar',
    'docked composer',
    'comments layout',
  ],
  description:
    'The shell of a comments pane: it fills its container, scrolls the CommentList it holds, docks a composer after it, and shows an empty state while the list holds no comments. Its slots match ChatLayout.',
  usage: {
    description:
      'Use it for a side panel or a section with a definite height. Hold a CommentList as its children and pass a CommentComposer as `composer`. Wrap both in a CommentsProvider so the docked composer posts through the same behavior as the list. Inside a card or popover where the comments take their content height, use the CommentList alone instead.',
    anatomy: [
      {
        name: 'Log',
        required: true,
        description:
          'The children, usually a CommentList: it scrolls inside the layout.',
      },
      {
        name: 'Composer',
        required: false,
        description:
          'The `composer`, docked after the log behind a frosted layer, as in ChatLayout.',
      },
      {
        name: 'Empty state',
        required: false,
        description:
          'The `emptyState`, shown in place of the log while it holds no comments.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Give the layout a definite height, such as a sized container or a Card with a height, so the log scrolls inside it.',
      },
      {
        guidance: false,
        description:
          'Put the layout inside a popover or a card that sizes to its content. Use the CommentList alone there.',
      },
    ],
    accessibility: [
      {
        name: 'Composer after the log',
        category: 'Semantics',
        description:
          'The docked composer sits after the log in reading and focus order, outside its live region, so typing in it is never announced as a new comment.',
      },
    ],
  },
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      required: true,
      description:
        'The log, usually a CommentList. When it is empty, the layout shows `emptyState` in its place.',
    },
    {
      name: 'composer',
      type: 'ReactNode',
      description:
        'The composer for new comments, usually a CommentComposer, docked after the log. Omit it for a pane with no composer.',
    },
    {
      name: 'emptyState',
      type: 'ReactNode',
      description:
        'Shown in place of the log while it holds no comments. Defaults to the localized "No comments yet"; `null` shows nothing.',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced'",
      default: "'balanced'",
      description: 'Spacing between threads and around the log and composer.',
    },
  ],
  theming: {
    targets: [
      {
        className: 'astryx-comment-layout',
        visualProps: ['density'],
      },
    ],
  },
  examples: [
    {
      label: 'A comments pane',
      code: `import {VStack} from '@astryxdesign/core/Layout';
import {
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
} from '@astryxdesign/core';

<VStack width={560} height={420}>
  <CommentsProvider currentUser={viewer} onSubmit={post} onReact={react}>
    <CommentLayout density="compact" composer={<CommentComposer />}>
      <CommentList comments={comments} />
    </CommentLayout>
  </CommentsProvider>
</VStack>`,
    },
    {
      label: 'Your own empty state',
      code: `import {EmptyState} from '@astryxdesign/core/EmptyState';
import {
  CommentComposer,
  CommentLayout,
  CommentList,
  CommentsProvider,
} from '@astryxdesign/core';

<CommentsProvider currentUser={viewer} onSubmit={post}>
  <CommentLayout
    composer={<CommentComposer />}
    emptyState={
      <EmptyState
        title="No feedback yet"
        description="Ask a question about this design."
        isCompact
      />
    }>
    <CommentList comments={comments} />
  </CommentLayout>
</CommentsProvider>`,
    },
  ],
};
