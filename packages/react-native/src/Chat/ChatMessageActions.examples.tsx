// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {Text} from '../Text/Text';
import {ChatMessage} from './ChatMessage';
import {
  ChatMessageActions,
  type ChatMessageActionsProps,
} from './ChatMessageActions';
import {ChatMessageBubble} from './ChatMessageBubble';
import {IconButton} from '../IconButton/IconButton';

const noop = () => undefined;

export const examples = defineExamples<ChatMessageActionsProps>({
  name: 'ChatMessageActions',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Core Chat has no message-actions component; core puts a copy button in ChatMessageMetadata’s `footer`, which is where this row goes.',
    },
    {
      kind: 'missing',
      text: 'Copy is drawn only with a clipboard engine (React Native core has none). Share calls back: the app opens the system share sheet (no share capability seam yet).',
    },
    {
      kind: 'missing',
      text: 'No overflow menu when the row is too narrow, no version pager of its own (pass one as a child) and no shared item list with the long-press ContextMenu: the app keeps the two in step.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Copy, Good / Bad, Regenerate, Share',
      description:
        'Each action is drawn when its input is given. Good and Bad are toggles: pressing the chosen one again clears it.',
      props: {
        copyText: 'A debounced function waits until calls stop.',
        onRegenerate: noop,
        onShare: noop,
        onFeedbackChange: noop,
      },
      render: props => <ChatMessageActions {...props} />,
    },
    {
      id: 'under-reply',
      title: 'Under an assistant reply',
      description:
        'The row sits in the message’s metadata slot, under the answer.',
      props: {
        copyText: 'Tides follow the Moon.',
        onRegenerate: noop,
        onShare: noop,
        onFeedbackChange: noop,
      },
      source: [
        '<ChatMessage',
        '  sender="assistant"',
        '  metadata={',
        '    <ChatMessageActions',
        '      copyText="Tides follow the Moon."',
        '      onRegenerate={() => {}}',
        '      onShare={() => {}}',
        '      onFeedbackChange={() => {}}',
        '    />',
        '  }',
        '>',
        '  <ChatMessageBubble variant="ghost" width="fill">',
        '    <Text>Tides follow the Moon.</Text>',
        '  </ChatMessageBubble>',
        '</ChatMessage>',
      ].join('\n'),
      render: props => (
        <ChatMessage
          sender="assistant"
          metadata={<ChatMessageActions {...props} />}>
          <ChatMessageBubble variant="ghost" width="fill">
            <Text>Tides follow the Moon.</Text>
          </ChatMessageBubble>
        </ChatMessage>
      ),
    },
  ],
  stories: [
    {id: 'rated-good', label: 'Rated good', props: {feedback: 'good'}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'rated-bad', label: 'Rated bad', props: {feedback: 'bad'}},
    {
      id: 'disabled-rated',
      label: 'Disabled, rated good',
      props: {isDisabled: true, feedback: 'good'},
    },
    {
      id: 'copy-only',
      label: 'Copy only',
      render: props => (
        <ChatMessageActions
          {...(props.copyText !== undefined
            ? {copyText: props.copyText}
            : null)}
        />
      ),
    },
    {
      id: 'feedback-only',
      label: 'Good and Bad only',
      render: props => (
        <ChatMessageActions
          {...(props.feedback !== undefined
            ? {feedback: props.feedback}
            : null)}
          onFeedbackChange={noop}
        />
      ),
    },
    {
      id: 'regenerate-only',
      label: 'Regenerate only',
      render: () => <ChatMessageActions onRegenerate={noop} />,
    },
    {
      id: 'no-actions',
      label: 'No actions given',
      render: () => <ChatMessageActions />,
    },
    {
      id: 'named-row',
      label: 'Named row',
      props: {label: 'Actions for the reply about quarterly revenue'},
    },
    {
      id: 'extra-child',
      label: 'With an extra action',
      render: props => (
        <ChatMessageActions {...props}>
          <IconButton
            label="Read aloud"
            icon="speaker"
            variant="ghost"
            size="sm"
            onClick={noop}
          />
        </ChatMessageActions>
      ),
    },
    {
      id: 'under-reply-rated',
      label: 'Under a reply, rated bad',
      example: 'under-reply',
      props: {feedback: 'bad'},
    },
  ],
});
