// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {SelectorOption, type SelectorOptionProps} from './SelectorOption';
import {SELECTOR_OPTION_CONTRACT} from './SelectorOption.contract';

export const examples = defineExamples<SelectorOptionProps>({
  name: 'SelectorOption',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core places SelectorOption inside Selector’s renderOption, which is web-only here (a render function returning web UI); Selector rows draw the option label, so the part is placed directly.',
    },
    {
      kind: 'missing',
      text: 'label and description take words (text slots); core accepts any React node.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['layout'],
  examples: [
    {
      id: 'default',
      title: 'Option content',
      props: {
        ...seed<SelectorOptionProps>(
          'SelectorOption',
          SELECTOR_OPTION_CONTRACT,
        ),
        label: 'Apple',
      },
      render: props => (
        <SelectorOption {...props} label={props.label ?? 'Apple'} />
      ),
    },
    {
      id: 'rich',
      title: 'Icon, description and end content',
      props: {},
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <SelectorOption',
        '    label="Production"',
        '    description="us-east"',
        '    icon="success"',
        '    endContent={<Badge label="Live" variant="success" />}',
        '  />',
        '  <SelectorOption',
        '    label="Staging"',
        '    description="us-west"',
        '    icon="warning"',
        '    endContent={<Badge label="Paused" variant="warning" />}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <SelectorOption
            {...props}
            label="Production"
            description="us-east"
            icon="success"
            endContent={<Badge label="Live" variant="success" />}
          />
          <SelectorOption
            {...props}
            label="Staging"
            description="us-west"
            icon="warning"
            endContent={<Badge label="Paused" variant="warning" />}
          />
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'icon', label: 'Icon', props: {icon: 'check'}},
    {
      id: 'description',
      label: 'Description',
      props: {description: 'Crisp and sweet'},
    },
    {
      id: 'inline',
      label: 'Description on the same line',
      props: {description: 'Crisp and sweet', layout: 'inline'},
    },
    // Edge cases.
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Organic Honeycrisp apples from the Yakima Valley, picked this week and delivered chilled',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Crisp, sweet and slightly tart; stays fresh for up to three weeks in the refrigerator and keeps its crunch when baked.',
      },
    },
    {
      id: 'long-inline',
      label: 'Long label and description on one line',
      props: {
        layout: 'inline',
        label: 'Organic Honeycrisp apples',
        description:
          'Picked this week in the Yakima Valley and delivered chilled',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {
        label:
          'https://grove.example.com/catalog/apples/honeycrisp/organic/yakima-valley',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese label, Arabic description',
      props: {label: '苹果', description: 'مقرمش وحلو'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
    {
      id: 'end-content',
      label: 'End badge',
      props: {endContent: <Badge label="New" />},
    },
    {
      id: 'everything-long',
      label: 'Icon, long label, description and end badge',
      props: {
        icon: 'success',
        label: 'Production cluster serving every customer in North America',
        description: 'us-east-1, us-east-2 and ca-central-1',
        endContent: <Badge label="Live" variant="success" />,
      },
    },
    {
      id: 'everything-inline',
      label: 'Icon, description and end badge on one line',
      props: {
        icon: 'warning',
        layout: 'inline',
        label: 'Staging',
        description: 'us-west',
        endContent: <Badge label="Paused" variant="warning" />,
      },
    },
    {
      id: 'many',
      label: 'Twenty options stacked',
      render: props => (
        <VStack gap={1}>
          {Array.from({length: 20}, (_, index) => (
            <SelectorOption
              key={index}
              {...props}
              label={`Warehouse ${index + 1}`}
              description={`Aisle ${index + 1}`}
            />
          ))}
        </VStack>
      ),
    },
  ],
});
