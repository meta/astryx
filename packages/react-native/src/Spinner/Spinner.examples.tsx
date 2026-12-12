// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {ExampleBackdrop} from './internal/ExampleBackdrop';
import {Spinner, type SpinnerProps} from './Spinner';
import {SPINNER_CONTRACT} from './Spinner.contract';

export const examples = defineExamples<SpinnerProps>({
  name: 'Spinner',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['size', 'shade'],
  examples: [
    {
      id: 'default',
      title: 'Loading',
      props: {...seed<SpinnerProps>('Spinner', SPINNER_CONTRACT)},
      render: props => <Spinner {...props} />,
    },
    {
      id: 'sizes',
      title: 'Sizes',
      description: 'Ring diameters from the core contract.',
      props: {},
      source: [
        '<HStack',
        '  gap={5}',
        '  vAlign="end"',
        '>',
        '  <VStack gap={2} hAlign="center">',
        '    <Spinner size="sm" />',
        '    <Text type="supporting" color="secondary">sm</Text>',
        '  </VStack>',
        '  <VStack gap={2} hAlign="center">',
        '    <Spinner size="md" />',
        '    <Text type="supporting" color="secondary">md</Text>',
        '  </VStack>',
        '  <VStack gap={2} hAlign="center">',
        '    <Spinner size="lg" />',
        '    <Text type="supporting" color="secondary">lg</Text>',
        '  </VStack>',
        '  <VStack gap={2} hAlign="center">',
        '    <Spinner size="xl" />',
        '    <Text type="supporting" color="secondary">xl</Text>',
        '  </VStack>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={5} vAlign="end">
          {(['sm', 'md', 'lg', 'xl'] as const).map(size => (
            <VStack key={size} gap={2} hAlign="center">
              <Spinner {...props} size={size} />
              <Text type="supporting" color="secondary">
                {size}
              </Text>
            </VStack>
          ))}
        </HStack>
      ),
    },
    {
      id: 'on-media',
      title: 'On a dark surface',
      props: {shade: 'onMedia', size: 'lg', label: 'Uploading photo'},
      render: props => (
        <ExampleBackdrop>
          <Spinner {...props} />
        </ExampleBackdrop>
      ),
    },
  ],
  stories: [
    {
      id: 'labelled',
      label: 'With a label',
      props: {label: 'Fetching project updates'},
    },
    // Edge cases.
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Fetching every project update, comment and attachment shared with you since your last visit',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese label',
      props: {label: '正在加载项目更新'},
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {label: 'جارٍ تحميل التحديثات'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'smallest-labelled',
      label: 'Smallest, labelled',
      props: {size: 'sm', label: 'Saving'},
    },
    {
      id: 'largest-labelled',
      label: 'Largest, long label',
      props: {
        size: 'xl',
        label:
          'Preparing your export; this can take a few minutes for large workspaces',
      },
    },
    {
      id: 'on-media-long',
      label: 'On a dark surface, long label',
      example: 'on-media',
      props: {label: 'Uploading 24 photos to the shared family album'},
    },
    {
      id: 'inherit-in-text',
      label: 'Inherited colour beside text',
      render: () => (
        <HStack gap={2} vAlign="center">
          <Spinner shade="inherit" size="sm" />
          <Text color="secondary">Syncing</Text>
        </HStack>
      ),
    },
    {
      id: 'many',
      label: 'Twelve spinners in a row',
      render: props => (
        <HStack gap={2} wrap="wrap">
          {Array.from({length: 12}, (_, index) => (
            <Spinner key={index} {...props} size="sm" />
          ))}
        </HStack>
      ),
    },
  ],
});
