// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {SizeSample} from './internal/SizeSample';
import {SizeProvider, type SizeProviderProps} from './SizeProvider';
import {SIZE_PROVIDER_CONTRACT} from './SizeProvider.contract';

// The swatches stand in for Icon and other sized parts, which ship in other batches; they read the slot
// size exactly as those parts will.
export const examples = defineExamples<SizeProviderProps>({
  name: 'SizeProvider',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Unsized parts follow the provider; an explicit size wins',
      props: {
        ...seed<SizeProviderProps>('SizeProvider', SIZE_PROVIDER_CONTRACT),
        value: 'lg',
      },
      source: [
        '// SizeSample is the doc site’s swatch that draws the slot size it reads, not a library component.',
        '<SizeProvider',
        '  value="lg"',
        '>',
        '  <SizeSample label="inherits" />',
        '  <SizeSample label="explicit sm" size="sm" />',
        '</SizeProvider>',
      ].join('\n'),
      render: props => (
        <SizeProvider {...props} value={props.value ?? 'lg'}>
          <SizeSample label="inherits" />
          <SizeSample label="explicit sm" size="sm" />
        </SizeProvider>
      ),
    },
    {
      id: 'nested',
      title: 'The nearest provider wins',
      props: {value: 'sm'},
      source: [
        '// SizeSample is the doc site’s swatch that draws the slot size it reads, not a library component.',
        '<>',
        '  <SizeSample',
        '    label="no provider"',
        '  />',
        '  <SizeProvider',
        '    value="lg"',
        '  >',
        '    <SizeSample label="outer lg" />',
        '    <SizeProvider value="sm">',
        '      <SizeSample label="inner" />',
        '    </SizeProvider>',
        '  </SizeProvider>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          <SizeSample label="no provider" />
          <SizeProvider value="lg">
            <SizeSample label="outer lg" />
            <SizeProvider {...props} value={props.value ?? 'sm'}>
              <SizeSample label="inner" />
            </SizeProvider>
          </SizeProvider>
        </View>
      ),
    },
    {
      id: 'reset',
      title: 'value={null} clears an outer provider',
      props: {value: null},
      source: [
        '// SizeSample is the doc site’s swatch that draws the slot size it reads, not a library component.',
        '<SizeProvider',
        '  value="lg"',
        '>',
        '  <SizeSample label="outer lg" />',
        '  <SizeProvider value={null}>',
        '    <SizeSample label="part default" />',
        '  </SizeProvider>',
        '</SizeProvider>',
      ].join('\n'),
      render: props => (
        <SizeProvider value="lg">
          <SizeSample label="outer lg" />
          <SizeProvider {...props} value={props.value ?? null}>
            <SizeSample label="part default" />
          </SizeProvider>
        </SizeProvider>
      ),
    },
  ],
  stories: [
    {id: 'sm', label: 'Small', props: {value: 'sm'}},
    {id: 'md', label: 'Medium', props: {value: 'md'}},
    // Edge cases.
    {
      id: 'null-alone',
      label: 'value={null} with no outer provider',
      props: {value: null},
      render: props => (
        <SizeProvider {...props} value={null}>
          <SizeSample label="part default" />
        </SizeProvider>
      ),
    },
    {
      id: 'real-parts',
      label: 'Buttons inside a small provider',
      props: {value: 'sm'},
      render: props => (
        <SizeProvider {...props} value={props.value ?? 'sm'}>
          <View>
            <Button label="Save draft" icon="upload" />
            <IconButton label="Search" icon="search" />
            <Button label="Explicit large" size="lg" />
          </View>
        </SizeProvider>
      ),
    },
    {
      id: 'deep-nesting',
      label: 'Five providers nested',
      render: () => (
        <SizeProvider value="lg">
          <SizeSample label="level 1 lg" />
          <SizeProvider value="sm">
            <SizeSample label="level 2 sm" />
            <SizeProvider value={null}>
              <SizeSample label="level 3 cleared" />
              <SizeProvider value="md">
                <SizeSample label="level 4 md" />
                <SizeProvider value="lg">
                  <SizeSample label="level 5 lg" />
                </SizeProvider>
              </SizeProvider>
            </SizeProvider>
          </SizeProvider>
        </SizeProvider>
      ),
    },
    {
      id: 'many-children',
      label: 'Twenty parts',
      props: {value: 'lg'},
      render: props => (
        <SizeProvider {...props} value={props.value ?? 'lg'}>
          {Array.from({length: 20}, (_, index) => (
            <SizeSample
              key={index}
              label={`part ${index + 1}`}
              {...(index % 5 === 4 ? {size: 'sm' as const} : null)}
            />
          ))}
        </SizeProvider>
      ),
    },
    {
      id: 'long-label',
      label: 'Long part label',
      props: {value: 'lg'},
      render: props => (
        <SizeProvider {...props} value={props.value ?? 'lg'}>
          <SizeSample label="a part whose label is long enough to wrap onto a second line on a narrow phone" />
        </SizeProvider>
      ),
    },
  ],
});
