// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {Token, type TokenPlainProps} from './Token';
import {TOKEN_CONTRACT} from './Token.contract';

const MANY = [
  'Design',
  'Engineering',
  'Research',
  'Marketing',
  'Sales',
  'Support',
  'Finance',
  'Legal',
  'Security',
  'Privacy',
  'Accessibility',
  'Performance',
  'Reliability',
  'Data',
  'Infrastructure',
  'Mobile',
  'Web',
  'Localization',
  'Documentation',
  'Hiring',
  'Onboarding',
  'Billing',
  'Growth',
  'Partnerships',
  'Analytics',
  'Operations',
  'Quality',
  'Compliance',
  'Content',
  'Community',
];
const COLORS = [
  'default',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'cyan',
  'blue',
  'purple',
  'pink',
  'gray',
] as const;

export const examples = defineExamples<TokenPlainProps>({
  name: 'Token',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['color', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Token',
      props: {
        ...seed<TokenPlainProps>('Token', TOKEN_CONTRACT),
        label: 'Design',
      },
      render: props => <Token {...props} label={props.label ?? 'Design'} />,
    },
    {
      id: 'colors',
      title: 'Colours for categories',
      props: {},
      source: [
        '<HStack',
        '  gap={1}',
        '  wrap="wrap"',
        '>',
        '  <Token color="default" label="default" />',
        '  <Token color="red" label="red" />',
        '  <Token color="orange" label="orange" />',
        '  {/* …and 8 more Token like these */}',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={1} wrap="wrap">
          {COLORS.map(color => (
            <Token key={color} {...props} color={color} label={color} />
          ))}
        </HStack>
      ),
    },
    {
      id: 'filters',
      title: 'Active filters',
      description:
        'Each token opens its filter on press and has its own remove button.',
      props: {color: 'blue'},
      source: [
        '<HStack',
        '  gap={1}',
        '  wrap="wrap"',
        '>',
        '  <Token',
        '    color="blue"',
        '    label="In review"',
        '    onClick={() => …}',
        '    onRemove={() => …}',
        '  />',
        '  <Token',
        '    color="blue"',
        '    label="Assigned to me"',
        '    onClick={() => …}',
        '    onRemove={() => …}',
        '    description="Filter by assignee"',
        '  />',
        '  <Token',
        '    color="blue"',
        '    label="Docs"',
        '    href="https://example.com/tags/docs"',
        '    endContent={<Icon icon="externalLink" />}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={1} wrap="wrap">
          <Token
            {...props}
            label="In review"
            onClick={() => undefined}
            onRemove={() => undefined}
          />
          <Token
            {...props}
            label="Assigned to me"
            onClick={() => undefined}
            onRemove={() => undefined}
            description="Filter by assignee"
          />
          <Token
            {...props}
            label="Docs"
            href="https://example.com/tags/docs"
            endContent={<Icon icon="externalLink" />}
          />
        </HStack>
      ),
    },
    {
      id: 'end-content',
      title: 'Trailing content',
      props: {label: 'Reviewers'},
      source: [
        '<HStack',
        '  gap={2}',
        '>',
        '  <Token label="Reviewers" endContent={<Badge label="3" />} />',
        '  <Token',
        '    label="Sort"',
        '    endContent={<Icon icon="chevronDown" />}',
        '    onClick={() => …}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2}>
          <Token
            {...props}
            label={props.label ?? 'Reviewers'}
            endContent={<Badge label="3" />}
          />
          <Token
            {...props}
            label="Sort"
            endContent={<Icon icon="chevronDown" />}
            onClick={() => undefined}
          />
        </HStack>
      ),
    },
  ],
  stories: [
    {
      id: 'named-remove',
      label: 'Remove button named by the caller',
      props: {
        label: 'Category',
        onRemove: () => undefined,
        removeLabel: 'Remove filter Category',
      },
    },
    {id: 'removable', label: 'Removable', props: {onRemove: () => undefined}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isDisabled: true, onRemove: () => undefined},
    },
    {
      id: 'with-icon',
      label: 'With an icon',
      props: {icon: 'check', color: 'green', label: 'Active'},
    },
    {
      id: 'label-hidden',
      label: 'Icon only, label hidden',
      props: {
        icon: 'warning',
        isLabelHidden: true,
        label: 'Blocked',
        color: 'red',
      },
    },
    {id: 'clickable', label: 'Pressable', props: {onClick: () => undefined}},
    {
      id: 'clickable-removable',
      label: 'Pressable and removable',
      props: {onClick: () => undefined, onRemove: () => undefined},
    },
    {
      id: 'link',
      label: 'Link',
      props: {label: 'Docs', href: 'https://example.com/tags/docs'},
    },
    {
      id: 'disabled-icon',
      label: 'Disabled with an icon',
      props: {
        isDisabled: true,
        icon: 'tag',
        color: 'purple',
        onClick: () => undefined,
      },
    },
    {
      id: 'icon-removable',
      label: 'Icon and remove button',
      props: {
        icon: 'person',
        color: 'blue',
        label: 'Assigned to me',
        onRemove: () => undefined,
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Waiting on a decision from the accessibility review group before launch',
      },
    },
    {
      id: 'long-label-removable',
      label: 'Long label, removable',
      props: {
        label:
          'Waiting on a decision from the accessibility review group before launch',
        onRemove: () => undefined,
      },
    },
    {
      id: 'long-label-icon',
      label: 'Long label with an icon and remove button',
      props: {
        icon: 'warning',
        color: 'orange',
        label:
          'Blocked by an open security finding in the payment service dependency',
        onRemove: () => undefined,
      },
    },
    {
      id: 'long-url',
      label: 'Long unbroken URL',
      props: {
        label:
          'https://example.com/projects/design-systems/components/token/edge-cases',
      },
    },
    {id: 'chinese-label', label: 'Chinese label', props: {label: '设计系统'}},
    {
      id: 'arabic-label',
      label: 'Arabic label',
      props: {label: 'مرحبا بالعالم'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {label: 'Design 设计 تصميم', onRemove: () => undefined},
    },
    {id: 'single-character', label: 'Single character', props: {label: 'A'}},
    {
      id: 'zero-count',
      label: 'Zero count in the trailing badge',
      example: 'end-content',
      render: props => (
        <Token
          {...props}
          label={props.label ?? 'Reviewers'}
          endContent={<Badge label="0" />}
        />
      ),
    },
    {
      id: 'large-count',
      label: 'Large count in the trailing badge',
      example: 'end-content',
      render: props => (
        <Token
          {...props}
          label={props.label ?? 'Reviewers'}
          endContent={<Badge label="9,999+" />}
        />
      ),
    },
    {
      id: 'many',
      label: 'Thirty tokens in a wrapping row',
      render: props => (
        <HStack gap={1} wrap="wrap">
          {MANY.map((label, index) => (
            <Token
              key={label}
              {...props}
              label={label}
              color={COLORS[index % COLORS.length] ?? 'default'}
              onRemove={() => undefined}
            />
          ))}
        </HStack>
      ),
    },
  ],
});
