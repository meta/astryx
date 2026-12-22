// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {StatusDot, type StatusDotProps} from './StatusDot';
import {STATUS_DOT_CONTRACT} from './StatusDot.contract';

const ROWS = [
  {variant: 'success', label: 'Online', icon: 'check'},
  {variant: 'warning', label: 'Degraded', icon: 'warning'},
  {variant: 'error', label: 'Offline', icon: 'close'},
  {variant: 'accent', label: 'Syncing', icon: 'arrowUp'},
  {variant: 'neutral', label: 'Unknown', icon: 'info'},
] as const;

export const examples = defineExamples<StatusDotProps>({
  name: 'StatusDot',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Status dot',
      description:
        'Always beside a visible label: colour alone does not carry the status.',
      props: {
        ...seed<StatusDotProps>('StatusDot', STATUS_DOT_CONTRACT),
        variant: 'success',
        label: 'Online',
      },
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '>',
        '  <StatusDot variant="success" label="Online" />',
        '  <Text>Online</Text>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} vAlign="center">
          <StatusDot
            {...props}
            variant={props.variant ?? 'success'}
            label={props.label ?? 'Online'}
          />
          <Text>{props.label ?? 'Online'}</Text>
        </HStack>
      ),
    },
    {
      id: 'variants',
      title: 'Variants with a distinct icon each',
      description:
        'A different icon per status keeps the meaning without colour.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={2} vAlign="center">',
        '    <StatusDot variant="success" label="Online" icon="check" />',
        '    <Text>Online</Text>',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StatusDot',
        '      variant="warning"',
        '      label="Degraded"',
        '      icon="warning"',
        '    />',
        '    <Text>Degraded</Text>',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StatusDot variant="error" label="Offline" icon="close" />',
        '    <Text>Offline</Text>',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StatusDot',
        '      variant="accent"',
        '      label="Syncing"',
        '      icon="arrowUp"',
        '    />',
        '    <Text>Syncing</Text>',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StatusDot variant="neutral" label="Unknown" icon="info" />',
        '    <Text>Unknown</Text>',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          {ROWS.map(row => (
            <HStack key={row.variant} gap={2} vAlign="center">
              <StatusDot
                {...props}
                variant={row.variant}
                label={row.label}
                icon={row.icon}
              />
              <Text>{row.label}</Text>
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'pulsing',
      label: 'Pulsing',
      props: {variant: 'error', label: 'Incident in progress', isPulsing: true},
    },
    {
      id: 'with-icon',
      label: 'With an icon',
      props: {variant: 'warning', label: 'Degraded', icon: 'warning'},
    },
    {
      id: 'tooltip',
      label: 'With a tooltip',
      props: {
        variant: 'neutral',
        label: 'Away',
        tooltip: 'Last seen 2 hours ago',
      },
    },
    {
      id: 'pulsing-with-icon',
      label: 'Pulsing with an icon',
      props: {
        variant: 'error',
        label: 'Offline',
        icon: 'close',
        isPulsing: true,
      },
    },
    {
      id: 'accent-pulsing',
      label: 'Syncing, pulsing',
      props: {
        variant: 'accent',
        label: 'Syncing',
        icon: 'arrowUp',
        isPulsing: true,
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        variant: 'success',
        label:
          'Connected to the west coast replica, last synced a few seconds ago without errors',
      },
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken label',
      props: {
        variant: 'warning',
        label:
          'status.example.com/incidents/2026-11-07-database-failover-west-replica',
      },
    },
    {
      id: 'arabic-label',
      label: 'Arabic label',
      props: {variant: 'success', label: 'متصل بالخادم'},
    },
    {
      id: 'chinese-label',
      label: 'Chinese label',
      props: {variant: 'neutral', label: '离线 · 李小龍'},
    },
    {
      id: 'long-tooltip',
      label: 'Long tooltip',
      props: {
        variant: 'neutral',
        label: 'Away',
        tooltip:
          'Last seen 2 hours ago on the mobile app, with notifications paused until tomorrow morning',
      },
    },
    {
      id: 'tooltip-and-icon',
      label: 'Tooltip and icon',
      props: {
        variant: 'error',
        label: 'Offline',
        icon: 'close',
        tooltip: 'No heartbeat since 09:42',
      },
    },
    {
      id: 'many',
      label: 'Twenty statuses in a list',
      render: props => (
        <VStack gap={1}>
          {Array.from(
            {length: 20},
            (_, index) => ROWS[index % ROWS.length]!,
          ).map((row, index) => (
            <HStack key={index} gap={2} vAlign="center">
              <StatusDot
                {...props}
                variant={row.variant}
                label={`${row.label} · server ${index + 1}`}
                icon={row.icon}
              />
              <Text>{`${row.label} · server ${index + 1}`}</Text>
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
});
