// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {withoutProps} from '../examples/stories';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Avatar} from './Avatar';
import {AvatarStatusDot, type AvatarStatusDotProps} from './AvatarStatusDot';
import {AVATAR_STATUS_DOT_CONTRACT} from './AvatarStatusDot.contract';

export const examples = defineExamples<AvatarStatusDotProps>({
  name: 'AvatarStatusDot',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Status dot in an avatar',
      description:
        'The dot reads the avatar size; its label joins the avatar name ("Jane Doe, Online").',
      props: {
        ...seed<AvatarStatusDotProps>(
          'AvatarStatusDot',
          AVATAR_STATUS_DOT_CONTRACT,
        ),
        label: 'Online',
      },
      source: [
        '<Avatar',
        '  name="Jane Doe"',
        '  size="lg"',
        '  status={<AvatarStatusDot label="Online" />}',
        '/>',
      ].join('\n'),
      render: props => (
        <Avatar
          name="Jane Doe"
          size="lg"
          status={<AvatarStatusDot {...props} />}
        />
      ),
    },
    {
      id: 'shapes-carry-status',
      title: 'Colour and shape together',
      description:
        'Filled, ring and minus bar, so status never relies on colour alone.',
      props: {},
      source: [
        '<HStack',
        '  gap={4}',
        '  vAlign="center"',
        '>',
        '  <Avatar',
        '    name="Ada Lovelace"',
        '    status={<AvatarStatusDot variant="success" label="Online" />}',
        '  />',
        '  <Avatar',
        '    name="Grace Hopper"',
        '    status={<AvatarStatusDot variant="neutral" label="Away" />}',
        '  />',
        '  <Avatar',
        '    name="Alan Turing"',
        '    status={<AvatarStatusDot variant="error" label="Do not disturb" />}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: () => (
        <HStack gap={4} vAlign="center">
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
            status={<AvatarStatusDot variant="error" label="Do not disturb" />}
          />
        </HStack>
      ),
    },
    {
      id: 'sizes',
      title: 'Scales with the avatar',
      props: {variant: 'success', label: 'Online'},
      source: [
        '<HStack',
        '  gap={3}',
        '  vAlign="center"',
        '  wrap="wrap"',
        '>',
        '  <Avatar',
        '    name="Jane Doe"',
        '    size="xsm"',
        '    shape="circle"',
        '    status={<AvatarStatusDot variant="success" label="Online" />}',
        '  />',
        '  <Avatar',
        '    name="Jane Doe"',
        '    size="sm"',
        '    shape="circle"',
        '    status={<AvatarStatusDot variant="success" label="Online" />}',
        '  />',
        '  <Avatar',
        '    name="Jane Doe"',
        '    size="md"',
        '    shape="circle"',
        '    status={<AvatarStatusDot variant="success" label="Online" />}',
        '  />',
        '  <Avatar',
        '    name="Jane Doe"',
        '    size="lg"',
        '    shape="circle"',
        '    status={<AvatarStatusDot variant="success" label="Online" />}',
        '  />',
        '  <Avatar',
        '    name="Jane Doe"',
        '    size="xl"',
        '    shape="rounded"',
        '    status={<AvatarStatusDot variant="success" label="Online" />}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} vAlign="center" wrap="wrap">
          {(['xsm', 'sm', 'md', 'lg', 'xl'] as const).map(size => (
            <Avatar
              key={size}
              name="Jane Doe"
              size={size}
              shape={size === 'xl' ? 'rounded' : 'circle'}
              status={<AvatarStatusDot {...props} />}
            />
          ))}
        </HStack>
      ),
    },
    {
      id: 'standalone',
      title: 'Standalone dot',
      description:
        'Outside an avatar the dot is one image element named by its label.',
      props: {variant: 'success', label: 'Online'},
      render: props => <AvatarStatusDot {...props} />,
    },
  ],
  stories: [
    {
      id: 'no-label',
      label: 'No label',
      render: props => (
        <Avatar
          name="Jane Doe"
          size="lg"
          status={<AvatarStatusDot {...withoutProps(props, 'label')} />}
        />
      ),
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        variant: 'error',
        label:
          'Do not disturb until the quarterly planning review ends at 4 PM Pacific',
      },
    },
    {
      id: 'non-latin-label',
      label: 'Chinese label',
      props: {variant: 'neutral', label: '离开 · مشغول'},
    },
    {
      id: 'extreme-sizes',
      label: 'Smallest and largest avatars',
      props: {variant: 'error', label: 'Busy'},
      render: props => (
        <HStack gap={3} vAlign="center">
          <Avatar
            name="Jane Doe"
            size={16}
            status={<AvatarStatusDot {...props} />}
          />
          <Avatar
            name="Jane Doe"
            size={180}
            status={<AvatarStatusDot {...props} />}
          />
        </HStack>
      ),
    },
    {
      id: 'square-avatar',
      label: 'On square and rounded avatars',
      props: {variant: 'neutral', label: 'Away'},
      render: props => (
        <HStack gap={4} vAlign="center">
          <Avatar
            name="Design Systems"
            size="lg"
            shape="square"
            status={<AvatarStatusDot {...props} />}
          />
          <Avatar
            name="Design Systems"
            size="lg"
            shape="rounded"
            status={<AvatarStatusDot {...props} />}
          />
        </HStack>
      ),
    },
    {
      id: 'silhouette',
      label: 'On a nameless avatar',
      render: props => (
        <Avatar size="lg" status={<AvatarStatusDot {...props} />} />
      ),
    },
    {
      id: 'standalone-error',
      label: 'Standalone, error',
      example: 'standalone',
      props: {variant: 'error', label: 'Do not disturb'},
    },
    {
      id: 'standalone-neutral',
      label: 'Standalone, neutral',
      example: 'standalone',
      props: {variant: 'neutral', label: 'Away'},
    },
    {
      id: 'standalone-no-label',
      label: 'Standalone, no label',
      example: 'standalone',
      render: props => <AvatarStatusDot {...withoutProps(props, 'label')} />,
    },
  ],
});
