// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ComponentExample} from '../examples/types';
import {ExampleFrame, ExampleTile} from './internal/ExampleTile';
import {Stack, type StackProps} from './Stack';
import {STACK_CONTRACT} from './Stack.contract';

const tiles = (words: readonly string[]) =>
  words.map(word => <ExampleTile key={word} label={word} />);

const MANY = Array.from({length: 30}, (_, index) => `Item ${index + 1}`);

/** A stack in the example frame over tiles with the given words (Storybook stories). */
const stackOf =
  (
    words: readonly string[],
    isFill = false,
  ): ComponentExample<StackProps>['render'] =>
  props => (
    <ExampleFrame isFill={isFill}>
      <Stack {...props}>{tiles(words)}</Stack>
    </ExampleFrame>
  );

export const examples = defineExamples<StackProps>({
  name: 'Stack',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['direction'],
  examples: [
    {
      id: 'default',
      title: 'Vertical stack',
      props: {...seed<StackProps>('Stack', STACK_CONTRACT), gap: 2},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  gap={2}',
        '>',
        '  <ExampleTile label="Inbox" />',
        '  <ExampleTile label="Drafts" />',
        '  <ExampleTile label="Archive" />',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <Stack {...props}>{tiles(['Inbox', 'Drafts', 'Archive'])}</Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'alignment',
      title: 'Horizontal, spread and centred',
      description:
        'hAlign is the main axis of a horizontal stack, vAlign its cross axis.',
      props: {
        direction: 'horizontal',
        gap: 2,
        padding: 3,
        hAlign: 'between',
        vAlign: 'center',
      },
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  direction="horizontal"',
        '  gap={2}',
        '  padding={3}',
        '  hAlign="between"',
        '  vAlign="center"',
        '>',
        '  <ExampleTile label="Back" />',
        '  <ExampleTile label="Title" />',
        '  <ExampleTile label="Done" />',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame isFill>
          <Stack {...props}>{tiles(['Back', 'Title', 'Done'])}</Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'aliases',
      title: 'justify and align aliases',
      description:
        'justify names the main axis and align the cross axis; hAlign/vAlign win when set.',
      props: {
        direction: 'horizontal',
        gap: 2,
        padding: 3,
        justify: 'end',
        align: 'start',
      },
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  direction="horizontal"',
        '  gap={2}',
        '  padding={3}',
        '  justify="end"',
        '  align="start"',
        '>',
        '  <ExampleTile label="Cancel" />',
        '  <ExampleTile label="Save" />',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame isFill>
          <Stack {...props}>{tiles(['Cancel', 'Save'])}</Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'wrap',
      title: 'Wrapping row',
      props: {direction: 'horizontal', gap: 2, wrap: 'wrap'},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  direction="horizontal"',
        '  gap={2}',
        '  wrap="wrap"',
        '>',
        '  <ExampleTile label="Design" />',
        '  <ExampleTile label="Engineering" />',
        '  <ExampleTile label="Research" />',
        '  <ExampleTile label="Marketing" />',
        '  <ExampleTile label="Support" />',
        '  <ExampleTile label="Operations" />',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <Stack {...props}>
            {tiles([
              'Design',
              'Engineering',
              'Research',
              'Marketing',
              'Support',
              'Operations',
            ])}
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'padding',
      title: 'Logical padding',
      description:
        'An edge overrides its axis, which overrides padding; inline start/end follow the layout direction.',
      props: {gap: 1, padding: 2, paddingInlineStart: 6, paddingBlockEnd: 4},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  gap={1}',
        '  padding={2}',
        '  paddingInlineStart={6}',
        '  paddingBlockEnd={4}',
        '>',
        '  <ExampleTile label="Indented start" />',
        '  <ExampleTile label="Extra bottom" />',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <Stack {...props}>{tiles(['Indented start', 'Extra bottom'])}</Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'axis-padding',
      title: 'Axis padding',
      props: {gap: 1, paddingInline: 5, paddingBlock: 1},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  gap={1}',
        '  paddingInline={5}',
        '  paddingBlock={1}',
        '>',
        '  <ExampleTile label="Inline 5" />',
        '  <ExampleTile label="Block 1" />',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <Stack {...props}>{tiles(['Inline 5', 'Block 1'])}</Stack>
        </ExampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'scrollable',
      label: 'Scrollable row',
      props: {direction: 'horizontal', isScrollable: true},
    },
    {
      id: 'wrap-wrap-reverse',
      label: 'Wrapping row, reversed',
      example: 'wrap',
      props: {wrap: 'wrap-reverse'},
    },
    // Edge cases.
    {
      id: 'empty',
      label: 'No children',
      render: props => (
        <ExampleFrame>
          <Stack {...props} />
        </ExampleFrame>
      ),
    },
    {id: 'single-child', label: 'One child', render: stackOf(['Inbox'])},
    {id: 'no-gap', label: 'No gap', props: {gap: 0}},
    {
      id: 'largest-gap-padding',
      label: 'Largest gap and padding',
      props: {gap: 10, padding: 10},
    },
    {id: 'many-vertical', label: 'Thirty children', render: stackOf(MANY)},
    {
      id: 'scrollable-many',
      label: 'Scrollable row of thirty',
      props: {direction: 'horizontal', isScrollable: true},
      render: stackOf(MANY),
    },
    {
      id: 'scrollable-vertical',
      label: 'Scrollable column of thirty',
      props: {isScrollable: true},
      render: stackOf(MANY),
    },
    {
      id: 'row-overflow',
      label: 'Row of thirty without wrapping',
      props: {direction: 'horizontal'},
      render: stackOf(MANY),
    },
    {
      id: 'wrap-many',
      label: 'Wrapping row of thirty',
      example: 'wrap',
      render: stackOf(MANY),
    },
    {
      id: 'long-text',
      label: 'Long child labels',
      render: stackOf([
        'Messages from people outside your organization that need a reply this week',
        'Drafts',
      ]),
    },
    {
      id: 'long-text-row',
      label: 'Long child labels in a row',
      props: {direction: 'horizontal'},
      render: stackOf([
        'Messages from people outside your organization',
        'Drafts saved on another device',
      ]),
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken URL child',
      props: {direction: 'horizontal'},
      render: stackOf([
        'https://mail.example.com/inbox/threads/2026-11-07/quarterly-report-final',
        'Open',
      ]),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic children',
      props: {direction: 'horizontal'},
      render: stackOf(['收件箱', 'المسودات', 'Archive · 存档 · الأرشيف']),
    },
    {
      id: 'stretch',
      label: 'Stretched cross axis',
      props: {direction: 'horizontal', vAlign: 'stretch', gap: 2},
      render: stackOf(['Short', 'Taller'], true),
    },
    {
      id: 'evenly',
      label: 'Spaced evenly',
      props: {direction: 'horizontal', hAlign: 'evenly'},
      render: stackOf(['Back', 'Title', 'Done'], true),
    },
    {
      id: 'around',
      label: 'Spaced around',
      props: {direction: 'horizontal', hAlign: 'around'},
      render: stackOf(['Back', 'Title', 'Done'], true),
    },
    {
      id: 'aliases-overridden',
      label: 'Aliases overridden by hAlign and vAlign',
      example: 'aliases',
      props: {hAlign: 'start', vAlign: 'end'},
    },
    {
      id: 'deep-nesting',
      label: 'Stacks nested four deep',
      render: props => (
        <ExampleFrame>
          <Stack {...props} padding={2}>
            <ExampleTile label="Level 1" />
            <Stack direction="horizontal" gap={2} padding={2}>
              <ExampleTile label="Level 2" />
              <Stack gap={1} padding={2}>
                <ExampleTile label="Level 3" />
                <Stack direction="horizontal" gap={1} padding={1}>
                  <ExampleTile label="Level 4" />
                  <ExampleTile label="Level 4" />
                </Stack>
              </Stack>
            </Stack>
          </Stack>
        </ExampleFrame>
      ),
    },
  ],
});
