// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {TopNavItem, type TopNavItemProps} from './TopNavItem';
import {TOP_NAV_ITEM_CONTRACT} from './TopNavItem.contract';
import {useTopNavItemStyles} from './TopNavItem.styles';

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTopNavItemStyles();
  return <View style={s.sample.row}>{children}</View>;
}

export const examples = defineExamples<TopNavItemProps>({
  name: 'TopNavItem',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Selected is the selected state and fill: React Native has no “current page” state (core aria-current="page").',
    },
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
      title: 'Selected destination',
      props: {...seed<TopNavItemProps>('TopNavItem', TOP_NAV_ITEM_CONTRACT)},
      render: props => (
        <Row>
          <TopNavItem label="Projects" {...props} />
        </Row>
      ),
    },
    {
      id: 'row',
      title: 'A row of destinations',
      props: {label: 'Overview', href: 'https://example.com/overview'},
      source: [
        '<>',
        '  <TopNavItem',
        '    label="Overview"',
        '    href="https://example.com/overview"',
        '    isSelected',
        '  />',
        '  <TopNavItem',
        '    label="Projects"',
        '    href="https://example.com/projects"',
        '  />',
        '  <TopNavItem',
        '    label="Reports"',
        '    href="https://example.com/reports"',
        '    icon="viewColumns"',
        '  />',
        '  <TopNavItem',
        '    label="Search"',
        '    href="https://example.com/search"',
        '    icon="search"',
        '    isIconOnly',
        '  />',
        '</>',
      ].join('\n'),
      render: props => (
        <Row>
          <TopNavItem label="Overview" {...props} isSelected />
          <TopNavItem label="Projects" href="https://example.com/projects" />
          <TopNavItem
            label="Reports"
            href="https://example.com/reports"
            icon="viewColumns"
          />
          <TopNavItem
            label="Search"
            href="https://example.com/search"
            icon="search"
            isIconOnly
          />
        </Row>
      ),
    },
    {
      id: 'icon-only',
      title: 'Icon only, named by its label',
      props: {
        label: 'Search',
        icon: 'search',
        isIconOnly: true,
        href: 'https://example.com/search',
      },
      render: props => (
        <Row>
          <TopNavItem label="Search" {...props} />
        </Row>
      ),
    },
    {
      id: 'custom-content',
      title: 'Custom content instead of the words',
      props: {
        label: 'Inbox, 3 unread',
        href: 'https://example.com/inbox',
        children: <Badge label="3" />,
      },
      render: props => (
        <Row>
          <TopNavItem label="Inbox" {...props} />
        </Row>
      ),
    },
  ],
  stories: [
    {id: 'unselected', label: 'Unselected', props: {isSelected: false}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isSelected: false, isDisabled: true},
    },
    {
      id: 'icon-only-selected',
      label: 'Icon only, selected',
      example: 'icon-only',
      props: {isSelected: true},
    },
    {
      id: 'icon-only-disabled',
      label: 'Icon only, disabled',
      example: 'icon-only',
      props: {isDisabled: true},
    },
    {
      id: 'selected-disabled',
      label: 'Selected and disabled',
      props: {isSelected: true, isDisabled: true},
    },
    {
      id: 'icon-and-words',
      label: 'Icon and words',
      props: {icon: 'viewColumns', label: 'Reports'},
    },
    {
      id: 'icon-and-words-selected',
      label: 'Icon and words, selected',
      props: {icon: 'viewColumns', label: 'Reports', isSelected: true},
    },
    {
      id: 'no-link',
      label: 'No link',
      props: {label: 'Projects', isSelected: false},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {label: 'Accessibility guidelines, audits and remediation plans'},
    },
    {
      id: 'long-label-icon',
      label: 'Long label with an icon',
      props: {
        label: 'Accessibility guidelines, audits and remediation plans',
        icon: 'eye',
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken label',
      props: {label: 'design-systems.example.com/projects'},
    },
    {id: 'chinese', label: 'Chinese label', props: {label: '项目'}},
    {id: 'arabic', label: 'Arabic label', props: {label: 'مرحبا بالعالم'}},
    {id: 'single-character', label: 'Single character', props: {label: 'A'}},
    {
      id: 'large-count',
      label: 'Custom content, large count',
      example: 'custom-content',
      props: {label: 'Inbox, 9,999 unread', children: <Badge label="9,999+" />},
    },
    {
      id: 'custom-content-selected',
      label: 'Custom content, selected',
      example: 'custom-content',
      props: {isSelected: true},
    },
    {
      id: 'many',
      label: 'Twelve destinations in a row',
      render: () => (
        <Row>
          {[
            'Overview',
            'Projects',
            'Teams',
            'Reports',
            'Analytics',
            'Automation',
            'Billing',
            'Settings',
            'Members',
            'Security',
            'Integrations',
            'Releases',
          ].map((label, index) => (
            <TopNavItem
              key={label}
              label={label}
              href={`https://example.com/${label.toLowerCase()}`}
              isSelected={index === 0}
            />
          ))}
        </Row>
      ),
    },
  ],
});
