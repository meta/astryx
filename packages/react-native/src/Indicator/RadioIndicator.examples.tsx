// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {RadioIndicator, type RadioIndicatorProps} from './RadioIndicator';
import {RADIO_INDICATOR_CONTRACT} from './RadioIndicator.contract';

const MANY_OPTIONS = [
  'Standard',
  'Express',
  'Overnight',
  'Same day',
  'Pick up in store',
  'Locker',
  'Curbside',
  'Drone',
  'Bike courier',
  'Freight',
  'Economy',
  'Priority',
  'International',
  'Signature required',
  'Leave at door',
  'Neighbour',
  'Reception',
  'Post office',
  'Weekend',
  'Evening',
];
const OPTIONS = [
  'Standard shipping',
  'Express shipping',
  'Pick up in store',
] as const;

export const examples = defineExamples<RadioIndicatorProps>({
  name: 'RadioIndicator',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "Replacement by name (core defineTheme({indicators: {radio: …}}), or mapping the check indicator to a radio) is not available: the library's ThemeDefinition has no indicators entry.",
    },
    {
      kind: 'missing',
      text: "Theme component overrides for the 'radio-indicator' targets are not applied; the look follows theme tokens only.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['state', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Radio indicator',
      props: {
        ...seed<RadioIndicatorProps>(
          'RadioIndicator',
          RADIO_INDICATOR_CONTRACT,
        ),
        state: 'checked',
      },
      render: props => (
        <RadioIndicator {...props} state={props.state ?? 'checked'} />
      ),
    },
    {
      id: 'single-selection',
      title: 'Use radio visuals for single selection',
      description:
        'Unlike a check, a radio draws in both states, so every option shows its circle. Core reaches every selection slot through the theme; here an owner draws RadioIndicator in its rows directly.',
      props: {size: 'sm'},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={2} vAlign="center">',
        '    <RadioIndicator size="sm" state="checked" />',
        '    <Text>Standard shipping</Text>',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <RadioIndicator size="sm" state="unchecked" />',
        '    <Text>Express shipping</Text>',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <RadioIndicator size="sm" state="unchecked" />',
        '    <Text>Pick up in store</Text>',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          {OPTIONS.map((option, index) => (
            <HStack key={option} gap={2} vAlign="center">
              <RadioIndicator
                {...props}
                state={index === 0 ? 'checked' : 'unchecked'}
              />
              <Text>{option}</Text>
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-unchecked',
      label: 'Disabled, unchecked',
      props: {state: 'unchecked', isDisabled: true},
    },
    {id: 'unchecked', label: 'Unchecked', props: {state: 'unchecked'}},
    {id: 'small', label: 'Small', props: {size: 'sm'}},
    {
      id: 'small-disabled',
      label: 'Small, disabled',
      props: {size: 'sm', isDisabled: true},
    },
    {
      id: 'long-options',
      label: 'Options that wrap',
      example: 'single-selection',
      render: props => (
        <VStack gap={2}>
          {[
            'Standard shipping, five to seven business days, free on orders over fifty dollars',
            'Express shipping, next business day when ordered before noon',
          ].map((option, index) => (
            <HStack key={option} gap={2} vAlign="start">
              <RadioIndicator
                {...props}
                state={index === 0 ? 'checked' : 'unchecked'}
              />
              <Text>{option}</Text>
            </HStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'non-latin-options',
      label: 'Non-Latin options',
      example: 'single-selection',
      render: props => (
        <VStack gap={2}>
          {['标准配送', 'شحن سريع', 'Самовывоз'].map((option, index) => (
            <HStack key={option} gap={2} vAlign="center">
              <RadioIndicator
                {...props}
                state={index === 0 ? 'checked' : 'unchecked'}
              />
              <Text>{option}</Text>
            </HStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'many-options',
      label: 'Twenty options, none chosen',
      example: 'single-selection',
      render: props => (
        <VStack gap={2}>
          {MANY_OPTIONS.map(option => (
            <HStack key={option} gap={2} vAlign="center">
              <RadioIndicator {...props} state="unchecked" />
              <Text>{option}</Text>
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
});
