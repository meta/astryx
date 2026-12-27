// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {AvatarStatusDot} from '../Avatar/AvatarStatusDot';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {AvatarGroup, type AvatarGroupProps} from './AvatarGroup';
import {AVATAR_GROUP_CONTRACT} from './AvatarGroup.contract';
import {AvatarGroupOverflow} from './AvatarGroupOverflow';
import {SAMPLE_DUSK} from '../Lightbox/internal/sampleMedia';

const PEOPLE = [
  'Ada Lovelace',
  'Grace Hopper',
  'Alan Turing',
  'Katherine Johnson',
  'Edsger Dijkstra',
] as const;

export const examples = defineExamples<AvatarGroupProps>({
  name: 'AvatarGroup',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "Interactive avatars in a group are separate focus stops: the web's single Tab stop with arrow keys (roving tabindex) and its keyboard hint have no React Native counterpart here.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'shape'],
  examples: [
    {
      id: 'default',
      title: 'Avatar group',
      props: {...seed<AvatarGroupProps>('AvatarGroup', AVATAR_GROUP_CONTRACT)},
      source: [
        '<AvatarGroup>',
        '  <Avatar name="Ada Lovelace" />',
        '  <Avatar name="Grace Hopper" />',
        '  <Avatar name="Alan Turing" />',
        '  <Avatar name="Katherine Johnson" />',
        '</AvatarGroup>',
      ].join('\n'),
      render: props => (
        <AvatarGroup {...props}>
          {PEOPLE.slice(0, 4).map(person => (
            <Avatar key={person} name={person} />
          ))}
        </AvatarGroup>
      ),
    },
    {
      id: 'sizes',
      title: "The group's size wins",
      description: 'Every child asks for xl; each row takes its group’s size.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <HStack gap={3} vAlign="center">',
        '    <Text type="supporting" color="secondary">xsm</Text>',
        '    <AvatarGroup size="xsm">',
        '      <Avatar name="Ada Lovelace" size="xl" />',
        '      <Avatar name="Grace Hopper" size="xl" />',
        '      <Avatar name="Alan Turing" size="xl" />',
        '    </AvatarGroup>',
        '  </HStack>',
        '  <HStack gap={3} vAlign="center">',
        '    <Text type="supporting" color="secondary">sm</Text>',
        '    <AvatarGroup size="sm">',
        '      <Avatar name="Ada Lovelace" size="xl" />',
        '      <Avatar name="Grace Hopper" size="xl" />',
        '      <Avatar name="Alan Turing" size="xl" />',
        '    </AvatarGroup>',
        '  </HStack>',
        '  <HStack gap={3} vAlign="center">',
        '    <Text type="supporting" color="secondary">md</Text>',
        '    <AvatarGroup size="md">',
        '      <Avatar name="Ada Lovelace" size="xl" />',
        '      <Avatar name="Grace Hopper" size="xl" />',
        '      <Avatar name="Alan Turing" size="xl" />',
        '    </AvatarGroup>',
        '  </HStack>',
        '  <HStack gap={3} vAlign="center">',
        '    <Text type="supporting" color="secondary">lg</Text>',
        '    <AvatarGroup size="lg">',
        '      <Avatar name="Ada Lovelace" size="xl" />',
        '      <Avatar name="Grace Hopper" size="xl" />',
        '      <Avatar name="Alan Turing" size="xl" />',
        '    </AvatarGroup>',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={3}>
          {(['xsm', 'sm', 'md', 'lg'] as const).map(size => (
            <HStack key={size} gap={3} vAlign="center">
              <Text type="supporting" color="secondary">
                {size}
              </Text>
              <AvatarGroup {...props} size={size}>
                {PEOPLE.slice(0, 3).map(person => (
                  <Avatar key={person} name={person} size="xl" />
                ))}
              </AvatarGroup>
            </HStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'per-avatar-props',
      title: 'Each avatar keeps its own props',
      description:
        'Children keep their own props: a press handler each, a status dot on the last.',
      props: {size: 'lg'},
      source: [
        '<AvatarGroup',
        '  size="lg"',
        '>',
        '  <Avatar name="Ada Lovelace" onClick={() => …} />',
        '  <Avatar name="Grace Hopper" onClick={() => …} />',
        '  <Avatar',
        '    name="Alan Turing"',
        '    status={<AvatarStatusDot variant="error" label="Busy" />}',
        '    onClick={() => …}',
        '  />',
        '</AvatarGroup>',
      ].join('\n'),
      render: props => (
        <AvatarGroup {...props}>
          <Avatar name="Ada Lovelace" onClick={() => undefined} />
          <Avatar name="Grace Hopper" onClick={() => undefined} />
          <Avatar
            name="Alan Turing"
            status={<AvatarStatusDot variant="error" label="Busy" />}
            onClick={() => undefined}
          />
        </AvatarGroup>
      ),
    },
  ],
  stories: [
    {
      id: 'single',
      label: 'One avatar',
      render: props => (
        <AvatarGroup {...props}>
          <Avatar name="Ada Lovelace" />
        </AvatarGroup>
      ),
    },
    {
      id: 'many',
      label: 'Twenty-four avatars',
      render: props => (
        <AvatarGroup {...props}>
          {Array.from({length: 24}, (_, index) => (
            <Avatar
              key={index}
              name={`${PEOPLE[index % PEOPLE.length]} ${index + 1}`}
            />
          ))}
        </AvatarGroup>
      ),
    },
    {
      id: 'with-overflow',
      label: 'With an overflow chip',
      render: props => (
        <AvatarGroup {...props}>
          {PEOPLE.slice(0, 3).map(person => (
            <Avatar key={person} name={person} />
          ))}
          <AvatarGroupOverflow count={42} />
        </AvatarGroup>
      ),
    },
    {
      id: 'smallest',
      label: 'Smallest size, 16',
      props: {size: 16},
    },
    {
      id: 'largest',
      label: 'Largest size, 180',
      props: {size: 180},
      render: props => (
        <AvatarGroup {...props}>
          {PEOPLE.slice(0, 3).map(person => (
            <Avatar key={person} name={person} />
          ))}
        </AvatarGroup>
      ),
    },
    {
      id: 'mixed-content',
      label: 'Photo, initials and silhouette',
      props: {size: 'lg'},
      render: props => (
        <AvatarGroup {...props}>
          <Avatar name="Ada Lovelace" src={SAMPLE_DUSK} />
          <Avatar name="Grace Hopper" />
          <Avatar />
          <Avatar name="李 小龍" />
          <Avatar name="مرحبا بالعالم" />
        </AvatarGroup>
      ),
    },
    {
      id: 'statuses',
      label: 'Every avatar with a status',
      props: {size: 'lg', shape: 'rounded'},
      render: props => (
        <AvatarGroup {...props}>
          <Avatar
            name="Ada Lovelace"
            status={<AvatarStatusDot variant="success" label="Online" />}
          />
          <Avatar
            name="Grace Hopper"
            status={<AvatarStatusDot variant="neutral" label="Away" />}
          />
          <Avatar
            name="Alan Turing"
            status={<AvatarStatusDot variant="error" label="Busy" />}
          />
        </AvatarGroup>
      ),
    },
    {
      id: 'long-names',
      label: 'Long names',
      render: props => (
        <AvatarGroup {...props}>
          <Avatar name="Maria Fernanda de los Angeles Rodriguez-Villanueva" />
          <Avatar name="Bartholomew Montgomery-Fitzwilliam the Third" />
          <Avatar name="Supercalifragilisticexpialidocious" />
        </AvatarGroup>
      ),
    },
  ],
});
