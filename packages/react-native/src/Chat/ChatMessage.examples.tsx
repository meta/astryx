// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Avatar} from '../Avatar/Avatar';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ChatMessage, type ChatMessageProps} from './ChatMessage';
import {CHAT_MESSAGE_CONTRACT} from './ChatMessage.contract';
import {ChatMessageBubble} from './ChatMessageBubble';
import {ChatMessageMetadata} from './ChatMessageMetadata';

export const examples = defineExamples<ChatMessageProps>({
  name: 'ChatMessage',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['sender', 'density'],
  examples: [
    {
      id: 'default',
      title: 'Assistant message with an avatar',
      props: {...seed<ChatMessageProps>('ChatMessage', CHAT_MESSAGE_CONTRACT)},
      render: props => (
        <ChatMessage sender={props.sender ?? 'assistant'} {...props}>
          {props.children ?? (
            <ChatMessageBubble>
              Here is the summary you asked for.
            </ChatMessageBubble>
          )}
        </ChatMessage>
      ),
    },
    {
      id: 'conversation',
      title: 'User and assistant',
      description:
        'User messages align to the end with their metadata row reversed; assistant messages align to the start.',
      props: {},
      source: [
        '<>',
        '  <ChatMessage',
        '    sender="user"',
        '    avatar={<Avatar name="Jordan Lee" size="sm" />}',
        '  >',
        '    <ChatMessageBubble',
        '      metadata={<ChatMessageMetadata timestamp="9:40 AM" status="read" />}',
        '    >',
        '      Can you summarize this report?',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatMessage',
        '    sender="assistant"',
        '    avatar={<Avatar name="Astra" size="sm" />}',
        '  >',
        '    <ChatMessageBubble name="Astra" group="first">',
        '      Sure. Revenue is up **12%** quarter over quarter.',
        '    </ChatMessageBubble>',
        '    <ChatMessageBubble',
        '      group="last"',
        '      metadata={<ChatMessageMetadata timestamp="9:41 AM" />}',
        '    >',
        '      Churn is flat.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '</>',
      ].join('\n'),
      render: () => (
        <View>
          <ChatMessage
            sender="user"
            avatar={<Avatar name="Jordan Lee" size="sm" />}>
            <ChatMessageBubble
              metadata={
                <ChatMessageMetadata timestamp="9:40 AM" status="read" />
              }>
              Can you summarize this report?
            </ChatMessageBubble>
          </ChatMessage>
          <ChatMessage
            sender="assistant"
            avatar={<Avatar name="Astra" size="sm" />}>
            <ChatMessageBubble name="Astra" group="first">
              Sure. Revenue is up **12%** quarter over quarter.
            </ChatMessageBubble>
            <ChatMessageBubble
              group="last"
              metadata={<ChatMessageMetadata timestamp="9:41 AM" />}>
              Churn is flat.
            </ChatMessageBubble>
          </ChatMessage>
        </View>
      ),
    },
    {
      id: 'raw-content',
      title: 'Raw content with message-level name and metadata',
      description:
        'When the content is not a bubble, the message carries the name and metadata itself.',
      props: {
        sender: 'assistant',
        name: 'Astra',
        metadata: 'Generated in 2.1s',
      },
      source: [
        '<ChatMessage',
        '  sender="assistant"',
        '  name="Astra"',
        '  metadata="Generated in 2.1s"',
        '>',
        '  <ChatMessageBubble variant="ghost">',
        '    An answer drawn without a filled bubble, aligned with the bubble text column.',
        '  </ChatMessageBubble>',
        '</ChatMessage>',
      ].join('\n'),
      render: props => (
        <ChatMessage sender="assistant" {...props}>
          <ChatMessageBubble variant="ghost">
            An answer drawn without a filled bubble, aligned with the bubble
            text column.
          </ChatMessageBubble>
        </ChatMessage>
      ),
    },
  ],
  stories: [
    {
      id: 'user',
      label: 'User message with an avatar',
      props: {
        sender: 'user',
        avatar: <Avatar name="Jordan Lee" size="sm" />,
        children: (
          <ChatMessageBubble>Can you summarize this report?</ChatMessageBubble>
        ),
      },
    },
    {
      id: 'system',
      label: 'System sender',
      props: {
        sender: 'system',
        children: (
          <ChatMessageBubble>The conversation was exported.</ChatMessageBubble>
        ),
      },
    },
    {
      id: 'with-avatar-and-name',
      label: 'Avatar and name',
      props: {
        avatar: <Avatar name="Astra" size="sm" />,
        name: 'Astra',
        children: (
          <ChatMessageBubble>
            Here is the summary you asked for.
          </ChatMessageBubble>
        ),
      },
    },
    {
      id: 'long-reply',
      label: 'Long reply beside an avatar',
      props: {
        avatar: <Avatar name="Astra" size="sm" />,
        children: (
          <ChatMessageBubble>
            {
              'Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half. Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half.'
            }
          </ChatMessageBubble>
        ),
      },
    },
    {
      id: 'user-long',
      label: 'Long user message',
      props: {
        sender: 'user',
        avatar: <Avatar name="Jordan Lee" size="sm" />,
        children: (
          <ChatMessageBubble>
            {
              'Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half.'
            }
          </ChatMessageBubble>
        ),
      },
    },
    {
      id: 'long-url',
      label: 'A long unbroken URL',
      props: {
        children: (
          <ChatMessageBubble>
            {
              'https://example.com/reports/2026/q3/revenue-and-churn-breakdown-by-region-and-customer-segment-final-v2.pdf'
            }
          </ChatMessageBubble>
        ),
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        avatar: <Avatar name="李小龍" size="sm" />,
        name: '李小龍',
        children: (
          <ChatMessageBubble>你好，世界。مرحبا بالعالم</ChatMessageBubble>
        ),
      },
    },
    {
      id: 'long-name',
      label: 'Long sender name on raw content',
      example: 'raw-content',
      props: {
        name: 'Astra Research Assistant for the Quarterly Finance Review, Europe and Middle East',
      },
    },
    {
      id: 'long-metadata',
      label: 'Long metadata on raw content',
      example: 'raw-content',
      props: {
        metadata:
          'Generated in 2.1s · 1,204 tokens · model research-preview-2026-11 · cached from the earlier session',
      },
    },
    {
      id: 'no-name-no-metadata',
      label: 'Raw content, no name or metadata',
      example: 'raw-content',
      props: {name: undefined, metadata: undefined},
    },
    {
      id: 'empty-slots',
      label: 'Empty avatar, name and metadata',
      props: {avatar: null, name: '', metadata: false},
    },
    {
      id: 'many-bubbles',
      label: 'Eight bubbles in one message',
      render: props => (
        <ChatMessage
          sender={props.sender ?? 'assistant'}
          avatar={<Avatar name="Astra" size="sm" />}>
          {[
            'first',
            'middle',
            'middle',
            'middle',
            'middle',
            'middle',
            'middle',
            'last',
          ].map((group, index) => (
            <ChatMessageBubble
              key={index}
              group={
                group as 'first' | 'middle' | 'last'
              }>{`Step ${index + 1} of 8: checked.`}</ChatMessageBubble>
          ))}
        </ChatMessage>
      ),
    },
    {
      id: 'compact-user',
      label: 'Compact user message',
      props: {
        sender: 'user',
        density: 'compact',
        children: <ChatMessageBubble>Thanks!</ChatMessageBubble>,
      },
    },
    {
      id: 'spacious-assistant',
      label: 'Spacious assistant message',
      props: {
        density: 'spacious',
        avatar: <Avatar name="Astra" size="sm" />,
        children: (
          <ChatMessageBubble>
            Here is the summary you asked for.
          </ChatMessageBubble>
        ),
      },
    },
  ],
});
