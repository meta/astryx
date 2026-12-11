// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {SampleBlock, SampleFrame} from '../Layout/internal/samples';
import {AspectRatio, type AspectRatioProps} from './AspectRatio';
import {ASPECT_RATIO_CONTRACT} from './AspectRatio.contract';

// The manifest's child is a Center with a CSS `height: '100%'` (web-only here), so the slot uses a stand-in block
// that fills the box; the ratio is seeded.
const SEEDABLE = {
  ...ASPECT_RATIO_CONTRACT,
  core: Object.fromEntries(
    Object.entries(ASPECT_RATIO_CONTRACT.core).filter(
      ([prop]) => prop !== 'children',
    ),
  ),
};

/** The narrow columns of the Storybook's edge cases. */
const styles = StyleSheet.create({
  column48: {width: 48},
  column24: {width: 24},
});

export const examples = defineExamples<AspectRatioProps>({
  name: 'AspectRatio',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "fit='cover'/'contain' give each child the whole box but cannot crop or letterbox it: React Native has no object-fit and a parent cannot size or restyle its child without cloning, so the child must fill the slot itself (an Image with flex 1 and its own resizeMode).",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['shape'],
  examples: [
    {
      id: 'default',
      title: '16:9 box',
      props: seed<AspectRatioProps>('AspectRatio', SEEDABLE),
      source: [
        '// SampleBlock is a placeholder box the doc site draws, not a library component.',
        '<AspectRatio',
        '  ratio={16 / 9}',
        '>',
        '  <SampleBlock label="16:9" />',
        '</AspectRatio>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={16 / 9} {...props}>
            <SampleBlock label="16:9" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
    {
      id: 'circle',
      title: 'Circle (ratio 1, ellipse)',
      props: {ratio: 1, shape: 'ellipse', fit: 'cover'},
      source: [
        '// SampleBlock is a placeholder box the doc site draws, not a library component.',
        '<AspectRatio',
        '  ratio={1}',
        '  shape="ellipse"',
        '  fit="cover"',
        '>',
        '  <SampleBlock label="1:1" />',
        '</AspectRatio>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={1} {...props}>
            <SampleBlock label="1:1" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
    {
      id: 'portrait',
      title: 'Portrait 3:4',
      props: {ratio: 3 / 4, fit: 'center'},
      source: [
        '// SampleBlock is a placeholder box the doc site draws, not a library component.',
        '<AspectRatio',
        '  ratio={3 / 4}',
        '  fit="center"',
        '>',
        '  <SampleBlock label="3:4" />',
        '</AspectRatio>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={3 / 4} {...props}>
            <SampleBlock label="3:4" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'fit-cover', label: 'Fit cover', props: {fit: 'cover'}},
    {id: 'fit-contain', label: 'Fit contain', props: {fit: 'contain'}},
    {id: 'fit-center', label: 'Fit center', props: {fit: 'center'}},
    {id: 'ellipse-wide', label: 'Ellipse, 16:9', props: {shape: 'ellipse'}},
    {
      id: 'panorama',
      label: 'Panorama 4:1',
      props: {},
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={4} {...props}>
            <SampleBlock label="4:1" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
    {
      id: 'tall',
      label: 'Very tall 1:3',
      props: {},
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={1 / 3} {...props}>
            <SampleBlock label="1:3" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
    {
      id: 'tiny-ratio-wide',
      label: 'Extreme 10:1 strip',
      props: {},
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={10} {...props}>
            <SampleBlock label="10:1" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
    {
      id: 'long-content',
      label: 'Long words inside the box',
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={16 / 9} {...props}>
            <SampleBlock label="A video thumbnail placeholder with a very long caption that has to wrap inside the box without overflowing it" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic caption',
      render: props => (
        <SampleFrame>
          <AspectRatio ratio={16 / 9} {...props}>
            <SampleBlock label="李小龍 · مرحبا بالعالم" />
          </AspectRatio>
        </SampleFrame>
      ),
    },
    {
      id: 'narrow',
      label: 'In a narrow column',
      props: {shape: 'ellipse'},
      render: props => (
        <HStack gap={2}>
          <View style={styles.column48}>
            <AspectRatio ratio={1} {...props}>
              <SampleBlock label="1:1" />
            </AspectRatio>
          </View>
          <View style={styles.column24}>
            <AspectRatio ratio={1} {...props}>
              <SampleBlock label="" />
            </AspectRatio>
          </View>
        </HStack>
      ),
    },
  ],
});
