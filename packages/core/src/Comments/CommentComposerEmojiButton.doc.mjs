// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentComposerEmojiButton',
  displayName: 'Comment Composer Emoji Button',
  registry: {aliases: ['lab/comment-composer-emoji-button']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['emoji', 'emoji picker', 'composer'],
  description:
    'The Add emoji button of a comment composer: it opens your emoji picker in a popover above it and inserts the picked emoji at the viewer’s caret.',
  usage: {
    description:
      'Place it in a CommentComposerFooter with your picker as its child. Insert the pick with `useCommentComposer().insertText`, which also closes the popover. The popover is a fixed width with no padding, so the picker brings its own.',
  },
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      required: true,
      description:
        'Your emoji picker, shown in the popover while the button is pressed.',
    },
  ],
  examples: [
    {
      label: 'An emoji picker',
      code: `import {
  CommentComposerEmojiButton,
  useCommentComposer,
} from '@astryxdesign/core';
import {Button} from '@astryxdesign/core/Button';
import {HStack} from '@astryxdesign/core/Layout';

const EMOJI = ['👍', '🎉', '❤️', '😂', '👀'];

function Picker() {
  const {insertText} = useCommentComposer();
  return (
    <HStack gap={1} padding={2}>
      {EMOJI.map(emoji => (
        <Button
          key={emoji}
          label={emoji}
          variant="ghost"
          onClick={() => insertText(emoji)}
        />
      ))}
    </HStack>
  );
}

<CommentComposerEmojiButton>
  <Picker />
</CommentComposerEmojiButton>`,
    },
  ],
};
