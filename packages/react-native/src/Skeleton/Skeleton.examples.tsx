// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {StackItem} from '../Stack/StackItem';
import {VStack} from '../VStack/VStack';
import {Skeleton, type SkeletonProps} from './Skeleton';
import {SKELETON_CONTRACT} from './Skeleton.contract';

export const examples = defineExamples<SkeletonProps>({
  name: 'Skeleton',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "width/height take density-independent pixels only (omitted fills the parent, as core's '100%' default); core's CSS length strings ('50%', '2rem') are not offered.",
    },
    {
      kind: 'missing',
      text: "The placeholder pulses its fill in place; core's moving shimmer and its exact delay/stagger constants are not reproduced (the stagger uses the theme's motion durations).",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['radius'],
  examples: [
    {
      id: 'default',
      title: 'Skeleton',
      // Core's playground seeds width 320, wider than a phone's example area; 240 keeps a fixed-size block that fits.
      props: {
        ...seed<SkeletonProps>('Skeleton', SKELETON_CONTRACT),
        width: 240,
      },
      render: props => <Skeleton {...props} />,
    },
    {
      id: 'content-row',
      title: 'Matching the content it stands in for',
      description:
        'An avatar circle and two lines of text, staggered with index for a wave.',
      props: {},
      source: [
        '<HStack',
        '  gap={3}',
        '  vAlign="center"',
        '>',
        '  <Skeleton',
        '    width={40}',
        '    height={40}',
        '    radius="rounded"',
        '    index={0}',
        '  />',
        '  <StackItem size="fill">',
        '    <VStack gap={2}>',
        '      <Skeleton height={14} radius="1" index={1} />',
        '      <Skeleton width={160} height={12} radius="1" index={2} />',
        '    </VStack>',
        '  </StackItem>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} vAlign="center">
          <Skeleton
            {...props}
            width={40}
            height={40}
            radius="rounded"
            index={0}
          />
          <StackItem size="fill">
            <VStack gap={2}>
              <Skeleton {...props} height={14} radius="1" index={1} />
              <Skeleton
                {...props}
                width={160}
                height={12}
                radius="1"
                index={2}
              />
            </VStack>
          </StackItem>
        </HStack>
      ),
    },
  ],
  stories: [
    {
      id: 'rounded',
      label: 'Circle',
      props: {width: 48, height: 48, radius: 'rounded'},
    },
    {id: 'staggered', label: 'Staggered (index 3)', props: {index: 3}},
    // Edge cases.
    {
      id: 'fill-width',
      label: 'No width (fills the row)',
      render: () => <Skeleton height={16} />,
    },
    {
      id: 'zero-size',
      label: 'Zero width and height',
      props: {width: 0, height: 0},
    },
    {id: 'one-pixel', label: 'Hairline height (1)', props: {height: 1}},
    {id: 'very-tall', label: 'Very tall', props: {width: 120, height: 400}},
    {
      id: 'wider-than-screen',
      label: 'Wider than the screen',
      props: {width: 2000, height: 24},
    },
    {id: 'square-corners', label: 'Square corners', props: {radius: 'none'}},
    {
      id: 'largest-radius',
      label: 'Largest radius step',
      props: {width: 120, height: 120, radius: '4'},
    },
    {
      id: 'large-index',
      label: 'Late in a long stagger (index 40)',
      props: {index: 40},
    },
    {
      id: 'many',
      label: 'Twenty rows',
      render: props => (
        <VStack gap={2}>
          {Array.from({length: 20}, (_, index) => (
            <Skeleton
              key={index}
              {...props}
              width={props.width ?? 240}
              height={14}
              radius="1"
              index={index}
            />
          ))}
        </VStack>
      ),
    },
  ],
});
