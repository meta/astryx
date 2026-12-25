// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ExampleFrame, ExampleTile} from './internal/ExampleTile';
import {Stack} from './Stack';
import {StackItem, type StackItemProps} from './StackItem';
import {STACK_ITEM_CONTRACT} from './StackItem.contract';

export const examples = defineExamples<StackItemProps>({
  name: 'StackItem',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Fill between fixed items',
      props: {
        ...seed<StackItemProps>('StackItem', STACK_ITEM_CONTRACT),
        size: 'fill',
      },
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  direction="horizontal"',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <ExampleTile label="Start" />',
        '  <StackItem size="fill">',
        '    <ExampleTile label="Takes the remaining space" />',
        '  </StackItem>',
        '  <ExampleTile label="End" />',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <Stack direction="horizontal" gap={2} vAlign="center">
            <ExampleTile label="Start" />
            <StackItem {...props}>
              <ExampleTile label="Takes the remaining space" />
            </StackItem>
            <ExampleTile label="End" />
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'cross-align-self',
      title: 'Item-level cross alignment',
      props: {crossAlignSelf: 'end'},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  gap={2}',
        '  hAlign="start"',
        '>',
        '  <ExampleTile label="Starts" />',
        '  <StackItem crossAlignSelf="end">',
        '    <ExampleTile label="Overrides the stack" />',
        '  </StackItem>',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <Stack gap={2} hAlign="start">
            <ExampleTile label="Starts" />
            <StackItem {...props}>
              <ExampleTile label="Overrides the stack" />
            </StackItem>
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'scroll-region',
      title: 'Scrollable fill region',
      description:
        'size="fill" with isScrollable is a complete scroll region inside a bounded stack.',
      props: {size: 'fill', isScrollable: true},
      source: [
        '// ExampleTile is a placeholder box the doc site draws, not a library component.',
        '<Stack',
        '  gap={2}',
        '>',
        '  <ExampleTile label="Header" />',
        '  <StackItem size="fill" isScrollable>',
        '    <Stack gap={1}>',
        '      <ExampleTile label="One" />',
        '      <ExampleTile label="Two" />',
        '      <ExampleTile label="Three" />',
        '      <ExampleTile label="Four" />',
        '      <ExampleTile label="Five" />',
        '    </Stack>',
        '  </StackItem>',
        '</Stack>',
      ].join('\n'),
      render: props => (
        <ExampleFrame>
          <Stack gap={2}>
            <ExampleTile label="Header" />
            <StackItem {...props}>
              <Stack gap={1}>
                {['One', 'Two', 'Three', 'Four', 'Five'].map(word => (
                  <ExampleTile key={word} label={word} />
                ))}
              </Stack>
            </StackItem>
          </Stack>
        </ExampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'scrollable', label: 'Scrollable', props: {isScrollable: true}},
    {
      id: 'cross-align-self-center',
      label: 'Cross alignment: center',
      example: 'cross-align-self',
      props: {crossAlignSelf: 'center'},
    },
    {
      id: 'cross-align-self-stretch',
      label: 'Cross alignment: stretch',
      example: 'cross-align-self',
      props: {crossAlignSelf: 'stretch'},
    },
    {
      id: 'cross-align-self-start',
      label: 'Cross alignment: start',
      example: 'cross-align-self',
      props: {crossAlignSelf: 'start'},
    },
    {
      id: 'static',
      label: 'Static size between fixed items',
      props: {size: 'static'},
    },
    {
      id: 'fill-long-label',
      label: 'Fill item with a long label that wraps',
      render: props => (
        <ExampleFrame>
          <Stack direction="horizontal" gap={2} vAlign="center">
            <ExampleTile label="Start" />
            <StackItem {...props}>
              <ExampleTile label="Quarterly planning notes for the design systems team, including open questions and owners" />
            </StackItem>
            <ExampleTile label="End" />
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'fill-unbroken-word',
      label: 'Fill item with one long unbroken URL',
      render: props => (
        <ExampleFrame>
          <Stack direction="horizontal" gap={2} vAlign="center">
            <ExampleTile label="Start" />
            <StackItem {...props}>
              <ExampleTile label="https://example.com/projects/astryx/components/stack-item/very-long-path-without-any-breaks" />
            </StackItem>
            <ExampleTile label="End" />
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'fill-mixed-scripts',
      label: 'Fill item with mixed scripts',
      render: props => (
        <ExampleFrame>
          <Stack direction="horizontal" gap={2} vAlign="center">
            <ExampleTile label="李小龍" />
            <StackItem {...props}>
              <ExampleTile label="مرحبا بالعالم · Hello world" />
            </StackItem>
            <ExampleTile label="終" />
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'empty',
      label: 'Fill item with no children',
      render: props => (
        <ExampleFrame>
          <Stack direction="horizontal" gap={2} vAlign="center">
            <ExampleTile label="Start" />
            <StackItem {...props} />
            <ExampleTile label="End" />
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'three-fill',
      label: 'Three fill items share the row',
      render: props => (
        <ExampleFrame>
          <Stack direction="horizontal" gap={2} vAlign="center">
            {['One', 'Two', 'Three'].map(word => (
              <StackItem key={word} {...props}>
                <ExampleTile label={word} />
              </StackItem>
            ))}
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'nested-fill',
      label: 'Fill item nested in a fill item',
      render: props => (
        <ExampleFrame>
          <Stack direction="horizontal" gap={2} vAlign="center">
            <ExampleTile label="Outer" />
            <StackItem {...props}>
              <Stack direction="horizontal" gap={2} vAlign="center">
                <ExampleTile label="Inner" />
                <StackItem {...props}>
                  <ExampleTile label="Innermost fill" />
                </StackItem>
              </Stack>
            </StackItem>
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'scroll-region-many',
      label: 'Scroll region with 30 rows',
      example: 'scroll-region',
      render: props => (
        <ExampleFrame>
          <Stack gap={2}>
            <ExampleTile label="Header" />
            <StackItem {...props}>
              <Stack gap={1}>
                {Array.from({length: 30}, (_, index) => (
                  <ExampleTile key={index} label={`Row ${index + 1}`} />
                ))}
              </Stack>
            </StackItem>
          </Stack>
        </ExampleFrame>
      ),
    },
    {
      id: 'scroll-region-empty',
      label: 'Empty scroll region',
      example: 'scroll-region',
      render: props => (
        <ExampleFrame>
          <Stack gap={2}>
            <ExampleTile label="Header" />
            <StackItem {...props} />
          </Stack>
        </ExampleFrame>
      ),
    },
  ],
});
