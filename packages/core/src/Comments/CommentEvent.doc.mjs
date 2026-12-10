// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentEvent',
  displayName: 'Comment Event',
  registry: {aliases: ['lab/comment-event']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['activity', 'event', 'timeline', 'status change'],
  description:
    'An activity row in a comment timeline, such as a status change: its icon in the avatar column, what happened, who did it, and a time that links to the row.',
  usage: {
    description:
      'A CommentList shows a CommentEvent for each of its `events`. Place your own in a list’s children, with a row you draw yourself as its child.',
  },
  props: [
    {
      name: 'event',
      type: 'CommentActivityEvent',
      required: true,
      description: 'The activity: what happened, who did it, and when.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'A row you draw yourself, in place of the default one. It keeps the event’s link target.',
    },
  ],
  examples: [
    {
      label: 'An activity row',
      code: `import {CommentEvent} from '@astryxdesign/core';

<CommentEvent event={{id: 'status', label: 'Status changed to Ready for review', createdAt}} />`,
    },
  ],
};
