// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Code} from '../Code/Code';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {VStack} from '../VStack/VStack';
import {Text} from '../Text/Text';
import {Blockquote, type BlockquoteProps} from './Blockquote';
import {BLOCKQUOTE_CONTRACT} from './Blockquote.contract';

export const examples = defineExamples<BlockquoteProps>({
  name: 'Blockquote',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'Not announced as a quotation and the attribution is not a distinct citation for screen readers: React Native has no blockquote or cite role, so both read as plain text in order.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Blockquote',
      props: {...seed<BlockquoteProps>('Blockquote', BLOCKQUOTE_CONTRACT)},
      render: props => (
        <Blockquote {...props}>
          {props.children ?? 'Design is how it works.'}
        </Blockquote>
      ),
    },
    {
      id: 'rich-quotation',
      title: 'Parts inside the quotation',
      description: 'Parts set to inherit take the quote’s colour and type.',
      props: {cite: 'Release notes, 0.7'},
      source: [
        '<Blockquote',
        '  cite="Release notes, 0.7"',
        '>',
        '  <HStack gap={1} vAlign="center" wrap="wrap">',
        '    <Text type="inherit" color="inherit">',
        '      Icon names such as',
        '    </Text>',
        '    <Code color="inherit">chevronDown</Code>',
        '  </HStack>',
        '</Blockquote>',
      ].join('\n'),
      render: props => (
        <Blockquote {...props}>
          <HStack gap={1} vAlign="center" wrap="wrap">
            <Text type="inherit" color="inherit">
              Icon names such as
            </Text>
            <Code color="inherit">chevronDown</Code>
          </HStack>
        </Blockquote>
      ),
    },
  ],
  stories: [
    {id: 'no-attribution', label: 'No attribution', props: {cite: ''}},
    {
      id: 'long-quote',
      label: 'Long quote and attribution',
      props: {
        children:
          'Most people make the mistake of thinking design is what it looks like. People think it’s this veneer — that the designers are handed this box and told, “Make it look good!” That’s not what we think design is. It’s not just what it looks like and feels like. Design is how it works.',
        cite: 'Steve Jobs, in an interview with The New York Times Magazine, November 30, 2003',
      },
    },
    {
      id: 'unbroken-url',
      label: 'Unbroken URL',
      props: {
        children:
          'https://docs.example.com/guides/accessibility/screen-readers/announcing-asynchronous-results-without-moving-focus',
        cite: 'Accessibility guide',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {
        children: '以无法为有法，以无限为有限。',
        cite: '李小龍 · مرحبا بالعالم',
      },
    },
    {id: 'one-word', label: 'One word', props: {children: 'Yes.', cite: 'Ada'}},
    {
      id: 'paragraphs',
      label: 'Several paragraphs',
      render: props => (
        <Blockquote {...props}>
          <VStack gap={2}>
            <Text type="inherit" color="inherit">
              We shipped the new editor to everyone on Tuesday.
            </Text>
            <Text type="inherit" color="inherit">
              Crash rates stayed flat, and saves got 40% faster on older phones.
            </Text>
            <Text type="inherit" color="inherit">
              Thank you to everyone who filed bugs during the beta.
            </Text>
          </VStack>
        </Blockquote>
      ),
    },
    {
      id: 'nested',
      label: 'A quote inside a quote',
      props: {cite: 'Reply from Grace'},
      render: props => (
        <Blockquote {...props}>
          <VStack gap={2}>
            <Blockquote cite="Ada">Can we ship on Friday?</Blockquote>
            <Text type="inherit" color="inherit">
              Only if the release checklist is green by Thursday night.
            </Text>
          </VStack>
        </Blockquote>
      ),
    },
    {
      id: 'rich-cite',
      label: 'Attribution with emphasis',
      props: {
        cite: (
          <Text type="inherit" color="inherit" weight="semibold">
            Release notes, 0.7
          </Text>
        ),
      },
    },
  ],
});
