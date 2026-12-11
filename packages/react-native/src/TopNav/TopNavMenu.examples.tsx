// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {TopNavItem} from './TopNavItem';
import {TopNavMenu, type TopNavMenuProps} from './TopNavMenu';
import {TOP_NAV_MENU_CONTRACT} from './TopNavMenu.contract';
import {useTopNavMenuStyles} from './TopNavMenu.styles';

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTopNavMenuStyles();
  return <View style={s.sample.row}>{children}</View>;
}

export const examples = defineExamples<TopNavMenuProps>({
  name: 'TopNavMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Opens on a press: touch screens send no hover. Hover opening (delay / hideDelay) follows React Native pointer events and was not observed on a device; it does nothing on a compact window, where the menu is a bottom sheet.',
    },
    {
      kind: 'platform',
      text: 'No controlled open prop (core has none): the doc site cannot show the menu open without a press, so there is no open state.',
    },
    {
      kind: 'missing',
      text: 'Item shape reduced from the doc (title, description, icon, href): core’s TopNavMenuItemData source is not vendored, so other item fields are not offered.',
    },
    {
      kind: 'missing',
      text: 'The menu is DropdownMenu’s and shares its gaps (press-drag-release, hardware-keyboard navigation and typeahead, light dismiss needs a LayerProvider).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Products menu',
      description:
        'A press opens the rich rows; a row opens its destination and closes the menu.',
      props: {...seed<TopNavMenuProps>('TopNavMenu', TOP_NAV_MENU_CONTRACT)},
      render: props => (
        <Row>
          <TopNavMenu label="Products" items={[]} {...props} />
        </Row>
      ),
    },
    {
      id: 'beside-items',
      title: 'Beside bar items, with icons',
      props: {
        label: 'Resources',
        items: [
          {
            title: 'Documentation',
            description: 'Guides and references',
            icon: 'info',
            href: 'https://example.com/docs',
          },
          {
            title: 'Status',
            description: 'Service health',
            icon: 'success',
            href: 'https://example.com/status',
          },
          {
            title: 'Changelog',
            icon: 'clock',
            href: 'https://example.com/changes',
          },
        ],
      },
      source: [
        '<>',
        '  <TopNavItem',
        '    label="Overview"',
        '    href="https://example.com"',
        '    isSelected',
        '  />',
        '  <TopNavMenu',
        '    label="Resources"',
        '    items={[',
        '      {',
        '        title: "Documentation",',
        '        description: "Guides and references",',
        '        icon: "info",',
        '        href: "https://example.com/docs",',
        '      },',
        '      {',
        '        title: "Status",',
        '        description: "Service health",',
        '        icon: "success",',
        '        href: "https://example.com/status",',
        '      },',
        '      {',
        '        title: "Changelog",',
        '        icon: "clock",',
        '        href: "https://example.com/changes",',
        '      },',
        '    ]}',
        '  />',
        '</>',
      ].join('\n'),
      render: props => (
        <Row>
          <TopNavItem label="Overview" href="https://example.com" isSelected />
          <TopNavMenu label="Resources" items={[]} {...props} />
        </Row>
      ),
    },
    {
      id: 'slow-hover',
      title: 'Longer open and close delays',
      description:
        'With a mouse or trackpad on a wide window the menu waits 400 ms before opening and 600 ms before closing (see the gaps); a press opens and closes it at once.',
      props: {
        label: 'Teams',
        delay: 400,
        hideDelay: 600,
        items: [{title: 'Design'}, {title: 'Engineering'}, {title: 'Research'}],
      },
      source: [
        '<TopNavMenu',
        '  label="Teams"',
        '  items={[',
        '    {title: "Design"},',
        '    {title: "Engineering"},',
        '    {title: "Research"},',
        '  ]}',
        '  delay={400}',
        '  hideDelay={600}',
        '/>',
      ].join('\n'),
      render: props => (
        <Row>
          <TopNavMenu label="Teams" items={[]} {...props} />
        </Row>
      ),
    },
  ],
  stories: [
    {id: 'no-items', label: 'No items', props: {items: []}},
    {
      id: 'one-item',
      label: 'A single item',
      props: {
        items: [
          {
            title: 'Analytics',
            description: 'Usage metrics and trends',
            href: 'https://example.com/analytics',
          },
        ],
      },
    },
    {id: 'titles-only', label: 'Items with titles only', example: 'slow-hover'},
    {
      id: 'long-label',
      label: 'Long trigger label',
      props: {label: 'Products and services for enterprise teams'},
    },
    {
      id: 'long-word-label',
      label: 'Long unbroken trigger label',
      props: {label: 'enterprise-products.example.com'},
    },
    {
      id: 'long-items',
      label: 'Long item titles and descriptions',
      props: {
        items: [
          {
            title: 'Analytics for product, marketing, sales and support teams',
            description:
              'Usage metrics, retention cohorts, funnels and trends for every product surface you ship, refreshed hourly',
            icon: 'info',
            href: 'https://example.com/analytics',
          },
          {
            title: 'Automation',
            description:
              'https://example.com/automation/workflows/rules/triggers/schedules',
            icon: 'wrench',
            href: 'https://example.com/automation',
          },
        ],
      },
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {
        label: '产品',
        items: [
          {
            title: '分析',
            description: '使用指标和趋势',
            href: 'https://example.com/analytics',
          },
          {
            title: '自动化',
            description: '工作流和规则',
            href: 'https://example.com/automation',
          },
        ],
      },
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {
        label: 'المنتجات',
        items: [
          {
            title: 'التحليلات',
            description: 'مرحبا بالعالم',
            href: 'https://example.com/analytics',
          },
          {
            title: 'الأتمتة',
            description: 'سير العمل والقواعد',
            href: 'https://example.com/automation',
          },
        ],
      },
    },
    {
      id: 'many-items',
      label: 'Twenty items',
      props: {
        items: [
          'Analytics',
          'Automation',
          'Search',
          'Billing',
          'Storage',
          'Compute',
          'Networking',
          'Identity',
          'Monitoring',
          'Logs',
          'Messaging',
          'Payments',
          'Maps',
          'Translate',
          'Vision',
          'Speech',
          'Support',
          'Security',
          'Releases',
          'Status',
        ].map(title => ({
          title,
          href: `https://example.com/${title.toLowerCase()}`,
        })),
      },
    },
    {
      id: 'no-delays',
      label: 'No open or close delay',
      example: 'slow-hover',
      props: {delay: 0, hideDelay: 0},
    },
  ],
});
