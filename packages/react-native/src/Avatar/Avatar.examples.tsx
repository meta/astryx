// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {withoutProps} from '../examples/stories';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Avatar, type AvatarProps} from './Avatar';
import {AVATAR_CONTRACT} from './Avatar.contract';
import {AvatarStatusDot} from './AvatarStatusDot';
import {SAMPLE_DUSK} from '../Lightbox/internal/sampleMedia';

/** A host that resolves to nothing, so the photo fails offline and the fallback chain shows (RFC 2606 `.invalid`). */
const UNREACHABLE_PHOTO = 'https://avatar.example.invalid/photo.png';

export const examples = defineExamples<AvatarProps>({
  name: 'Avatar',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  covers: [],
  grid: ['size', 'shape'],
  examples: [
    {
      id: 'default',
      title: 'Avatar',
      props: {
        ...seed<AvatarProps>('Avatar', AVATAR_CONTRACT),
        name: 'Jane Doe',
      },
      render: props => <Avatar {...props} />,
    },
    {
      id: 'sizes',
      title: 'Named sizes',
      description:
        'xsm or sm inline, md or lg in lists and cards, xl in profile headers.',
      props: {name: 'Jane Doe'},
      source: [
        '<HStack',
        '  gap={3}',
        '  vAlign="end"',
        '>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar name="Jane Doe" size="xsm" />',
        '    <Text type="supporting" color="secondary">xsm</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar name="Jane Doe" size="sm" />',
        '    <Text type="supporting" color="secondary">sm</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar name="Jane Doe" size="md" />',
        '    <Text type="supporting" color="secondary">md</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar name="Jane Doe" size="lg" />',
        '    <Text type="supporting" color="secondary">lg</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar name="Jane Doe" size="xl" />',
        '    <Text type="supporting" color="secondary">xl</Text>',
        '  </VStack>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} vAlign="end">
          {(['xsm', 'sm', 'md', 'lg', 'xl'] as const).map(size => (
            <VStack key={size} gap={1} hAlign="center">
              <Avatar {...props} size={size} />
              <Text type="supporting" color="secondary">
                {size}
              </Text>
            </VStack>
          ))}
        </HStack>
      ),
    },
    {
      id: 'numeric-sizes',
      title: 'Numeric sizes',
      description:
        'Any size from 16 to 180 dp; the status dot follows the nearest named size.',
      props: {
        name: 'Jane Doe',
        status: <AvatarStatusDot variant="success" label="Online" />,
      },
      source: [
        '<HStack',
        '  gap={3}',
        '  vAlign="end"',
        '>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar',
        '      name="Jane Doe"',
        '      status={<AvatarStatusDot variant="success" label="Online" />}',
        '      size={40}',
        '    />',
        '    <Text type="supporting" color="secondary">40</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar',
        '      name="Jane Doe"',
        '      status={<AvatarStatusDot variant="success" label="Online" />}',
        '      size={64}',
        '    />',
        '    <Text type="supporting" color="secondary">64</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Avatar',
        '      name="Jane Doe"',
        '      status={<AvatarStatusDot variant="success" label="Online" />}',
        '      size={96}',
        '    />',
        '    <Text type="supporting" color="secondary">96</Text>',
        '  </VStack>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} vAlign="end">
          {([40, 64, 96] as const).map(size => (
            <VStack key={size} gap={1} hAlign="center">
              <Avatar {...props} size={size} />
              <Text type="supporting" color="secondary">
                {String(size)}
              </Text>
            </VStack>
          ))}
        </HStack>
      ),
    },
    {
      id: 'shapes',
      title: 'Shapes',
      description:
        'circle, rounded (the element radius) and square; the status dot moves to the corner.',
      props: {
        name: 'Design Systems',
        size: 'lg',
        status: <AvatarStatusDot variant="neutral" label="Away" />,
      },
      source: [
        '<HStack',
        '  gap={4}',
        '  vAlign="center"',
        '>',
        '  <Avatar',
        '    name="Design Systems"',
        '    size="lg"',
        '    status={<AvatarStatusDot variant="neutral" label="Away" />}',
        '    shape="circle"',
        '  />',
        '  <Avatar',
        '    name="Design Systems"',
        '    size="lg"',
        '    status={<AvatarStatusDot variant="neutral" label="Away" />}',
        '    shape="rounded"',
        '  />',
        '  <Avatar',
        '    name="Design Systems"',
        '    size="lg"',
        '    status={<AvatarStatusDot variant="neutral" label="Away" />}',
        '    shape="square"',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={4} vAlign="center">
          {(['circle', 'rounded', 'square'] as const).map(shape => (
            <Avatar key={shape} {...props} shape={shape} />
          ))}
        </HStack>
      ),
    },
    {
      id: 'fallbacks',
      title: 'Photo → initials → silhouette',
      description:
        'A photo; an unreachable photo falls back to initials; no name shows the silhouette.',
      props: {size: 'lg'},
      source: [
        '<HStack',
        '  gap={4}',
        '  vAlign="center"',
        '>',
        '  <Avatar size="lg" src={SAMPLE_DUSK} name="Ada Lovelace" />',
        '  <Avatar',
        '    size="lg"',
        '    src="https://avatar.example.invalid/photo.png"',
        '    name="Grace Hopper"',
        '  />',
        '  <Avatar size="lg" name="李 小龍" />',
        '  <Avatar size="lg" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={4} vAlign="center">
          <Avatar {...props} src={SAMPLE_DUSK} name="Ada Lovelace" />
          <Avatar {...props} src={UNREACHABLE_PHOTO} name="Grace Hopper" />
          <Avatar {...props} name="李 小龍" />
          <Avatar {...props} />
        </HStack>
      ),
    },
    {
      id: 'interactive',
      title: 'Pressable avatar',
      description:
        'onClick makes it a button named by the person; href makes it a link opened through the app.',
      props: {name: 'Jane Doe', size: 'lg'},
      source: [
        '<HStack',
        '  gap={4}',
        '  vAlign="center"',
        '>',
        '  <Avatar name="Jane Doe" size="lg" onClick={() => …} />',
        '  <Avatar',
        '    name="Grace Hopper"',
        '    size="lg"',
        '    tooltip="Grace Hopper · Compilers"',
        '    href="https://example.com/people/grace"',
        '    status={<AvatarStatusDot label="Online" />}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={4} vAlign="center">
          <Avatar {...props} onClick={() => undefined} />
          <Avatar
            {...props}
            name="Grace Hopper"
            tooltip="Grace Hopper · Compilers"
            href="https://example.com/people/grace"
            status={<AvatarStatusDot label="Online" />}
          />
        </HStack>
      ),
    },
  ],
  stories: [
    {
      id: 'given-initials',
      label: 'Initials given, palette colour',
      props: {
        name: 'María José Carreño Quiñones',
        initials: 'MJ',
        color: 'teal',
      },
    },
    {
      id: 'palette-silhouette',
      label: 'No name, palette colour',
      render: props => (
        <Avatar {...withoutProps(props, 'name')} color="purple" />
      ),
    },
    {
      id: 'with-status',
      label: 'Status badge',
      props: {status: <AvatarStatusDot label="Online" />},
    },
    {
      id: 'single-name',
      label: 'Single initial',
      props: {name: 'Grace', size: 'lg'},
    },
    {
      id: 'long-name',
      label: 'Long name, two initials',
      props: {
        name: 'Maria Fernanda de la Cruz Ortega y Villanueva',
        size: 'lg',
      },
    },
    {
      id: 'lowercase-name',
      label: 'Lowercase name',
      props: {name: 'ada lovelace', size: 'lg'},
    },
    {
      id: 'chinese-name',
      label: 'Chinese name',
      props: {name: '王小明', size: 'lg'},
    },
    {
      id: 'arabic-name',
      label: 'Arabic name',
      props: {name: 'ليلى أحمد', size: 'lg'},
    },
    {
      id: 'mixed-script-name',
      label: 'Mixed scripts',
      props: {name: 'Zoë 김', size: 'lg'},
    },
    {
      id: 'symbols-name',
      label: 'Name starting with symbols',
      props: {name: '@ops-bot 2', size: 'lg'},
    },
    {
      id: 'empty-name',
      label: 'Empty name: silhouette',
      props: {name: '', size: 'lg'},
    },
    {
      id: 'silhouette-status',
      label: 'Silhouette with a status',
      props: {
        name: '',
        size: 'lg',
        status: <AvatarStatusDot variant="neutral" label="Away" />,
      },
    },
    {
      id: 'photo',
      label: 'Photo',
      props: {src: SAMPLE_DUSK, name: 'Ada Lovelace', size: 'lg'},
    },
    {
      id: 'broken-photo-status',
      label: 'Unreachable photo with a status',
      props: {
        src: UNREACHABLE_PHOTO,
        name: 'Grace Hopper',
        size: 'lg',
        status: <AvatarStatusDot variant="success" label="Online" />,
      },
    },
    {
      id: 'fallback-photo',
      label: 'Fallback photo after an unreachable one',
      props: {
        src: UNREACHABLE_PHOTO,
        fallbackSrc: SAMPLE_DUSK,
        name: 'Ada Lovelace',
        size: 'lg',
      },
    },
    {
      id: 'smallest-status',
      label: 'Smallest size with a status',
      props: {
        size: 16,
        status: <AvatarStatusDot variant="error" label="Busy" />,
      },
    },
    {
      id: 'xsm-status',
      label: 'xsm with a status',
      props: {size: 'xsm', status: <AvatarStatusDot label="Online" />},
    },
    {
      id: 'largest-status',
      label: 'Largest size (180) with a status',
      props: {
        size: 180,
        status: <AvatarStatusDot variant="success" label="Online" />,
      },
    },
    {
      id: 'square-status',
      label: 'Square with a status',
      props: {
        shape: 'square',
        size: 'xl',
        status: <AvatarStatusDot variant="neutral" label="Away" />,
      },
    },
    {
      id: 'rounded-photo',
      label: 'Rounded photo',
      props: {
        shape: 'rounded',
        src: SAMPLE_DUSK,
        name: 'Ada Lovelace',
        size: 'xl',
      },
    },
    {
      id: 'tooltip-from-name',
      label: 'Tooltip from the name',
      props: {tooltip: true, size: 'lg'},
    },
    {
      id: 'pressable-status',
      label: 'Pressable with a status',
      props: {
        onClick: () => undefined,
        size: 'lg',
        status: <AvatarStatusDot label="Online" />,
      },
    },
    {
      id: 'link-photo',
      label: 'Link with a photo',
      props: {
        href: 'https://example.com/people/ada',
        src: SAMPLE_DUSK,
        name: 'Ada Lovelace',
        size: 'lg',
      },
    },
    {
      id: 'many-in-a-row',
      label: 'Twenty in a wrapping row',
      render: props => (
        <HStack gap={2} wrap="wrap">
          {[
            'Ada Lovelace',
            'Grace Hopper',
            'Alan Turing',
            'Katherine Johnson',
            'Linus Torvalds',
            'Margaret Hamilton',
            'Dennis Ritchie',
            'Barbara Liskov',
            'Ken Thompson',
            'Frances Allen',
            'Edsger Dijkstra',
            'Hedy Lamarr',
            'John McCarthy',
            'Radia Perlman',
            'Tim Berners-Lee',
            'Shafi Goldwasser',
            'Donald Knuth',
            'Adele Goldberg',
            'Guido van Rossum',
            'Anita Borg',
          ].map(name => (
            <Avatar key={name} {...props} name={name} size="sm" />
          ))}
        </HStack>
      ),
    },
  ],
});
