// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Timestamp} from '../Timestamp/Timestamp';
import {
  ChatMessageMetadata,
  type ChatMessageMetadataProps,
} from './ChatMessageMetadata';
import {CHAT_MESSAGE_METADATA_CONTRACT} from './ChatMessageMetadata.contract';
import {ChatMessage} from './ChatMessage';
import {ChatMessageBubble} from './ChatMessageBubble';

const STATUSES = ['sending', 'sent', 'delivered', 'read', 'error'] as const;

export const examples = defineExamples<ChatMessageMetadataProps>({
  name: 'ChatMessageMetadata',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Timestamp, footer and status',
      props: {
        ...seed<ChatMessageMetadataProps>(
          'ChatMessageMetadata',
          CHAT_MESSAGE_METADATA_CONTRACT,
        ),
        timestamp: '9:41 AM',
        footer: 'Edited',
        status: 'read',
      },
      render: props => <ChatMessageMetadata {...props} />,
    },
    {
      id: 'timestamp-component',
      title: 'With a Timestamp',
      description:
        'The timestamp slot takes the library’s Timestamp; separators appear only between rendering slots.',
      props: {status: 'delivered'},
      source: [
        '<ChatMessageMetadata',
        '  status="delivered"',
        '  timestamp={<Timestamp value="2026-01-15T09:41:00Z" format="time" />}',
        '/>',
      ].join('\n'),
      render: props => (
        <ChatMessageMetadata
          {...props}
          timestamp={<Timestamp value="2026-01-15T09:41:00Z" format="time" />}
        />
      ),
    },
    {
      id: 'all-statuses',
      title: 'Every delivery status',
      props: {},
      source: [
        '<>',
        '  <ChatMessageMetadata',
        '    timestamp="Just now"',
        '    status="sending"',
        '  />',
        '  <ChatMessageMetadata',
        '    timestamp="Just now"',
        '    status="sent"',
        '  />',
        '  <ChatMessageMetadata',
        '    timestamp="Just now"',
        '    status="delivered"',
        '  />',
        '  <ChatMessageMetadata',
        '    timestamp="Just now"',
        '    status="read"',
        '  />',
        '  <ChatMessageMetadata',
        '    timestamp="Just now"',
        '    status="error"',
        '  />',
        '</>',
      ].join('\n'),
      render: () => (
        <View>
          {STATUSES.map(status => (
            <ChatMessageMetadata
              key={status}
              timestamp="Just now"
              status={status}
            />
          ))}
        </View>
      ),
    },
  ],
  stories: [
    {id: 'sending', label: 'Sending', props: {status: 'sending'}},
    {id: 'sent', label: 'Sent', props: {status: 'sent'}},
    {id: 'delivered', label: 'Delivered', props: {status: 'delivered'}},
    {id: 'error', label: 'Error', props: {status: 'error'}},
    {
      id: 'timestamp-only',
      label: 'Timestamp only',
      render: () => <ChatMessageMetadata timestamp="9:41 AM" />,
    },
    {
      id: 'footer-only',
      label: 'Footer only',
      render: () => <ChatMessageMetadata footer="Edited" />,
    },
    {
      id: 'status-only',
      label: 'Status only',
      render: () => <ChatMessageMetadata status="error" />,
    },
    {
      id: 'long-footer',
      label: 'Long footer, wraps',
      props: {
        footer:
          'Edited · model research-preview-2026-11 · 1,204 tokens · cached from the earlier session in the Finance workspace',
      },
    },
    {
      id: 'long-timestamp',
      label: 'Long timestamp',
      props: {timestamp: 'Yesterday at 11:58 PM, Pacific Standard Time'},
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {timestamp: '上午9:41', footer: 'تم التعديل'},
    },
    {
      id: 'error-long-footer',
      label: 'Error with a long footer',
      props: {
        status: 'error',
        footer:
          'Not delivered: the recipient’s workspace is offline. Tap to try again later.',
      },
    },
    {
      id: 'user-side',
      label: 'Under a user bubble (reversed)',
      render: props => (
        <ChatMessage sender="user">
          <ChatMessageBubble metadata={<ChatMessageMetadata {...props} />}>
            Thanks, that helps!
          </ChatMessageBubble>
        </ChatMessage>
      ),
    },
  ],
});
