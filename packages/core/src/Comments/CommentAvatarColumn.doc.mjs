// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentAvatarColumn',
  displayName: 'Comment Avatar Column',
  registry: {aliases: ['lab/comment-avatar-column']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['avatar column', 'alignment', 'thread row'],
  description:
    'The column a thread’s avatars sit in. What it holds centers under the avatars, with no width to pass.',
  usage: {
    description:
      'Place it first in a row inside a CommentThread, before what lines up with the comment text, such as a status icon beside a line of text.',
  },
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'What lines up with the avatars, centered in the column.',
    },
  ],
  examples: [
    {
      label: 'A row that lines up with the avatars',
      code: `import {HStack} from '@astryxdesign/core/Layout';
import {CommentAvatarColumn} from '@astryxdesign/core';

<HStack gap={2} align="center">
  <CommentAvatarColumn><Icon icon="info" /></CommentAvatarColumn>
  <Text>Waiting for a reviewer</Text>
</HStack>`,
    },
  ],
};
