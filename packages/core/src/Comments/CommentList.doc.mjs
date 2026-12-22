// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'CommentList',
  subComponentOf: 'Comments',
  displayName: 'Comment List',
  description:
    'The list of threads: a polite log, named "Comments", that announces new comments once. Its empty state shows only when no child renders.',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'CommentThreads, and an optional typing row.',
    },
    {
      name: 'emptyState',
      type: 'ReactNode',
      description: 'Shown only when no child renders; a typing row hides it.',
    },
    {
      name: 'onLoadOlder',
      type: '() => Promise<void>',
      description:
        'Runs when the reader scrolls to the top, to load older comments.',
    },
    {
      name: 'label',
      type: 'string',
      description: 'The log\'s accessible name. Default: "Comments".',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced'",
      description: "Spacing step. Default: 'compact'.",
    },
  ],
};
