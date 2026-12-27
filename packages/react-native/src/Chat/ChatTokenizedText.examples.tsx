// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ChatComposerToken} from './ChatComposerTokenElement.contract';
import {
  ChatTokenizedText,
  type ChatTokenizedTextProps,
} from './ChatTokenizedText';
import {CHAT_TOKENIZED_TEXT_CONTRACT} from './ChatTokenizedText.contract';

const TOKENS: ChatComposerToken[] = [
  {value: '@astryx', label: '@Astryx', variant: 'blue'},
  {value: '/summarize', label: '/summarize', variant: 'purple'},
  {value: '#design', label: '#design', variant: 'green'},
];

export const examples = defineExamples<ChatTokenizedTextProps>({
  name: 'ChatTokenizedText',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Custom-render tokens ({value, render}) are not offered: only the portable badge config is matched and drawn.',
    },
    {
      kind: 'platform',
      text: 'Chips are inline views inside one RN Text run: their baseline alignment and line wrapping are React Native’s inline-attachment layout (not measured against core).',
    },
    {
      kind: 'platform',
      text: 'The text run is one accessibility element whose label substitutes each token’s label for its value; the chips are not separate elements.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Mentions, commands and tags',
      props: {
        ...seed<ChatTokenizedTextProps>(
          'ChatTokenizedText',
          CHAT_TOKENIZED_TEXT_CONTRACT,
        ),
        children: 'Ask @astryx to /summarize the #design review notes.',
        tokens: TOKENS,
      },
      render: props => (
        <ChatTokenizedText {...props}>{props.children ?? ''}</ChatTokenizedText>
      ),
    },
    {
      id: 'no-tokens',
      title: 'Plain text when nothing matches',
      description:
        'With no token definitions (or no match) the text renders as written, so the component can wrap every message.',
      props: {
        children: 'No tokens here: the message is shown exactly as stored.',
      },
      render: props => (
        <ChatTokenizedText {...props}>{props.children ?? ''}</ChatTokenizedText>
      ),
    },
  ],
  stories: [
    {
      id: 'many-tokens',
      label: 'Twenty mentions, wrapping',
      props: {
        children: Array.from({length: 20}, (_, i) => `@person${i + 1}`).join(
          ' ',
        ),
        tokens: Array.from({length: 20}, (_, i) => ({
          value: `@person${i + 1}`,
          label: `@Person ${i + 1}`,
          variant: 'blue' as const,
        })),
      },
    },
    {
      id: 'long-text',
      label: 'Long message with tokens',
      props: {
        children:
          'Before Friday, ask @astryx to /summarize every comment in the #design review notes, then share the summary with the whole team and flag anything blocking the launch.',
      },
    },
    {
      id: 'adjacent-tokens',
      label: 'Tokens at the edges and side by side',
      props: {children: '@astryx/summarize#design'},
    },
    {
      id: 'repeated-token',
      label: 'The same token three times',
      props: {children: '@astryx, @astryx and @astryx again.'},
    },
    {id: 'only-token', label: 'Only a token', props: {children: '/summarize'}},
    {
      id: 'icon-tokens',
      label: 'Tokens with icons',
      props: {
        tokens: [
          {value: '@astryx', label: '@Astryx', variant: 'blue', icon: 'person'},
          {
            value: '/summarize',
            label: '/summarize',
            variant: 'purple',
            icon: 'search',
          },
          {value: '#design', label: '#design', variant: 'green', icon: 'tag'},
        ],
      },
    },
    {
      id: 'long-token-label',
      label: 'A long token label',
      props: {
        children: 'Ask @research to look into it.',
        tokens: [
          {
            value: '@research',
            label:
              '@Research assistant for the Quarterly Finance Review, Europe and Middle East',
            variant: 'teal',
          },
        ],
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic tokens',
      props: {
        children: '请 @李小龍 查看 #设计 · اسأل @مساعد',
        tokens: [
          {value: '@李小龍', label: '@李小龍', variant: 'blue'},
          {value: '#设计', label: '#设计', variant: 'green'},
          {value: '@مساعد', label: '@مساعد', variant: 'purple'},
        ],
      },
    },
    {id: 'empty-message', label: 'Empty message', props: {children: ''}},
    {
      id: 'empty-token-value',
      label: 'A token with an empty value (ignored)',
      props: {
        children: 'Nothing here is replaced.',
        tokens: [{value: '', label: 'Empty'}],
      },
    },
    {
      id: 'no-match',
      label: 'Tokens that do not match',
      props: {children: 'No mentions in this message.'},
    },
    {
      id: 'every-colour',
      label: 'Every badge colour',
      props: {
        children:
          'neutral info success warning error blue cyan green orange pink purple red teal yellow',
        tokens: (
          [
            'neutral',
            'info',
            'success',
            'warning',
            'error',
            'blue',
            'cyan',
            'green',
            'orange',
            'pink',
            'purple',
            'red',
            'teal',
            'yellow',
          ] as const
        ).map(variant => ({value: variant, label: variant, variant})),
      },
    },
  ],
});
