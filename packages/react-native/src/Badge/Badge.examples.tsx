// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {StackItem} from '../Stack/StackItem';
import {Badge, type BadgeLabelProps} from './Badge';
import {BADGE_CONTRACT} from './Badge.contract';

const PALETTE = [
  'neutral',
  'info',
  'success',
  'warning',
  'error',
  'blue',
  'cyan',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
] as const;

/** The narrow columns of the Storybook's edge cases. */
const styles = StyleSheet.create({column: {width: 96}});

export const examples = defineExamples<BadgeLabelProps>({
  name: 'Badge',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['variant', 'appearance'],
  examples: [
    {
      id: 'default',
      title: 'Badge',
      props: {...seed<BadgeLabelProps>('Badge', BADGE_CONTRACT)},
      render: props => <Badge {...props} label={props.label ?? 'Badge'} />,
    },
    {
      id: 'palette',
      title: 'Semantic and category colours',
      description:
        'Semantic variants are solid; colour variants are tinted tags.',
      props: {},
      source: [
        '<HStack',
        '  gap={2}',
        '  wrap="wrap"',
        '>',
        '  <Badge variant="neutral" label="neutral" />',
        '  <Badge variant="info" label="info" />',
        '  <Badge variant="success" label="success" />',
        '  {/* …and 11 more Badge like these */}',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} wrap="wrap">
          {PALETTE.map(variant => (
            <Badge key={variant} {...props} variant={variant} label={variant} />
          ))}
        </HStack>
      ),
    },
    {
      id: 'outline',
      title: 'Outline',
      description:
        'No fill: a stroke and words in the variant’s colours. Neutral is the muted tag.',
      props: {appearance: 'outline'},
      source: [
        '<HStack',
        '  gap={2}',
        '  wrap="wrap"',
        '>',
        '  <Badge appearance="outline" variant="neutral" label="Beta" />',
        '  <Badge appearance="outline" variant="info" label="info" />',
        '  <Badge appearance="outline" variant="success" label="success" />',
        '  {/* …and 11 more Badge like these */}',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} wrap="wrap">
          {PALETTE.map(variant => (
            <Badge
              key={variant}
              {...props}
              appearance={props.appearance ?? 'outline'}
              variant={variant}
              label={variant === 'neutral' ? 'Beta' : variant}
            />
          ))}
        </HStack>
      ),
    },
    {
      id: 'beside-title',
      title: 'Status beside a title',
      description:
        'In a narrow row the label is cut with an ellipsis instead of escaping the row.',
      props: {
        variant: 'warning',
        label: 'Needs review from the release owners',
        icon: 'warning',
      },
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <StackItem size="static">',
        '    <Heading level={4}>Release</Heading>',
        '  </StackItem>',
        '  <Badge',
        '    variant="warning"',
        '    label="Needs review from the release owners"',
        '    icon="warning"',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} vAlign="center">
          <StackItem size="static">
            <Heading level={4}>Release</Heading>
          </StackItem>
          <Badge {...props} label={props.label ?? 'Needs review'} />
        </HStack>
      ),
    },
  ],
  stories: [
    {
      id: 'spoken-label',
      label: 'Count with a spoken label',
      props: {label: '3', accessibilityLabel: '3 unread'},
    },
    {
      id: 'outline-icon',
      label: 'Outline with icon',
      props: {
        appearance: 'outline',
        variant: 'success',
        label: 'Passed',
        icon: 'success',
      },
    },
    {
      id: 'outline-long',
      label: 'Outline, long label',
      props: {
        appearance: 'outline',
        label:
          'Waiting on approval from three release owners before this can ship to everyone',
      },
    },
    {
      id: 'with-icon',
      label: 'With icon',
      props: {variant: 'success', label: 'Passed', icon: 'success'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        variant: 'info',
        label:
          'Scheduled for the next release train after the security review and the accessibility audit both pass',
      },
    },
    {
      id: 'long-label-icon',
      label: 'Long label with icon',
      props: {
        variant: 'warning',
        icon: 'warning',
        label:
          'Waiting on approval from three release owners before this can ship to everyone',
      },
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken long word',
      props: {
        variant: 'neutral',
        label: 'feature/storybook-edge-cases-long-branch-name-2026-11-07',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {variant: 'purple', label: '李小龍 · مرحبا بالعالم'},
    },
    {
      id: 'single-character',
      label: 'Single character',
      props: {variant: 'error', label: '3'},
    },
    {
      id: 'empty-label',
      label: 'Empty label',
      props: {variant: 'neutral', label: ''},
    },
    {
      id: 'icon-empty-label',
      label: 'Icon with an empty label',
      props: {variant: 'success', icon: 'success', label: ''},
    },
    {
      id: 'narrow',
      label: 'In a narrow column',
      props: {variant: 'teal', icon: 'info', label: 'Synced to every device'},
      render: props => (
        <View style={styles.column}>
          <Badge {...props} label={props.label ?? 'Badge'} />
        </View>
      ),
    },
    {
      id: 'many',
      label: 'Twenty-eight badges in a row',
      render: props => (
        <HStack gap={1} wrap="wrap">
          {[...PALETTE, ...PALETTE].map((variant, index) => (
            <Badge
              key={index}
              {...props}
              variant={variant}
              label={`${variant} ${index + 1}`}
            />
          ))}
        </HStack>
      ),
    },
  ],
});
