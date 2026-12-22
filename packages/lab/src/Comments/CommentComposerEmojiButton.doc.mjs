// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentComposerEmojiButton',
  displayName: 'Comment Composer Emoji Button',
  group: 'Comments',
  category: 'Chat',
  keywords: ['emoji', 'emoji picker', 'composer'],
  description:
    'The Add emoji button of a comment composer: it opens your emoji picker in a popover above it and inserts the picked emoji at the viewer’s caret.',
  usage: {
    description:
      'Pass it as a CommentComposer’s `footerActions`, with your picker as its child. Insert the pick with `useCommentComposer().insertText`, which also closes the popover. The popover is a fixed width with no padding, so the picker brings its own.',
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
  EmojiPicker,
  useCommentComposer,
} from '@astryxdesign/lab';

function Picker() {
  const {insertText} = useCommentComposer();
  return <EmojiPicker onSelect={insertText} />;
}

<CommentComposerEmojiButton>
  <Picker />
</CommentComposerEmojiButton>`,
    },
  ],
};
