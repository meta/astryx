// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Spinner} from '../Spinner/Spinner';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {
  CheckboxIndicator,
  type CheckboxIndicatorProps,
} from './CheckboxIndicator';
import {CHECKBOX_INDICATOR_CONTRACT} from './CheckboxIndicator.contract';

const STATES = ['unchecked', 'checked', 'indeterminate'] as const;

export const examples = defineExamples<CheckboxIndicatorProps>({
  name: 'CheckboxIndicator',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "Replacement by name (core defineTheme({indicators: {checkbox: …}})) is not available: the library's ThemeDefinition has no indicators entry, so owners always draw this default.",
    },
    {
      kind: 'missing',
      text: "Theme component overrides for the 'checkbox-indicator' targets are not applied; the look follows theme tokens only.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['state', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Checkbox indicator',
      props: {
        ...seed<CheckboxIndicatorProps>(
          'CheckboxIndicator',
          CHECKBOX_INDICATOR_CONTRACT,
        ),
        state: 'checked',
      },
      render: props => (
        <CheckboxIndicator {...props} state={props.state ?? 'checked'} />
      ),
    },
    {
      id: 'restyle',
      title: 'Restyle an indicator',
      description:
        "Core restyles every indicator through theme component overrides; here those are not applied, so the look follows the theme's tokens: switch the theme to see the same states redrawn.",
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={3} vAlign="center">',
        '    <CheckboxIndicator size="md" state="unchecked" />',
        '    <CheckboxIndicator size="md" state="checked" />',
        '    <CheckboxIndicator size="md" state="indeterminate" />',
        '    <CheckboxIndicator',
        '      size="md"',
        '      state="unchecked"',
        '      isDisabled',
        '    />',
        '    <CheckboxIndicator size="md" state="checked" isDisabled />',
        '    <CheckboxIndicator',
        '      size="md"',
        '      state="indeterminate"',
        '      isDisabled',
        '    />',
        '  </HStack>',
        '  <HStack gap={3} vAlign="center">',
        '    <CheckboxIndicator size="sm" state="unchecked" />',
        '    <CheckboxIndicator size="sm" state="checked" />',
        '    <CheckboxIndicator size="sm" state="indeterminate" />',
        '    <CheckboxIndicator',
        '      size="sm"',
        '      state="unchecked"',
        '      isDisabled',
        '    />',
        '    <CheckboxIndicator size="sm" state="checked" isDisabled />',
        '    <CheckboxIndicator',
        '      size="sm"',
        '      state="indeterminate"',
        '      isDisabled',
        '    />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          {(['md', 'sm'] as const).map(size => (
            <HStack key={size} gap={3} vAlign="center">
              {STATES.map(state => (
                <CheckboxIndicator
                  key={state}
                  {...props}
                  size={size}
                  state={state}
                />
              ))}
              {STATES.map(state => (
                <CheckboxIndicator
                  key={`${state}-disabled`}
                  {...props}
                  size={size}
                  state={state}
                  isDisabled
                />
              ))}
            </HStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'replace-mark',
      title: 'Replace the mark',
      description:
        "Core replaces the whole indicator through the theme; that is not available here. What an owner can replace is the mark: children stand in for it, as CheckboxInput's busy Spinner does.",
      props: {state: 'checked'},
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <CheckboxIndicator state="checked">',
        '    <Spinner size="sm" shade="inherit" />',
        '  </CheckboxIndicator>',
        '  <Text type="supporting">Saving…</Text>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} vAlign="center">
          <CheckboxIndicator {...props} state={props.state ?? 'checked'}>
            <Spinner size="sm" shade="inherit" />
          </CheckboxIndicator>
          <Text type="supporting">Saving…</Text>
        </HStack>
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
    {
      id: 'indeterminate',
      label: 'Indeterminate',
      props: {state: 'indeterminate'},
    },
    {
      id: 'indeterminate-disabled',
      label: 'Indeterminate, disabled',
      props: {state: 'indeterminate', isDisabled: true},
    },
    {id: 'small', label: 'Small', props: {size: 'sm'}},
    {
      id: 'small-disabled',
      label: 'Small, disabled',
      props: {size: 'sm', isDisabled: true},
    },
    {
      id: 'busy-disabled',
      label: 'Busy and disabled',
      example: 'replace-mark',
      props: {isDisabled: true},
    },
    {
      id: 'busy-unchecked',
      label: 'Busy while unchecked',
      example: 'replace-mark',
      props: {state: 'unchecked'},
    },
    {
      id: 'long-label',
      label: 'Beside a label that wraps',
      render: props => (
        <HStack gap={2} vAlign="start">
          <CheckboxIndicator {...props} state={props.state ?? 'checked'} />
          <Text>
            Email me a summary of every change made to this project by anyone on
            the team, once a day
          </Text>
        </HStack>
      ),
    },
  ],
});
