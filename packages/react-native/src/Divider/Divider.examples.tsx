// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ExampleFrame} from '../Stack/internal/ExampleTile';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Divider, type DividerProps} from './Divider';
import {DIVIDER_CONTRACT} from './Divider.contract';

/** The narrow columns of the Storybook's edge cases. */
const styles = StyleSheet.create({column: {width: 140}});

export const examples = defineExamples<DividerProps>({
  name: 'Divider',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Not announced as a separator: React Native has no separator role, so an unlabelled divider is hidden from screen readers and a labelled one reads as its label text',
    },
    {
      kind: 'missing',
      text: 'isFullBleed cancels the padding of the nearest HStack, VStack or Stack only; inside any other container (which publishes no padding) it has no effect',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Between sections',
      props: {...seed<DividerProps>('Divider', DIVIDER_CONTRACT)},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Text>Account details</Text>',
        '  <Divider />',
        '  <Text>Notification settings</Text>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={3}>
          <Text>Account details</Text>
          <Divider {...props} />
          <Text>Notification settings</Text>
        </VStack>
      ),
    },
    {
      id: 'vertical',
      title: 'Vertical, between row items',
      props: {orientation: 'vertical'},
      source: [
        '<HStack',
        '  gap={3}',
        '  vAlign="stretch"',
        '>',
        '  <VStack gap={1} hAlign="center">',
        '    <Icon icon="create" />',
        '    <Text>Edit</Text>',
        '    <Text type="supporting" color="secondary">Rename</Text>',
        '  </VStack>',
        '  <Divider orientation="vertical" />',
        '  <VStack gap={1} hAlign="center">',
        '    <Icon icon="share" />',
        '    <Text>Share</Text>',
        '    <Text type="supporting" color="secondary">Link</Text>',
        '  </VStack>',
        '  <Divider orientation="vertical" />',
        '  <VStack gap={1} hAlign="center">',
        '    <Icon icon="trash" />',
        '    <Text>Delete</Text>',
        '    <Text type="supporting" color="secondary">Trash</Text>',
        '  </VStack>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} vAlign="stretch">
          <VStack gap={1} hAlign="center">
            <Icon icon="create" />
            <Text>Edit</Text>
            <Text type="supporting" color="secondary">
              Rename
            </Text>
          </VStack>
          <Divider {...props} />
          <VStack gap={1} hAlign="center">
            <Icon icon="share" />
            <Text>Share</Text>
            <Text type="supporting" color="secondary">
              Link
            </Text>
          </VStack>
          <Divider {...props} />
          <VStack gap={1} hAlign="center">
            <Icon icon="trash" />
            <Text>Delete</Text>
            <Text type="supporting" color="secondary">
              Trash
            </Text>
          </VStack>
        </HStack>
      ),
    },
    {
      id: 'full-bleed',
      title: 'Full bleed inside a padded stack',
      props: {isFullBleed: true},
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <Text>Reaches the stack edges</Text>',
        '  <Divider isFullBleed />',
        '  <Text>Below the divider</Text>',
        '</VStack>',
      ].join('\n'),
      // ExampleFrame draws the stack's edge, so full bleed reads against the inset state.
      render: props => (
        <ExampleFrame>
          <VStack gap={3} padding={4}>
            <Text>Reaches the stack edges</Text>
            <Divider {...props} />
            <Text>Below the divider</Text>
          </VStack>
        </ExampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'labelled', label: 'Labelled', props: {label: 'or'}},
    {
      id: 'vertical-labelled',
      label: 'Vertical, labelled',
      example: 'vertical',
      props: {label: 'or'},
    },
    {
      id: 'full-bleed-inset',
      label: 'Inset inside a padded stack',
      example: 'full-bleed',
      props: {isFullBleed: false},
    },
    {id: 'strong', label: 'Strong', props: {variant: 'strong'}},
    {
      id: 'strong-labelled',
      label: 'Strong, labelled',
      props: {variant: 'strong', label: 'or'},
    },
    {
      id: 'vertical-strong',
      label: 'Vertical, strong',
      example: 'vertical',
      props: {variant: 'strong'},
    },
    {
      id: 'full-bleed-labelled',
      label: 'Full bleed, labelled',
      example: 'full-bleed',
      props: {label: 'Earlier'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Messages from before you joined the conversation on March 21, 2026 are hidden',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label (a URL)',
      props: {
        label:
          'https://chat.example.com/conversations/design-systems/archive/2026-03-21',
      },
    },
    {id: 'chinese-label', label: 'Chinese label', props: {label: '或者'}},
    {id: 'arabic-label', label: 'Arabic label', props: {label: 'أو'}},
    {
      id: 'mixed-label',
      label: 'Mixed-script label',
      props: {label: 'Today 今天 اليوم'},
    },
    {
      id: 'vertical-long-label',
      label: 'Vertical, long label',
      example: 'vertical',
      props: {label: 'or choose another action'},
    },
    {
      id: 'narrow-long-label',
      label: 'Long label in a narrow column (140 wide)',
      props: {label: 'Messages from before you joined'},
      render: props => (
        <View style={styles.column}>
          <VStack gap={3}>
            <Text>Above</Text>
            <Divider {...props} />
            <Text>Below</Text>
          </VStack>
        </View>
      ),
    },
    {
      id: 'many-dividers',
      label: '20 dividers in a list',
      render: props => (
        <VStack gap={2}>
          {Array.from({length: 20}, (_, index) => (
            <React.Fragment key={index}>
              <Text>{`Row ${index + 1}`}</Text>
              <Divider {...props} />
            </React.Fragment>
          ))}
        </VStack>
      ),
    },
  ],
});
