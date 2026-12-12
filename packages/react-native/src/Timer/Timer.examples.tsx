// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Spinner} from '../Spinner/Spinner';
import {Text} from '../Text/Text';
import {Timer, type TimerProps} from './Timer';
import {TIMER_CONTRACT} from './Timer.contract';
import {VStack} from '../VStack/VStack';

export const examples = defineExamples<TimerProps>({
  name: 'Timer',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['format'],
  examples: [
    {
      id: 'default',
      title: 'Elapsed duration',
      description: 'Counts from mount in compact units.',
      props: {...seed<TimerProps>('Timer', TIMER_CONTRACT)},
      render: props => <Timer {...props} />,
    },
    {
      id: 'stopwatch-clock',
      title: 'Stopwatch clock',
      description:
        'm:ss, then h:mm:ss after an hour (here started an hour and two minutes ago).',
      props: {format: 'clock'},
      source: '<Timer format="clock" startTime={Date.now() - 3_725_000} />',
      render: (props, state) => {
        const [startTime] = state.useValue('startTime', Date.now() - 3_725_000);
        return (
          <Timer
            {...props}
            {...(startTime !== undefined ? {startTime} : null)}
          />
        );
      },
    },
    {
      id: 'started-before-mount',
      title: 'Operation that started before mount',
      description:
        'startTime makes the display cover the whole wait (here, about an hour ago).',
      props: {},
      source: '<Timer startTime={Date.now() - 3_725_000} />',
      render: (props, state) => {
        const [startTime] = state.useValue('startTime', Date.now() - 3_725_000);
        return (
          <Timer
            {...props}
            {...(startTime !== undefined ? {startTime} : null)}
          />
        );
      },
    },
    {
      id: 'match-surrounding-text',
      title: 'Match surrounding text',
      description:
        "type and color 'inherit' take an owner's text; with no owner they read as body text.",
      props: {type: 'inherit', color: 'inherit'},
      source: [
        '<HStack',
        '  gap={1}',
        '  vAlign="center"',
        '>',
        '  <Spinner size="sm" />',
        '  <Text>Processing for</Text>',
        '  <Timer type="inherit" color="inherit" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={1} vAlign="center">
          <Spinner size="sm" />
          <Text>Processing for</Text>
          <Timer {...props} />
        </HStack>
      ),
    },
    {
      id: 'prominent',
      title: 'Prominent elapsed time',
      description: 'Body type at the lg size, primary colour, semibold.',
      props: {type: 'body', size: 'lg', color: 'primary', weight: 'semibold'},
      render: props => <Timer {...props} />,
    },
  ],
  stories: [
    {id: 'clock-from-zero', label: 'Clock from zero', props: {format: 'clock'}},
    {
      id: 'just-under-an-hour',
      label: 'Clock just under an hour',
      props: {format: 'clock', startTime: Date.now() - 3_599_000},
    },
    {
      id: 'clock-days',
      label: 'Clock after four days',
      props: {format: 'clock', startTime: Date.now() - 100 * 3_600_000},
    },
    {
      id: 'elapsed-days',
      label: 'Elapsed after three days',
      props: {startTime: Date.now() - 3 * 86_400_000 - 5 * 3_600_000},
    },
    {
      id: 'elapsed-year',
      label: 'Elapsed after a year',
      props: {startTime: Date.now() - 366 * 86_400_000},
    },
    {
      id: 'future-start',
      label: 'Start time in the future',
      props: {startTime: Date.now() + 3_600_000},
    },
    {id: 'smallest', label: 'Smallest size', props: {size: '4xs'}},
    {
      id: 'largest-display',
      label: 'Largest display type',
      props: {type: 'display-1', format: 'clock'},
    },
    {
      id: 'disabled-colour',
      label: 'Disabled colour',
      props: {color: 'disabled'},
    },
    {
      id: 'accent-bold',
      label: 'Accent and bold',
      props: {color: 'accent', weight: 'bold'},
    },
    {
      id: 'code-type',
      label: 'Code type',
      props: {type: 'code', format: 'clock'},
    },
    {
      id: 'inherit-without-owner',
      label: 'Inherit with no owner text',
      props: {type: 'inherit', color: 'inherit'},
    },
    {
      id: 'long-words-beside',
      label: 'Beside long words',
      example: 'match-surrounding-text',
      render: props => (
        <HStack gap={1} vAlign="center" wrap="wrap">
          <Spinner size="sm" />
          <Text>
            Uploading the quarterly planning recordings to the shared team drive
            for
          </Text>
          <Timer {...props} />
        </HStack>
      ),
    },
    {
      id: 'arabic-beside',
      label: 'Beside Arabic words',
      example: 'match-surrounding-text',
      render: props => (
        <HStack gap={1} vAlign="center">
          <Spinner size="sm" />
          <Text>قيد المعالجة منذ</Text>
          <Timer {...props} />
        </HStack>
      ),
    },
    {
      id: 'twenty-timers',
      label: 'Twenty timers in a list',
      render: props => (
        <VStack gap={1}>
          {Array.from({length: 20}, (_, index) => (
            <HStack key={index} gap={2} vAlign="center">
              <Text>{`Job ${index + 1}`}</Text>
              <Timer
                {...props}
                format={index % 2 === 0 ? 'clock' : 'elapsed'}
                startTime={Date.now() - index * 7_919_000}
              />
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
});
