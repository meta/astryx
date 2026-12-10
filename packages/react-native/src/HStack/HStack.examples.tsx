// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {StageFill} from '../examples/internal/StageFill';
import {ExampleFrame, ExampleTile} from '../Stack/internal/ExampleTile';
import {StackItem} from '../Stack/StackItem';
import {Heading} from '../Heading/Heading';
import {Text} from '../Text/Text';
import {HStack, type HStackProps} from './HStack';
import {H_STACK_CONTRACT} from './HStack.contract';

const MANY = [
  'Inbox',
  'Drafts',
  'Sent',
  'Archive',
  'Spam',
  'Trash',
  'Starred',
  'Snoozed',
  'Important',
  'Scheduled',
  'Outbox',
  'Receipts',
  'Travel',
  'Finance',
  'Family',
  'Work',
  'Hobbies',
  'Newsletters',
  'Social',
  'Updates',
];
const tiles = (words: readonly string[]) =>
  words.map(word => <ExampleTile key={word} label={word} />);

export const examples = defineExamples<HStackProps>({
  name: 'HStack',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['vAlign'],
  examples: [
    {
      id: 'default',
      title: 'Row with a gap',
      props: {...seed<HStackProps>('HStack', H_STACK_CONTRACT), gap: 2},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<HStack',
        '  gap={2}',
        '>',
        '  <ExampleTile label="Bold" />',
        '  <ExampleTile label="Italic" isTall />',
        '  <ExampleTile label="Code" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <HStack {...props}>
            <ExampleTile label="Bold" />
            <ExampleTile label="Italic" isTall />
            <ExampleTile label="Code" />
          </HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'toolbar',
      title: 'Toolbar row',
      description: 'The fill item takes the leftover space.',
      props: {gap: 2, padding: 2, vAlign: 'center'},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<HStack',
        '  gap={2}',
        '  padding={2}',
        '  vAlign="center"',
        '>',
        '  <ExampleTile label="Menu" />',
        '  <StackItem size="fill">',
        '    <ExampleTile label="Search" />',
        '  </StackItem>',
        '  <ExampleTile label="Share" />',
        '</HStack>',
      ].join('\n'),
      // StageFill gives the row the stage's width (the doc site shrink-wraps examples), as a toolbar has a screen's.
      render: props => (
        <StageFill>
          <ExampleFrame>
            <HStack {...props}>
              <ExampleTile label="Menu" />
              <StackItem size="fill">
                <ExampleTile label="Search" />
              </StackItem>
              <ExampleTile label="Share" />
            </HStack>
          </ExampleFrame>
        </StageFill>
      ),
    },
    {
      id: 'distribution',
      title: 'Main-axis distribution',
      props: {gap: 1, hAlign: 'evenly'},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<HStack',
        '  gap={1}',
        '  hAlign="evenly"',
        '>',
        '  <ExampleTile label="A" />',
        '  <ExampleTile label="Two" />',
        '  <ExampleTile label="Three" />',
        '</HStack>',
      ].join('\n'),
      // StageFill gives the row the stage's width, so the free space it distributes shows.
      render: props => (
        <StageFill>
          <ExampleFrame>
            <HStack {...props}>{tiles(['A', 'Two', 'Three'])}</HStack>
          </ExampleFrame>
        </StageFill>
      ),
    },
    {
      id: 'wrap',
      title: 'Wrapping tags',
      props: {gap: 2, wrap: 'wrap', paddingInline: 3, paddingBlock: 2},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<HStack',
        '  gap={2}',
        '  wrap="wrap"',
        '  paddingInline={3}',
        '  paddingBlock={2}',
        '>',
        '  <ExampleTile label="Design" />',
        '  <ExampleTile label="Engineering" />',
        '  <ExampleTile label="Research" />',
        '  <ExampleTile label="Marketing" />',
        '  <ExampleTile label="Support" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <HStack {...props}>
            {tiles([
              'Design',
              'Engineering',
              'Research',
              'Marketing',
              'Support',
            ])}
          </HStack>
        </ExampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'baseline',
      label: 'Baseline alignment (a figure and its unit)',
      render: props => (
        <HStack {...props} vAlign="baseline" gap={1}>
          <Heading level={1}>$128</Heading>
          <Text color="secondary">per month</Text>
        </HStack>
      ),
    },
    {
      id: 'centred',
      label: 'Centred',
      props: {vAlign: 'center', hAlign: 'center'},
    },
    {id: 'scrollable', label: 'Scrollable', props: {isScrollable: true}},
    {
      id: 'distribution-between',
      label: 'Spaced between',
      example: 'distribution',
      props: {hAlign: 'between'},
    },
    {
      id: 'distribution-around',
      label: 'Spaced around',
      example: 'distribution',
      props: {hAlign: 'around'},
    },
    {
      id: 'distribution-end',
      label: 'Packed at the end',
      example: 'distribution',
      props: {hAlign: 'end'},
    },
    {
      id: 'wrap-reverse',
      label: 'Wrapping in reverse',
      example: 'wrap',
      props: {wrap: 'wrap-reverse'},
    },
    {id: 'no-gap', label: 'No gap', props: {gap: 0}},
    {
      id: 'largest-gap',
      label: 'Largest gap and padding',
      props: {gap: 10, padding: 10},
    },
    {
      id: 'overflow-no-wrap',
      label: 'Twenty items, no wrap',
      render: props => (
        <ExampleFrame>
          <HStack {...props}>{tiles(MANY)}</HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'many-wrapping',
      label: 'Twenty items, wrapping',
      props: {wrap: 'wrap'},
      render: props => (
        <ExampleFrame>
          <HStack {...props}>{tiles(MANY)}</HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'many-scrollable',
      label: 'Twenty items, scrollable',
      props: {isScrollable: true},
      render: props => (
        <ExampleFrame>
          <HStack {...props}>{tiles(MANY)}</HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'empty',
      label: 'No items',
      render: props => (
        <ExampleFrame>
          <HStack {...props} />
        </ExampleFrame>
      ),
    },
    {
      id: 'single-item',
      label: 'One item',
      render: props => (
        <ExampleFrame>
          <HStack {...props}>
            <ExampleTile label="Only" />
          </HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'long-text',
      label: 'Long text in an item',
      render: props => (
        <ExampleFrame>
          <HStack {...props}>
            {tiles([
              'Send the quarterly report to the finance team before the end of the week',
              'Later',
            ])}
          </HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'unbroken-word',
      label: 'One long unbroken word',
      render: props => (
        <ExampleFrame>
          <HStack {...props}>
            {tiles([
              'https://example.com/projects/2026/roadmap-and-milestones-final',
              'Share',
            ])}
          </HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Non-Latin labels',
      render: props => (
        <ExampleFrame>
          <HStack {...props}>
            {tiles(['李小龍', 'مرحبا بالعالم', 'Привет'])}
          </HStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'nested',
      label: 'Rows nested three deep',
      render: props => (
        <ExampleFrame>
          <HStack {...props}>
            <ExampleTile label="Outer" />
            <HStack gap={1} vAlign="center">
              <ExampleTile label="Middle" isTall />
              <HStack gap={0.5}>{tiles(['A', 'B', 'C'])}</HStack>
            </HStack>
          </HStack>
        </ExampleFrame>
      ),
    },
  ],
});
