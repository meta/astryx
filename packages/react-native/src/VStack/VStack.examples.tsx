// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ExampleFrame, ExampleTile} from '../Stack/internal/ExampleTile';
import {VStack, type VStackProps} from './VStack';
import {V_STACK_CONTRACT} from './VStack.contract';

const THIRTY = Array.from({length: 30}, (_, index) => `Row ${index + 1}`);
const LONG = [
  'Notifications from every project you follow, grouped by the day they arrived',
  'Privacy settings for the people who can see your profile, posts and activity',
];

const tiles = (words: readonly string[]) =>
  words.map(word => <ExampleTile key={word} label={word} />);

export const examples = defineExamples<VStackProps>({
  name: 'VStack',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['hAlign'],
  examples: [
    {
      id: 'default',
      title: 'Column with a gap',
      props: {...seed<VStackProps>('VStack', V_STACK_CONTRACT), gap: 3},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<VStack',
        '  gap={3}',
        '>',
        '  <ExampleTile label="Profile" />',
        '  <ExampleTile label="Notifications" />',
        '  <ExampleTile label="Privacy" />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <VStack {...props}>
            {tiles(['Profile', 'Notifications', 'Privacy'])}
          </VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'padded',
      title: 'Padded section',
      props: {gap: 2, padding: 4, hAlign: 'start'},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<VStack',
        '  gap={2}',
        '  padding={4}',
        '  hAlign="start"',
        '>',
        '  <ExampleTile label="Short" />',
        '  <ExampleTile label="A longer item" />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <VStack {...props}>{tiles(['Short', 'A longer item'])}</VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'aliases',
      title: 'justify and align aliases',
      description:
        'justify is the vertical (main) axis, align the horizontal (cross) axis; hAlign/vAlign win when set.',
      props: {gap: 1, align: 'end', justify: 'start'},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<VStack',
        '  gap={1}',
        '  align="end"',
        '  justify="start"',
        '>',
        '  <ExampleTile label="Total" />',
        '  <ExampleTile label="1,204" />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame isFill>
          <VStack {...props}>{tiles(['Total', '1,204'])}</VStack>
        </ExampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'scrollable', label: 'Scrollable', props: {isScrollable: true}},
    {
      id: 'padded-block-padding',
      label: 'Uneven block and inline padding',
      example: 'padded',
      props: {paddingBlockStart: 6, paddingBlockEnd: 1, paddingInlineEnd: 8},
    },
    {
      id: 'aliases-wrap',
      label: 'Aliases with wrapping',
      example: 'aliases',
      props: {wrap: 'wrap'},
    },
    {
      id: 'empty',
      label: 'No children',
      render: props => (
        <ExampleFrame>
          <VStack {...props} padding={2} />
        </ExampleFrame>
      ),
    },
    {
      id: 'single-child',
      label: 'A single child',
      render: props => (
        <ExampleFrame>
          <VStack {...props}>{tiles(['Profile'])}</VStack>
        </ExampleFrame>
      ),
    },
    {id: 'gap-none', label: 'No gap', props: {gap: 0}},
    {id: 'gap-widest', label: 'Widest gap', props: {gap: 10}},
    {id: 'padding-widest', label: 'Widest padding', props: {padding: 10}},
    {
      id: 'padding-inline-block',
      label: 'Inline and block padding',
      props: {paddingInline: 8, paddingBlock: 1},
    },
    {
      id: 'many',
      label: 'Thirty children',
      render: props => (
        <ExampleFrame>
          <VStack {...props}>{tiles(THIRTY)}</VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'many-scrollable',
      label: 'Thirty children, scrollable',
      props: {isScrollable: true},
      render: props => (
        <ExampleFrame>
          <VStack {...props}>{tiles(THIRTY)}</VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'tall-children',
      label: 'Tall children',
      render: props => (
        <ExampleFrame>
          <VStack {...props}>
            {['Header', 'Body', 'Footer'].map(word => (
              <ExampleTile key={word} label={word} isTall />
            ))}
          </VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'wrap-reverse',
      label: 'Reverse wrapping',
      example: 'aliases',
      props: {wrap: 'wrap-reverse'},
    },
    {
      id: 'center-long',
      label: 'Centred children with long text',
      props: {hAlign: 'center'},
      render: props => (
        <ExampleFrame>
          <VStack {...props}>{tiles(LONG)}</VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'long-text',
      label: 'Long text in the children',
      render: props => (
        <ExampleFrame>
          <VStack {...props}>{tiles(LONG)}</VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'long-word',
      label: 'Long unbroken word in a child',
      props: {hAlign: 'start'},
      render: props => (
        <ExampleFrame>
          <VStack {...props}>
            {tiles([
              'https://example.com/settings/notifications/privacy/advanced-options',
            ])}
          </VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'chinese',
      label: 'Chinese',
      render: props => (
        <ExampleFrame>
          <VStack {...props}>{tiles(['个人资料', '通知', '隐私'])}</VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'arabic',
      label: 'Arabic',
      render: props => (
        <ExampleFrame>
          <VStack {...props}>
            {tiles(['الملف الشخصي', 'الإشعارات', 'مرحبا بالعالم'])}
          </VStack>
        </ExampleFrame>
      ),
    },
    {
      id: 'nested',
      label: 'Five nested stacks',
      render: props => (
        <ExampleFrame>
          <VStack {...props} padding={1}>
            <ExampleTile label="Level 1" />
            <VStack gap={1} padding={1}>
              <ExampleTile label="Level 2" />
              <VStack gap={1} padding={1}>
                <ExampleTile label="Level 3" />
                <VStack gap={1} padding={1}>
                  <ExampleTile label="Level 4" />
                  <VStack gap={1} padding={1}>
                    <ExampleTile label="Level 5" />
                  </VStack>
                </VStack>
              </VStack>
            </VStack>
          </VStack>
        </ExampleFrame>
      ),
    },
  ],
});
