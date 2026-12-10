// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {NavIcon, type NavIconProps} from './NavIcon';

export const examples = defineExamples<NavIconProps>({
  name: 'NavIcon',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'An icon in a circle',
      props: {icon: <Icon icon="check" size="sm" />},
      render: props => <NavIcon icon={null} {...props} />,
    },
    {
      id: 'in-a-heading',
      title: 'Beside an app name',
      description: 'A recognizable anchor in a navigation heading.',
      props: {icon: <Icon icon="wrench" />},
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <NavIcon icon={<Icon icon="wrench" />} />',
        '  <Text weight="semibold">Acme Console</Text>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} vAlign="center">
          <NavIcon icon={null} {...props} />
          <Text weight="semibold">Acme Console</Text>
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'no-icon', label: 'No icon', props: {icon: null}},
    {
      id: 'icon-own-size',
      label: 'Icon with its own large size',
      props: {icon: <Icon icon="check" size="lg" />},
    },
    {
      id: 'icon-own-colour',
      label: 'Icon with its own colour',
      props: {icon: <Icon icon="warning" color="warning" />},
    },
    {
      id: 'labelled-icon',
      label: 'Icon with a spoken label',
      props: {icon: <Icon icon="wrench" label="Acme Console" />},
    },
    {
      id: 'letter',
      label: 'One letter instead of an icon',
      props: {icon: <Text weight="semibold">A</Text>},
    },
    {
      id: 'chinese-character',
      label: 'Chinese character instead of an icon',
      props: {icon: <Text weight="semibold">李</Text>},
    },
    {
      id: 'two-letters',
      label: 'Two letters, wider than the circle',
      props: {icon: <Text weight="semibold">WW</Text>},
    },
    {
      id: 'long-app-name',
      label: 'Beside a long app name',
      example: 'in-a-heading',
      render: props => (
        <HStack gap={2} vAlign="center">
          <NavIcon icon={null} {...props} />
          <Text weight="semibold">
            Acme Regional Operations and Incident Management Console
          </Text>
        </HStack>
      ),
    },
    {
      id: 'arabic-app-name',
      label: 'Beside an Arabic app name',
      example: 'in-a-heading',
      render: props => (
        <HStack gap={2} vAlign="center">
          <NavIcon icon={null} {...props} />
          <Text weight="semibold">مرحبا بالعالم</Text>
        </HStack>
      ),
    },
    {
      id: 'many',
      label: 'Twelve in a wrapping row',
      render: () => (
        <HStack gap={2} wrap="wrap">
          {(
            [
              'check',
              'wrench',
              'info',
              'warning',
              'menu',
              'check',
              'wrench',
              'info',
              'warning',
              'menu',
              'check',
              'wrench',
            ] as const
          ).map((icon, index) => (
            <NavIcon key={index} icon={<Icon icon={icon} />} />
          ))}
        </HStack>
      ),
    },
  ],
});
