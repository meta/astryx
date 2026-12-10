// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {AvatarGroup} from './AvatarGroup';
import {VStack} from '../VStack/VStack';
import {
  AvatarGroupOverflow,
  type AvatarGroupOverflowProps,
} from './AvatarGroupOverflow';
import {AVATAR_GROUP_OVERFLOW_CONTRACT} from './AvatarGroupOverflow.contract';

const USERS = [
  'Ada Lovelace',
  'Grace Hopper',
  'Alan Turing',
  'Katherine Johnson',
  'Edsger Dijkstra',
  'Barbara Liskov',
] as const;

export const examples = defineExamples<AvatarGroupOverflowProps>({
  name: 'AvatarGroupOverflow',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Overflow chip',
      props: {
        ...seed<AvatarGroupOverflowProps>(
          'AvatarGroupOverflow',
          AVATAR_GROUP_OVERFLOW_CONTRACT,
        ),
      },
      source: [
        '<AvatarGroup>',
        '  <Avatar name="Ada Lovelace" />',
        '  <Avatar name="Grace Hopper" />',
        '  <Avatar name="Alan Turing" />',
        '  <AvatarGroupOverflow count={2}>+2</AvatarGroupOverflow>',
        '</AvatarGroup>',
      ].join('\n'),
      render: props => (
        <AvatarGroup>
          {USERS.slice(0, 3).map(user => (
            <Avatar key={user} name={user} />
          ))}
          <AvatarGroupOverflow {...props} count={props.count ?? 2} />
        </AvatarGroup>
      ),
    },
    {
      id: 'default-overflow-count',
      title: 'Default overflow count',
      description: 'Core example: the hidden count as the default "+N" label.',
      props: {count: USERS.length - 3},
      source: [
        '<AvatarGroup',
        '  size="lg"',
        '>',
        '  <Avatar name="Ada Lovelace" />',
        '  <Avatar name="Grace Hopper" />',
        '  <Avatar name="Alan Turing" />',
        '  <AvatarGroupOverflow count={3} />',
        '</AvatarGroup>',
      ].join('\n'),
      render: props => (
        <AvatarGroup size="lg">
          {USERS.slice(0, 3).map(user => (
            <Avatar key={user} name={user} />
          ))}
          <AvatarGroupOverflow
            {...props}
            count={props.count ?? USERS.length - 3}
          />
        </AvatarGroup>
      ),
    },
    {
      id: 'custom-count-text',
      title: 'Custom count text',
      description:
        'Wider words grow the chip into a pill; the name still comes from count.',
      props: {count: 12, children: '12+'},
      source: [
        '<AvatarGroup',
        '  size="lg"',
        '>',
        '  <Avatar name="Ada Lovelace" />',
        '  <Avatar name="Grace Hopper" />',
        '  <Avatar name="Alan Turing" />',
        '  <AvatarGroupOverflow count={12}>12+</AvatarGroupOverflow>',
        '</AvatarGroup>',
      ].join('\n'),
      render: props => (
        <AvatarGroup size="lg">
          {USERS.slice(0, 3).map(user => (
            <Avatar key={user} name={user} />
          ))}
          <AvatarGroupOverflow {...props} count={props.count ?? 12} />
        </AvatarGroup>
      ),
    },
  ],
  stories: [
    {id: 'pressable', label: 'Pressable', props: {onClick: () => undefined}},
    {id: 'zero', label: 'Zero hidden', props: {count: 0}},
    {id: 'one', label: 'One hidden', props: {count: 1}},
    {id: 'huge-count', label: 'Very large count', props: {count: 123456}},
    {
      id: 'long-text',
      label: 'Long custom text',
      props: {count: 48, children: '48 more people in this channel'},
    },
    {
      id: 'non-latin-text',
      label: 'Arabic and Chinese text',
      props: {count: 12, children: '+١٢ 人'},
    },
    {
      id: 'empty-text',
      label: 'Empty custom text',
      props: {count: 5, children: ''},
    },
    {
      id: 'size-range',
      label: 'Smallest and largest groups',
      props: {count: 9},
      render: props => (
        <VStack gap={3}>
          {(['xsm', 'xl'] as const).map(size => (
            <AvatarGroup key={size} size={size}>
              {USERS.slice(0, 2).map(user => (
                <Avatar key={user} name={user} />
              ))}
              <AvatarGroupOverflow {...props} count={props.count ?? 9} />
            </AvatarGroup>
          ))}
        </VStack>
      ),
    },
    {
      id: 'shapes',
      label: 'Rounded and square groups',
      props: {count: 4, onClick: () => undefined},
      render: props => (
        <VStack gap={3}>
          {(['rounded', 'square'] as const).map(shape => (
            <AvatarGroup key={shape} shape={shape} size="lg">
              {USERS.slice(0, 2).map(user => (
                <Avatar key={user} name={user} />
              ))}
              <AvatarGroupOverflow {...props} count={props.count ?? 4} />
            </AvatarGroup>
          ))}
        </VStack>
      ),
    },
  ],
});
