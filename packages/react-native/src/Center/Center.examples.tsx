// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {withoutProps} from '../examples/stories';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {SampleFrame, SampleTile} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Center, type CenterProps} from './Center';
import {CENTER_CONTRACT} from './Center.contract';

// The manifest's width/height (240 × 120) are CSS lengths and web-only here (seed drops them); padding gives the
// frame room, and a small tile (not words that span the stage) shows where the centring puts it.
export const examples = defineExamples<CenterProps>({
  name: 'Center',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['axis'],
  examples: [
    {
      id: 'default',
      title: 'Centred content',
      props: {
        ...seed<CenterProps>('Center', CENTER_CONTRACT),
        padding: 6,
        children: <SampleTile label="Centred" />,
      },
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<Center',
        '  padding={6}',
        '>',
        '  <SampleTile label="Centred" />',
        '</Center>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Center {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'mixed-heights',
      title: 'Items of different heights',
      description:
        'Vertical centring lines the short item up with the tall one.',
      props: {padding: 4},
      source: [
        '<Center',
        '  padding={4}',
        '>',
        '  <Heading level={1}>Tall</Heading>',
        '  <Text type="supporting">{\' and short\'}</Text>',
        '</Center>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Center {...props}>
            <Heading level={1}>Tall</Heading>
            {/* An expression, not JSX text: a formatter splits JSX text with a leading space into two children. */}
            <Text type="supporting">{' and short'}</Text>
          </Center>
        </SampleFrame>
      ),
    },
    {
      id: 'empty-state',
      title: 'Empty state',
      props: {padding: 8},
      source: [
        '<Center',
        '  padding={8}',
        '>',
        '  <VStack gap={2} hAlign="center">',
        '    <Heading level={3}>No messages</Heading>',
        '    <Text color="secondary">',
        '      New conversations show up here.',
        '    </Text>',
        '  </VStack>',
        '</Center>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Center {...props}>
            <VStack gap={2} hAlign="center">
              <Heading level={3}>No messages</Heading>
              <Text color="secondary">New conversations show up here.</Text>
            </VStack>
          </Center>
        </SampleFrame>
      ),
    },
    {
      id: 'logical-padding',
      title: 'Logical padding',
      description:
        'An edge overrides its axis, which overrides padding; inline start/end follow the layout direction.',
      props: {
        padding: 2,
        paddingInline: 4,
        paddingInlineStart: 10,
        paddingBlock: 3,
        paddingBlockStart: 1,
        paddingBlockEnd: 6,
        paddingInlineEnd: 0.5,
      },
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<Center',
        '  padding={2}',
        '  paddingInline={4}',
        '  paddingInlineStart={10}',
        '  paddingBlock={3}',
        '  paddingBlockStart={1}',
        '  paddingBlockEnd={6}',
        '  paddingInlineEnd={0.5}',
        '>',
        '  <SampleTile label="Offset" />',
        '</Center>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Center {...props}>
            <SampleTile label="Offset" />
          </Center>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'inline', label: 'Inline', props: {isInline: true}},
    {
      id: 'mixed-heights-horizontal-only',
      label: 'Different heights, horizontal only',
      example: 'mixed-heights',
      props: {axis: 'horizontal'},
    },
    {id: 'vertical-only', label: 'Vertical only', props: {axis: 'vertical'}},
    {id: 'no-padding', label: 'No padding', props: {padding: 0}},
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'empty',
      label: 'No children',
      render: props => (
        <SampleFrame>
          <Center {...withoutProps(props, 'children')} />
        </SampleFrame>
      ),
    },
    {
      id: 'long-text',
      label: 'A long paragraph',
      props: {
        padding: 4,
        children: (
          <Text>
            New conversations show up here as soon as someone sends you a
            message, shares a file with you, or mentions you in a thread you
            follow.
          </Text>
        ),
      },
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken URL',
      props: {
        padding: 4,
        children: (
          <Text>
            https://docs.example.com/guides/accessibility/screen-readers/announcing-results
          </Text>
        ),
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {padding: 4, children: <Text>李小龍 · مرحبا بالعالم</Text>},
    },
    {
      id: 'inline-long-text',
      label: 'Inline with a long paragraph',
      props: {
        isInline: true,
        padding: 2,
        children: (
          <Text>
            Centred inline content that is longer than the width of a phone
            screen wraps inside the inline box.
          </Text>
        ),
      },
    },
    {
      id: 'many-children',
      label: 'Twelve children',
      props: {padding: 2},
      render: props => (
        <SampleFrame>
          <Center {...props}>
            {Array.from({length: 12}, (_, index) => (
              <SampleTile key={index} label={String(index + 1)} />
            ))}
          </Center>
        </SampleFrame>
      ),
    },
  ],
});
