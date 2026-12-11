// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {
  TopNavMegaMenuItem,
  type TopNavMegaMenuItemProps,
} from './TopNavMegaMenuItem';
import {useTopNavMegaMenuItemStyles} from './TopNavMegaMenuItem.styles';

function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTopNavMegaMenuItemStyles();
  return <View style={s.sample.frame}>{children}</View>;
}

export const examples = defineExamples<TopNavMegaMenuItemProps>({
  name: 'TopNavMegaMenuItem',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'icon takes a shared icon name, not free-form content (core accepts any React node).',
    },
    {
      kind: 'platform',
      text: 'No hover highlight: touch screens send no hover, and only the press feedback is drawn.',
    },
    {
      kind: 'platform',
      text: 'as (a custom link element) is web-only: routing goes through LinkProvider’s opener.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Destination with a description',
      description:
        'Outside a mega menu the item takes the whole row, as in the compact sheet.',
      props: {
        title: 'Analytics',
        description: 'Usage metrics and trends',
        icon: 'info',
        href: 'https://example.com/analytics',
      },
      render: props => (
        <Frame>
          <TopNavMegaMenuItem title="Analytics" {...props} />
        </Frame>
      ),
    },
    {
      id: 'action',
      title: 'An action without a destination',
      props: {title: 'Start a trial', onClick: () => undefined},
      render: props => (
        <Frame>
          <TopNavMegaMenuItem title="Start a trial" {...props} />
        </Frame>
      ),
    },
  ],
  stories: [
    {
      id: 'title-only',
      label: 'Title only',
      render: () => (
        <Frame>
          <TopNavMegaMenuItem
            title="Analytics"
            href="https://example.com/analytics"
          />
        </Frame>
      ),
    },
    {
      id: 'no-icon',
      label: 'Title and description, no icon',
      render: () => (
        <Frame>
          <TopNavMegaMenuItem
            title="Analytics"
            description="Usage metrics and trends"
            href="https://example.com/analytics"
          />
        </Frame>
      ),
    },
    {
      id: 'action-icon',
      label: 'Action with an icon and description',
      example: 'action',
      props: {icon: 'plus', description: 'Free for 30 days, no card needed'},
    },
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        title:
          'Analytics for product, marketing, sales and support teams in every region',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Usage metrics, retention cohorts, funnels and trends for every product surface you ship, refreshed every hour and kept for two years',
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken description',
      props: {
        description:
          'https://example.com/analytics/dashboards/retention/cohorts/weekly',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {title: '分析', description: '使用指标和趋势'},
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {title: 'التحليلات', description: 'مرحبا بالعالم'},
    },
    {
      id: 'single-character',
      label: 'Single character title',
      render: () => (
        <Frame>
          <TopNavMegaMenuItem
            title="A"
            icon="info"
            href="https://example.com/a"
          />
        </Frame>
      ),
    },
  ],
});
