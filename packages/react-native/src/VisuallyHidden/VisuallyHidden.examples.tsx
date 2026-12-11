// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {BesideTextSample, GroupSample} from './internal/samples';
import {VisuallyHidden, type VisuallyHiddenProps} from './VisuallyHidden';
import {VISUALLY_HIDDEN_CONTRACT} from './VisuallyHidden.contract';

// The hidden words draw nothing, so each preview shows the visible content around them; the words are what a
// screen reader reads at that position.
const TWENTY = [
  'Open',
  'Closed',
  'Assigned to me',
  'Created by me',
  'Mentioned',
  'This week',
  'Last week',
  'This month',
  'High priority',
  'Low priority',
  'Bug',
  'Feature',
  'Docs',
  'Design',
  'Blocked',
  'In review',
  'Ready',
  'Shipped',
  'Archived',
  'Starred',
];

export const examples = defineExamples<VisuallyHiddenProps>({
  name: 'VisuallyHidden',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'Inside a parent Text it is a span of that Text: read with the parent’s words rather than as its own element, and laid out at its words’ width (painted transparent), not with zero layout. Place it beside Text, not inside it.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Names a group whose items stay separate',
      description:
        'Read first as its own element; the container carries no label, because a container label would neither name nor merge its items.',
      props: {
        ...seed<VisuallyHiddenProps>(
          'VisuallyHidden',
          VISUALLY_HIDDEN_CONTRACT,
        ),
        children: 'Filters',
      },
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <VisuallyHidden>Filters</VisuallyHidden>',
        '  <Text accessible dynamicTypeRamp="body">Open</Text>',
        '  <Text accessible dynamicTypeRamp="body">',
        '    Assigned to me',
        '  </Text>',
        '  <Text accessible dynamicTypeRamp="body">This week</Text>',
        '  <Text type="supporting" color="secondary">',
        '    Read aloud: “Filters”, then each filter',
        '  </Text>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          <GroupSample
            name={<VisuallyHidden {...props} />}
            items={['Open', 'Assigned to me', 'This week']}
          />
          <Text
            type="supporting"
            color="secondary">{`Read aloud: “${typeof props.children === 'string' ? props.children : 'Filters'}”, then each filter`}</Text>
        </VStack>
      ),
    },
    {
      id: 'beside-text',
      title: 'Supplementary words beside visible text',
      props: {children: 'out of 5 stars, from 120 reviews'},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <Text dynamicTypeRamp="body">4.5 ★</Text>',
        '  <VisuallyHidden>',
        '    out of 5 stars, from 120 reviews',
        '  </VisuallyHidden>',
        '  <Text type="supporting" color="secondary">',
        '    Read aloud: “4.5 out of 5 stars, from 120 reviews”',
        '  </Text>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          <BesideTextSample
            visible="4.5 ★"
            hidden={<VisuallyHidden {...props} />}
          />
          <Text
            type="supporting"
            color="secondary">{`Read aloud: “4.5 ${typeof props.children === 'string' ? props.children : ''}”`}</Text>
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'heading', label: 'Read as a heading', props: {isHeading: true}},
    {
      id: 'long-name',
      label: 'Long group name',
      props: {
        children:
          'Filters for the issues list, applied in the order you added them, from the most recent',
      },
    },
    {id: 'single-word', label: 'One-word name', props: {children: 'Tags'}},
    {id: 'chinese', label: 'Chinese name', props: {children: '筛选条件'}},
    {id: 'arabic', label: 'Arabic name', props: {children: 'مرحبا بالعالم'}},
    {
      id: 'many-items',
      label: 'Name for twenty items',
      render: props => (
        <GroupSample name={<VisuallyHidden {...props} />} items={TWENTY} />
      ),
    },
    {
      id: 'long-beside',
      label: 'Long words beside visible text',
      example: 'beside-text',
      props: {
        children:
          'out of 5 stars, from 12,480 verified reviews written in the last twelve months by customers in 31 countries',
      },
    },
    {
      id: 'beside-chinese',
      label: 'Chinese words beside visible text',
      example: 'beside-text',
      props: {children: '满分5星，共120条评价'},
    },
    {
      id: 'beside-arabic',
      label: 'Arabic words beside visible text',
      example: 'beside-text',
      props: {children: 'من 5 نجوم، من 120 مراجعة'},
    },
    {
      id: 'element-child',
      label: 'An element instead of words',
      example: 'beside-text',
      props: {children: <Text>out of 5 stars</Text>},
    },
  ],
});
