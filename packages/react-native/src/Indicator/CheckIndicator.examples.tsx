// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Spinner} from '../Spinner/Spinner';
import {StackItem} from '../Stack/StackItem';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {CheckIndicator, type CheckIndicatorProps} from './CheckIndicator';
import {CHECK_INDICATOR_CONTRACT} from './CheckIndicator.contract';

const LONG_ROW =
  'Sort by the date the conversation was last updated by anyone in the workspace';
const MANY_ROWS = [
  'Newest first',
  'Oldest first',
  'Most active',
  'Least active',
  'A to Z',
  'Z to A',
  'Unread first',
  'Starred first',
  'Largest',
  'Smallest',
  'Recently opened',
  'Recently shared',
  'By owner',
  'By team',
  'By project',
  'By label',
  'By status',
  'By priority',
  'By due date',
  'By size',
];
const ROWS = ['Newest first', 'Oldest first', 'Most active'] as const;

export const examples = defineExamples<CheckIndicatorProps>({
  name: 'CheckIndicator',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "Replacement by name (core defineTheme({indicators: {check: RadioIndicator}})) is not available: the library's ThemeDefinition has no indicators entry, so owners always draw this check.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['state', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Check indicator',
      props: {
        ...seed<CheckIndicatorProps>(
          'CheckIndicator',
          CHECK_INDICATOR_CONTRACT,
        ),
        state: 'checked',
      },
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <CheckIndicator state="checked" />',
        '  <Text>Chosen option</Text>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} vAlign="center">
          <CheckIndicator {...props} state={props.state ?? 'checked'} />
          <Text>Chosen option</Text>
        </HStack>
      ),
    },
    {
      id: 'selection-rows',
      title: 'Marking the chosen row',
      description:
        'Nothing is drawn beside unchosen rows, so a list shows no empty box per row. The row, not the mark, carries the selected state.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill">',
        '      <Text>Newest first</Text>',
        '    </StackItem>',
        '    <CheckIndicator state="checked" />',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill">',
        '      <Text>Oldest first</Text>',
        '    </StackItem>',
        '    <CheckIndicator state="unchecked" />',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill">',
        '      <Text>Most active</Text>',
        '    </StackItem>',
        '    <CheckIndicator state="unchecked" />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          {ROWS.map((row, index) => (
            <HStack key={row} gap={2} vAlign="center">
              <StackItem size="fill">
                <Text>{row}</Text>
              </StackItem>
              <CheckIndicator
                {...props}
                state={index === 0 ? 'checked' : 'unchecked'}
              />
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'busy',
      label: 'Busy, a spinner as the mark',
      props: {children: <Spinner size="sm" shade="inherit" />},
    },
    {
      id: 'unchecked',
      label: 'Unchecked (draws nothing)',
      props: {state: 'unchecked'},
    },
    {id: 'small', label: 'Small', props: {size: 'sm'}},
    {
      id: 'busy-disabled',
      label: 'Busy and disabled',
      props: {
        isDisabled: true,
        children: <Spinner size="sm" shade="inherit" />,
      },
    },
    {
      id: 'long-label',
      label: 'Beside a label that wraps',
      render: props => (
        <HStack gap={2} vAlign="center">
          <StackItem size="fill">
            <Text>{LONG_ROW}</Text>
          </StackItem>
          <CheckIndicator {...props} state={props.state ?? 'checked'} />
        </HStack>
      ),
    },
    {
      id: 'non-latin-rows',
      label: 'Non-Latin rows',
      example: 'selection-rows',
      render: props => (
        <VStack gap={2}>
          {['最新优先', 'الأقدم أولاً', 'Самые активные'].map((row, index) => (
            <HStack key={row} gap={2} vAlign="center">
              <StackItem size="fill">
                <Text>{row}</Text>
              </StackItem>
              <CheckIndicator
                {...props}
                state={index === 0 ? 'checked' : 'unchecked'}
              />
            </HStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'many-rows',
      label: 'Twenty rows, last one chosen',
      example: 'selection-rows',
      render: props => (
        <VStack gap={2}>
          {MANY_ROWS.map((row, index) => (
            <HStack key={row} gap={2} vAlign="center">
              <StackItem size="fill">
                <Text>{row}</Text>
              </StackItem>
              <CheckIndicator
                {...props}
                state={index === MANY_ROWS.length - 1 ? 'checked' : 'unchecked'}
              />
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
});
