// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  ChatComposerTokenElement,
  type ChatComposerTokenElementProps,
} from './ChatComposerTokenElement';
import {CHAT_COMPOSER_TOKEN_ELEMENT_CONTRACT} from './ChatComposerTokenElement.contract';
import {useChatComposerTokenElementStyles} from './ChatComposerTokenElement.styles';

function TokenRow(): React.JSX.Element {
  const s = useChatComposerTokenElementStyles();
  return (
    <View style={s.row}>
      <ChatComposerTokenElement
        token={{value: '@astryx', label: '@astryx', variant: 'blue'}}
      />
      <ChatComposerTokenElement
        token={{value: '/summarize', label: '/summarize', variant: 'purple'}}
      />
      <ChatComposerTokenElement token={{value: '#design', label: '#design'}} />
      <ChatComposerTokenElement
        token={{
          value: '[[file:spec]]',
          label: 'design-spec.pdf',
          icon: 'upload',
          variant: 'neutral',
        }}
      />
    </View>
  );
}

const TOKEN_VARIANTS = [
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
] as const;

function EveryColour(): React.JSX.Element {
  const s = useChatComposerTokenElementStyles();
  return (
    <View style={s.row}>
      {TOKEN_VARIANTS.map(variant => (
        <ChatComposerTokenElement
          key={variant}
          token={{value: `#${variant}`, label: `#${variant}`, variant}}
        />
      ))}
    </View>
  );
}

export const examples = defineExamples<ChatComposerTokenElementProps>({
  name: 'ChatComposerTokenElement',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Custom-render tokens ({value, render}) are not offered: a renderer returning web elements has no portable form, so only the badge config is accepted.',
    },
    {
      kind: 'platform',
      text: 'There is no contentEditable editor to serialize into: the chip is display-only and carries no data-astryx-token marker; the token value stays in the caller’s message string.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Mention token',
      props: {
        ...seed<ChatComposerTokenElementProps>(
          'ChatComposerTokenElement',
          CHAT_COMPOSER_TOKEN_ELEMENT_CONTRACT,
        ),
        token: {value: '@astryx', label: '@astryx', variant: 'blue'},
      },
      render: props => (
        <ChatComposerTokenElement
          token={props.token ?? {value: '@astryx', label: '@astryx'}}
          {...(props.id !== undefined ? {id: props.id} : null)}
        />
      ),
    },
    {
      id: 'variants',
      title: 'Mentions, commands, tags and an attachment',
      description:
        'The same badge configs the composer and ChatTokenizedText use; an omitted variant is neutral.',
      props: {},
      source: [
        '<>',
        '  <ChatComposerTokenElement',
        '    token={{value: "@astryx", label: "@astryx", variant: "blue"}}',
        '  />',
        '  <ChatComposerTokenElement',
        '    token={{',
        '      value: "/summarize",',
        '      label: "/summarize",',
        '      variant: "purple",',
        '    }}',
        '  />',
        '  <ChatComposerTokenElement',
        '    token={{value: "#design", label: "#design"}}',
        '  />',
        '  <ChatComposerTokenElement',
        '    token={{',
        '      value: "[[file:spec]]",',
        '      label: "design-spec.pdf",',
        '      icon: "upload",',
        '      variant: "neutral",',
        '    }}',
        '  />',
        '</>',
      ].join('\n'),
      render: () => <TokenRow />,
    },
  ],
  stories: [
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        token: {
          value: '@team',
          label:
            '@north-america-regional-operations-and-logistics-planning-team',
          variant: 'blue',
        },
      },
    },
    {
      id: 'icon-long-label',
      label: 'Icon and long label',
      props: {
        token: {
          value: '[[file:report]]',
          label:
            'Quarterly financial report, final version reviewed and signed.xlsx',
          icon: 'upload',
          variant: 'neutral',
        },
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {
        token: {value: '@李小龍', label: '@李小龍 · مرحبا', variant: 'purple'},
      },
    },
    {
      id: 'empty-label',
      label: 'Empty label',
      props: {token: {value: '@', label: ''}},
    },
    {
      id: 'single-character',
      label: 'Single character',
      props: {token: {value: '#', label: '#', variant: 'teal'}},
    },
    {
      id: 'no-variant',
      label: 'No variant (neutral)',
      props: {token: {value: '#design', label: '#design'}},
    },
    {
      id: 'every-colour',
      label: 'Every colour',
      render: () => <EveryColour />,
    },
  ],
});
