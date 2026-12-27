// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {
  ChatSystemMessage,
  type ChatSystemMessageProps,
} from './ChatSystemMessage';
import {CHAT_SYSTEM_MESSAGE_CONTRACT} from './ChatSystemMessage.contract';
import {Text} from '../Text/Text';

export const examples = defineExamples<ChatSystemMessageProps>({
  name: 'ChatSystemMessage',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Status notice',
      props: {
        ...seed<ChatSystemMessageProps>(
          'ChatSystemMessage',
          CHAT_SYSTEM_MESSAGE_CONTRACT,
        ),
        children: 'Jordan joined the conversation',
      },
      render: props => (
        <ChatSystemMessage {...props}>{props.children ?? ''}</ChatSystemMessage>
      ),
    },
    {
      id: 'date-divider',
      title: 'Date separator',
      props: {variant: 'divider', children: 'Today'},
      render: props => (
        <ChatSystemMessage {...props}>{props.children ?? ''}</ChatSystemMessage>
      ),
    },
    {
      id: 'with-icon',
      title: 'Notice with an icon',
      description:
        'The icon sits before the words in the default variant; the words carry the meaning on their own.',
      props: {
        children:
          'Conversation exported. The export includes every message, attachment and tool result from this session.',
      },
      source: [
        '<ChatSystemMessage',
        '  icon={<Icon icon="check" size="sm" color="inherit" />}',
        '>',
        '  Conversation exported. The export includes every message, attachment and tool result from this session.',
        '</ChatSystemMessage>',
      ].join('\n'),
      render: props => (
        <ChatSystemMessage
          {...props}
          icon={<Icon icon="check" size="sm" color="inherit" />}>
          {props.children ?? ''}
        </ChatSystemMessage>
      ),
    },
  ],
  stories: [
    {
      id: 'long-notice',
      label: 'Long notice, wraps',
      props: {
        children:
          'Jordan Lee, Priya Raman, Mateo García and 14 others joined the conversation from the Quarterly Finance Review channel.',
      },
    },
    {
      id: 'long-divider',
      label: 'Long divider label',
      props: {
        variant: 'divider',
        children:
          'Tuesday, November 4, 2026 — conversation resumed after the scheduled maintenance window',
      },
    },
    {
      id: 'long-word',
      label: 'A long unbroken URL',
      props: {
        children:
          'https://example.com/reports/2026/q3/revenue-and-churn-breakdown-by-region-and-customer-segment-final-v2.pdf',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {children: '李小龍 加入了对话 · انضم إلى المحادثة'},
    },
    {
      id: 'divider-mixed-scripts',
      label: 'Divider in Chinese and Arabic',
      props: {variant: 'divider', children: '今天 · اليوم'},
    },
    {id: 'short', label: 'One word', props: {children: 'Archived'}},
    {
      id: 'divider-short',
      label: 'One-character divider',
      props: {variant: 'divider', children: '·'},
    },
    {id: 'empty', label: 'Empty words', props: {children: ''}},
    {
      id: 'multi-line',
      label: 'Two lines',
      props: {
        children:
          'Jordan left the conversation.\nMessages are still visible to everyone else.',
      },
    },
    {
      id: 'number',
      label: 'A number as words',
      props: {variant: 'divider', children: 2026},
    },
    {
      id: 'icon-divider',
      label: 'Divider ignores the icon',
      example: 'with-icon',
      props: {variant: 'divider', children: 'Today'},
    },
    {
      id: 'icon-short',
      label: 'Icon with one word',
      example: 'with-icon',
      props: {children: 'Exported'},
    },
    {
      id: 'divider-element',
      label: 'Divider with composed words',
      render: props => (
        <ChatSystemMessage {...props} variant="divider">
          <Text type="supporting" color="secondary">
            Yesterday, 9:41 PM
          </Text>
        </ChatSystemMessage>
      ),
    },
  ],
});
