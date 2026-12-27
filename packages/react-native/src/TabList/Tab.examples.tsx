// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {SampleTabs} from './internal/samples';
import {Tab, type TabProps} from './Tab';
import {TAB_CONTRACT} from './Tab.contract';

export const examples = defineExamples<TabProps>({
  name: 'Tab',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A tab in its strip',
      description: 'Tab reads its selected state from the TabList around it.',
      props: {...seed<TabProps>('Tab', TAB_CONTRACT)},
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList',
        '    value="tab-1"',
        '    onChange={setValue}',
        '    hasDivider={false}',
        '  >',
        '    <Tab value="tab-1" label="Tab" />',
        '    <Tab value="tab-2" label="Other" />',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleTabs initial="tab-1">
          <Tab value="tab-1" label="Tab" {...props} />
          <Tab value="tab-2" label="Other" />
        </SampleTabs>
      ),
    },
    {
      id: 'icons',
      title: 'Icon, selected icon and end content',
      description:
        'The selected icon replaces the icon while the tab is selected; end content follows the label.',
      props: {
        value: 'inbox',
        label: 'Inbox',
        icon: <Icon icon="check" />,
        selectedIcon: <Icon icon="checkDouble" />,
        endContent: <Badge label="3" />,
      },
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList',
        '    value="inbox"',
        '    onChange={setValue}',
        '    hasDivider',
        '  >',
        '    <Tab',
        '      value="inbox"',
        '      label="Inbox"',
        '      icon={<Icon icon="check" />}',
        '      selectedIcon={<Icon icon="checkDouble" />}',
        '      endContent={<Badge label="3" />}',
        '    />',
        '    <Tab',
        '      value="archive"',
        '      label="Archive"',
        '      icon={<Icon icon="check" />}',
        '      selectedIcon={<Icon icon="checkDouble" />}',
        '    />',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleTabs initial="inbox" hasDivider>
          <Tab value="inbox" label="Inbox" {...props} />
          <Tab
            value="archive"
            label="Archive"
            icon={<Icon icon="check" />}
            selectedIcon={<Icon icon="checkDouble" />}
          />
        </SampleTabs>
      ),
    },
    {
      id: 'icon-only',
      title: 'Icon-only tabs',
      description:
        'With isLabelHidden the label names the tab for screen readers and shows on a long press.',
      props: {
        value: 'search',
        label: 'Search',
        isLabelHidden: true,
        icon: <Icon icon="search" />,
      },
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList',
        '    value="search"',
        '    onChange={setValue}',
        '    hasDivider={false}',
        '  >',
        '    <Tab',
        '      value="search"',
        '      label="Search"',
        '      isLabelHidden',
        '      icon={<Icon icon="search" />}',
        '    />',
        '    <Tab',
        '      value="calendar"',
        '      label="Calendar"',
        '      isLabelHidden',
        '      icon={<Icon icon="calendar" />}',
        '    />',
        '    <Tab',
        '      value="clock"',
        '      label="Recent"',
        '      isLabelHidden',
        '      icon={<Icon icon="clock" />}',
        '    />',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleTabs initial="search">
          <Tab value="search" label="Search" {...props} />
          <Tab
            value="calendar"
            label="Calendar"
            isLabelHidden
            icon={<Icon icon="calendar" />}
          />
          <Tab
            value="clock"
            label="Recent"
            isLabelHidden
            icon={<Icon icon="clock" />}
          />
        </SampleTabs>
      ),
    },
    {
      id: 'link',
      title: 'A link tab',
      description:
        'With href a press selects the tab, then opens the destination through LinkProvider.',
      props: {value: 'docs', label: 'Docs', href: 'https://example.com/docs'},
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList',
        '    value="home"',
        '    onChange={setValue}',
        '    hasDivider={false}',
        '  >',
        '    <Tab value="home" label="Home" />',
        '    <Tab',
        '      value="docs"',
        '      label="Docs"',
        '      href="https://example.com/docs"',
        '    />',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleTabs initial="home">
          <Tab value="home" label="Home" />
          <Tab value="docs" label="Docs" {...props} />
        </SampleTabs>
      ),
    },
  ],
  stories: [
    {id: 'not-selected', label: 'Not selected', props: {value: 'tab-3'}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {label: 'Recently shared with you by people on your team'},
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken word',
      props: {label: 'Kontoeinstellungsübersicht'},
    },
    {id: 'arabic', label: 'Arabic label', props: {label: 'الإعدادات'}},
    {id: 'chinese', label: 'Chinese label', props: {label: '设置 · 李小龍'}},
    {
      id: 'with-icon',
      label: 'With an icon',
      props: {icon: <Icon icon="check" />},
    },
    {
      id: 'icon-long-label',
      label: 'Icon and long label',
      props: {
        icon: <Icon icon="calendar" />,
        label: 'Upcoming events from every shared calendar',
      },
    },
    {
      id: 'end-content',
      label: 'End content',
      props: {endContent: <Badge label="3" />},
    },
    {
      id: 'large-count',
      label: 'Large count',
      props: {endContent: <Badge label="9,999+" />},
    },
    {
      id: 'zero-count',
      label: 'Zero count',
      props: {endContent: <Badge label="0" />},
    },
    {
      id: 'icon-label-end-content',
      label: 'Icon, long label and count',
      props: {
        icon: <Icon icon="check" />,
        selectedIcon: <Icon icon="checkDouble" />,
        label: 'Assigned to you and waiting for review',
        endContent: <Badge label="128" />,
      },
    },
    {
      id: 'label-hidden-no-icon',
      label: 'Hidden label without an icon',
      props: {isLabelHidden: true},
    },
    {
      id: 'twenty-tabs',
      label: 'Twenty tabs in the strip',
      render: props => (
        <SampleTabs initial="tab-1">
          <Tab value="tab-1" label="Tab" {...props} />
          {Array.from({length: 19}, (_, index) => (
            <Tab
              key={index}
              value={`tab-${index + 2}`}
              label={`Section ${index + 2}`}
            />
          ))}
        </SampleTabs>
      ),
    },
  ],
});
