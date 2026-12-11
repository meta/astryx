// Copyright (c) Meta Platforms, Inc. and affiliates.

// @ts-check

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'CommentComposer',
  displayName: 'Comment Composer',
  registry: {aliases: ['lab/comment-composer']},
  group: 'Comments',
  category: 'Chat',
  keywords: ['comment box', 'comment input', 'reply box', 'composer'],
  description:
    'A comment composer: an input that grows to five lines, with typeahead triggers and pasted or dropped images, above its footer and Post. Standalone it is controlled: your app owns the draft. Inside a CommentList or CommentsProvider it writes new comments, and inside a CommentThread the thread’s replies.',
  usage: {
    description:
      'A comment composer writes a new comment. Pass it to a CommentLayout as `composer` to dock it after the list, place it in a CommentList or a CommentThread, or use it on its own where comments start elsewhere, such as a new margin comment on a text selection. Add an emoji button by composing a CommentComposerFooter, and one control of your own as `controls`.',
    anatomy: [
      {
        name: 'Quoted passage',
        required: false,
        description:
          'The passage a new inline comment attaches to, in a muted card above the input.',
      },
      {
        name: 'Input',
        required: true,
        description:
          'Grows with its text to five lines. Enter posts; Shift+Enter adds a line.',
      },
      {
        name: 'Footer',
        required: true,
        description:
          'A CommentComposerFooter: Attach images (with `onUploadImages`), then what you place in it, such as a CommentComposerEmojiButton and your own controls; Post sits at the end.',
      },
    ],
    bestPractices: [
      {
        guidance: true,
        description:
          'Clear the draft once the comment posts, and keep it when posting fails: show `error` with `onRetry`.',
      },
      {
        guidance: true,
        description:
          'Name the input for its context with `label` when the placeholder alone would be vague, such as "Reply to Maya Chen".',
      },
      {
        guidance: false,
        description:
          'Disable the composer while posting. Pass `isSubmitting`: the input keeps focus, and Post stays focusable but refuses a second press.',
      },
      {
        guidance: false,
        description:
          'Put long instructions in the placeholder. It disappears as the viewer types; keep guidance in surrounding text.',
      },
    ],
    accessibility: [
      {
        name: 'Typing stays quiet',
        category: 'Content',
        description:
          "The composer turns live announcements off for its own content, so a composer inside a comment list or thread never has the viewer's typing read out by the list's log. Its error Banner is announced once through the shared announcement channel.",
      },
    ],
  },
  props: [
    {
      name: 'value',
      type: 'string',
      description:
        'The draft, controlled, with `onChange` and `onSubmit`. Omit it inside a CommentList or CommentsProvider, which owns the new-comment draft, or inside a CommentThread, which owns the reply draft.',
    },
    {
      name: 'onChange',
      type: '(value: string) => void',
      description:
        'Called with the new draft as the viewer types, picks an emoji, or uploads an image.',
    },
    {
      name: 'onSubmit',
      type: '(value: string) => void',
      description:
        'Posts the draft from Enter or Post. Empty drafts never post. Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description:
        'Placeholder, and the input’s accessible name unless `label` is set. Defaults to the localized "Write a comment…". Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'label',
      type: 'string',
      description: 'Accessible name of the input.',
    },
    {
      name: 'isSubmitting',
      type: 'boolean',
      default: 'false',
      description:
        'Holds the attach and emoji buttons while a post is in flight, and makes Post refuse a second press. The composer reports busy. Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'error',
      type: 'string',
      description: 'Shows an error Banner above the composer.',
    },
    {
      name: 'onRetry',
      type: '() => void',
      description: 'Adds Retry to the `error` Banner.',
    },
    {
      name: 'anchor',
      type: 'CommentAnchor',
      description:
        'The passage a new inline comment attaches to, quoted above the input.',
    },
    {
      name: 'onAnchorDismiss',
      type: '() => void',
      description:
        'Adds Remove quoted text to the quoted passage; clear `anchor` when it is called.',
    },
    {
      name: 'highlightColor',
      type: "'blue' | 'cyan' | 'gray' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
      default: "'yellow'",
      description:
        'The palette color your app highlights passages in; the quote draws its rule in it. Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'onUploadImages',
      type: '(files: readonly File[]) => CommentUploadedImage[] | Promise<CommentUploadedImage[]>',
      description:
        'Uploads attached, pasted, or dropped images and appends them to the draft as Markdown. Adds the attach button. Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'triggers',
      type: 'readonly ChatComposerTrigger[]',
      description:
        'Typeahead triggers, such as an `@` people search. Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'agentCommands',
      type: 'readonly CommentAgentCommand[]',
      description:
        'Agents the comment can address: typing `/` lists them. Optional; read from CommentsProvider when omitted.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'The composer’s footer, usually a CommentComposerFooter with an emoji button. Without it, the footer holds the attach button alone.',
    },
    {
      name: 'controls',
      type: 'ReactNode',
      description:
        'Your own control after the footer, before Post, such as a choice your app reads when the comment posts. Keep it to one short control: the footer does not wrap.',
    },
  ],
  examples: [
    {
      label: 'New comment',
      code: `import {useState} from 'react';
import {
  CommentComposer,
  CommentComposerEmojiButton,
  CommentComposerFooter,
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

export default function Example() {
  const [draft, setDraft] = useState('');
  return (
    <CommentComposer
      value={draft}
      onChange={setDraft}
      onSubmit={body => {
        post(body);
        setDraft('');
      }}>
      <CommentComposerFooter>
        <CommentComposerEmojiButton>
          <Picker />
        </CommentComposerEmojiButton>
      </CommentComposerFooter>
    </CommentComposer>
  );
}`,
    },
    {
      label: 'With a control of your own',
      code: `import {Switch} from '@astryxdesign/core/Switch';
import {CommentComposer} from '@astryxdesign/lab';

<CommentComposer
  value={draft}
  onChange={setDraft}
  onSubmit={body => post(body, {notify})}
  controls={
    <Switch label="Notify the team" value={notify} onChange={setNotify} />
  }
/>`,
    },
  ],
};
