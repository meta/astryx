// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentLayout',
  displayName: 'Comment Layout',
  group: 'Comments',
  category: 'Chat',
  keywords: ['comments panel', 'comments pane', 'comment shell', 'layout'],
  description:
    'The shell for a comments panel, slot for slot as ChatLayout: the CommentList inside it fills its container and scrolls, with the composer docked below the threads.',
  usage: {
    description:
      'Wrap a CommentList in a CommentLayout for a side panel or section that fills a sized container. Without a layout, a CommentList is embedded: it takes its content’s height inside a card or popover.',
  },
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'The log: a CommentList.',
    },
    {
      name: 'composer',
      type: 'ReactNode',
      description:
        'The composer for new comments, usually a CommentComposer, docked below the scrolling threads.',
    },
    {
      name: 'emptyState',
      type: 'ReactNode',
      description:
        'Shown when the list holds no comment or activity, is not loading, and has no older comments to load. A list’s own `emptyState` wins.',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced'",
      default: "'balanced'",
      description:
        'Spacing between threads and around the list. A list’s own `density` wins.',
    },
  ],
  examples: [
    {
      label: 'Comments panel',
      code: `import {VStack} from '@astryxdesign/core/Layout';
import {CommentComposer, CommentLayout, CommentList} from '@astryxdesign/lab';

<VStack width={560} height={420}>
  <CommentLayout composer={<CommentComposer />} density="compact">
    <CommentList comments={comments} currentUser={viewer} onSubmit={post} />
  </CommentLayout>
</VStack>`,
    },
  ],
};
