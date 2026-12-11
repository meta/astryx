// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {SampleColumn, TabBarFrame} from './internal/samples';
import {Tab} from './Tab';
import {TabList, type TabListProps} from './TabList';
import {TAB_LIST_CONTRACT} from './TabList.contract';
import {TabMenu} from './TabMenu';
import {Badge} from '../Badge/Badge';

const SECTIONS = [
  'Overview',
  'Activity',
  'Members',
  'Integrations',
  'Billing',
  'Audit log',
  'Settings',
];

export const examples = defineExamples<TabListProps>({
  name: 'TabList',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'role is web-only: the strip is always a tab list of tabs with their selected state (React Native has no nav landmark or aria-current, and no aria-controls for panelId).',
    },
    {
      kind: 'platform',
      text: 'React Native 0.88 gives the tab and tablist roles no iOS trait, and the tab-bar trait on the row (tried earlier) made UIKit treat its tabs unevenly (the selected one a tab button, the others plain buttons), so on iOS every tab is a button with the selected state and VoiceOver does not say “tab”. React Native gives a plain view no collection position, so the place (“2 of 3”) is words in the value on both platforms; tabs passed inside a fragment count as one item and get no place. Not heard on a device.',
    },
    {
      kind: 'missing',
      text: 'A scrolling strip draws no edge fades or arrow buttons (core shows fades, and arrows for pointers that hover); it shows no scroll indicator.',
    },
    {
      kind: 'missing',
      text: 'overflow="auto" keeps a fill strip to its width (tabs share it equally, labels truncate) instead of scrolling it.',
    },
    {
      kind: 'platform',
      text: 'The underline and scroll-into-view use the row’s onLayout geometry; right-to-left placement follows the measured row width and was not checked on a device.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key roving focus between tabs (hardware keyboards).',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'layout'],
  covers: ['Tab', 'TabMenu'],
  examples: [
    {
      id: 'default',
      title: 'Tabs',
      description: 'A press selects a tab; the underline slides to it.',
      props: {...seed<TabListProps>('TabList', TAB_LIST_CONTRACT)},
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList value="tab-1" onChange={setValue}>',
        '    <Tab value="tab-1" label="Overview" />',
        '    <Tab value="tab-2" label="Activity" />',
        '    <Tab value="tab-3" label="Settings" />',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'tab-1',
        );
        return (
          <SampleColumn>
            <TabList {...props} value={value ?? 'tab-1'} onChange={setValue}>
              <Tab value="tab-1" label="Overview" />
              <Tab value="tab-2" label="Activity" />
              <Tab value="tab-3" label="Settings" />
            </TabList>
          </SampleColumn>
        );
      },
    },
    {
      id: 'tab-bar',
      title: 'A bottom tab bar',
      description:
        'layout="fill" with tab icons stacks each icon above its label and tints the selected tab: the phone tab-bar arrangement.',
      props: {layout: 'fill', value: 'browse'},
      source: [
        '<TabList',
        '  layout="fill"',
        '  value="browse"',
        '  onChange={setValue}',
        '>',
        '  <Tab',
        '    value="browse"',
        '    label="Browse"',
        '    icon={<Icon icon="viewColumns" />}',
        '  />',
        '  <Tab',
        '    value="search"',
        '    label="Search"',
        '    icon={<Icon icon="search" />}',
        '  />',
        '  <Tab',
        '    value="profile"',
        '    label="Profile"',
        '    icon={<Icon icon="person" />}',
        '  />',
        '</TabList>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'browse',
        );
        return (
          <TabBarFrame>
            <TabList {...props} value={value ?? 'browse'} onChange={setValue}>
              <Tab
                value="browse"
                label="Browse"
                icon={<Icon icon="viewColumns" />}
              />
              <Tab
                value="search"
                label="Search"
                icon={<Icon icon="search" />}
              />
              <Tab
                value="profile"
                label="Profile"
                icon={<Icon icon="person" />}
              />
            </TabList>
          </TabBarFrame>
        );
      },
    },
    {
      id: 'overflow',
      title: 'More tabs than fit',
      description:
        'The strip scrolls horizontally and keeps the selected tab in view.',
      props: {value: 'Billing', hasDivider: true},
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList value="Billing" hasDivider onChange={setValue}>',
        '    <Tab value="Overview" label="Overview" />',
        '    <Tab value="Activity" label="Activity" />',
        '    <Tab value="Members" label="Members" />',
        '    {/* …and 4 more Tab like these */}',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'Billing',
        );
        return (
          <SampleColumn>
            <TabList {...props} value={value ?? 'Overview'} onChange={setValue}>
              {SECTIONS.map(section => (
                <Tab key={section} value={section} label={section} />
              ))}
            </TabList>
          </SampleColumn>
        );
      },
    },
    {
      id: 'tab-menu',
      title: 'With a tab menu',
      description:
        'TabMenu holds the less used destinations; it shows the chosen option’s label while one is selected.',
      props: {value: 'home', hasDivider: true},
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList value="home" hasDivider onChange={setValue}>',
        '    <Tab value="home" label="Home" />',
        '    <Tab value="feed" label="Feed" />',
        '    <TabMenu',
        '      label="More"',
        '      options={[',
        '        {value: "settings", label: "Settings"},',
        '        {value: "integrations", label: "Integrations"},',
        '        {value: "billing", label: "Billing"},',
        '      ]}',
        '    />',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue(
          'value',
          props.value ?? 'home',
        );
        return (
          <SampleColumn>
            <TabList {...props} value={value ?? 'home'} onChange={setValue}>
              <Tab value="home" label="Home" />
              <Tab value="feed" label="Feed" />
              <TabMenu
                label="More"
                options={[
                  {value: 'settings', label: 'Settings'},
                  {value: 'integrations', label: 'Integrations'},
                  {value: 'billing', label: 'Billing'},
                ]}
              />
            </TabList>
          </SampleColumn>
        );
      },
    },
  ],
  stories: [
    {
      id: 'overflow-menu',
      label: 'Overflow into a More menu',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'overview');
        return (
          <View style={{width: 280}}>
            <TabList
              {...props}
              overflow="menu"
              value={value ?? 'overview'}
              onChange={setValue}>
              {['Overview', 'Orders', 'Customers', 'Analytics', 'Settings'].map(
                label => (
                  <Tab key={label} value={label.toLowerCase()} label={label} />
                ),
              )}
            </TabList>
          </View>
        );
      },
    },
    {id: 'divider', label: 'With a divider', props: {hasDivider: true}},
    {
      id: 'full-bleed',
      label: 'Full bleed',
      props: {isFullBleed: true, hasDivider: true},
    },
    {
      id: 'overflow-last-selected',
      label: 'More tabs than fit, last selected',
      example: 'overflow',
      props: {value: 'Settings'},
    },
    {
      id: 'overflow-visible',
      label: 'More tabs than fit, spilling out',
      example: 'overflow',
      props: {overflow: 'visible'},
    },
    {
      id: 'tab-menu-menu-option-selected',
      label: 'Menu option selected',
      example: 'tab-menu',
      props: {value: 'billing'},
    },
    {
      id: 'overflow-scroll',
      label: 'More tabs than fit, scrolling',
      example: 'overflow',
      props: {overflow: 'scroll'},
    },
    {
      id: 'overflow-fill',
      label: 'More tabs than fit, filling the width',
      example: 'overflow',
      props: {layout: 'fill'},
    },
    {
      id: 'overflow-full-bleed',
      label: 'More tabs than fit, full bleed',
      example: 'overflow',
      props: {isFullBleed: true},
    },
    {
      id: 'nothing-selected',
      label: 'No tab matches the value',
      props: {value: 'tab-9'},
    },
    {
      id: 'fill-with-divider',
      label: 'Fill with a divider',
      props: {layout: 'fill', hasDivider: true},
    },
    {
      id: 'single-tab',
      label: 'One tab',
      render: props => (
        <SampleColumn>
          <TabList {...props} value="only" onChange={() => undefined}>
            <Tab value="only" label="Overview" />
          </TabList>
        </SampleColumn>
      ),
    },
    {
      id: 'long-labels',
      label: 'Long tab labels',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'shared');
        return (
          <SampleColumn>
            <TabList
              {...props}
              value={value ?? 'shared'}
              onChange={setValue}
              hasDivider>
              <Tab
                value="shared"
                label="Recently shared with you by your team"
              />
              <Tab
                value="mentions"
                label="Mentions and replies from every channel"
              />
              <Tab
                value="archive"
                label="Archived conversations older than a year"
              />
            </TabList>
          </SampleColumn>
        );
      },
    },
    {
      id: 'fill-long-labels',
      label: 'Fill with long labels',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'shared');
        return (
          <SampleColumn>
            <TabList
              {...props}
              value={value ?? 'shared'}
              onChange={setValue}
              layout="fill">
              <Tab
                value="shared"
                label="Recently shared with you by your team"
              />
              <Tab
                value="mentions"
                label="Mentions and replies from every channel"
              />
              <Tab value="archive" label="Kontoeinstellungsübersicht" />
            </TabList>
          </SampleColumn>
        );
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Arabic and Chinese labels',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'overview');
        return (
          <SampleColumn>
            <TabList {...props} value={value ?? 'overview'} onChange={setValue}>
              <Tab value="overview" label="نظرة عامة" />
              <Tab value="activity" label="النشاط" />
              <Tab value="settings" label="设置 · 李小龍" />
            </TabList>
          </SampleColumn>
        );
      },
    },
    {
      id: 'counts-and-icons',
      label: 'Icons and counts on every tab',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'inbox');
        return (
          <SampleColumn>
            <TabList
              {...props}
              value={value ?? 'inbox'}
              onChange={setValue}
              hasDivider>
              <Tab
                value="inbox"
                label="Inbox"
                icon={<Icon icon="check" />}
                endContent={<Badge label="128" />}
              />
              <Tab
                value="mentions"
                label="Mentions"
                icon={<Icon icon="info" />}
                endContent={<Badge label="0" />}
              />
              <Tab
                value="later"
                label="Later"
                icon={<Icon icon="clock" />}
                endContent={<Badge label="9,999+" />}
              />
            </TabList>
          </SampleColumn>
        );
      },
    },
    {
      id: 'forty-tabs',
      label: 'Forty tabs, the last selected',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'tab-40');
        return (
          <SampleColumn>
            <TabList
              {...props}
              value={value ?? 'tab-40'}
              onChange={setValue}
              hasDivider>
              {Array.from({length: 40}, (_, index) => (
                <Tab
                  key={index}
                  value={`tab-${index + 1}`}
                  label={`Section ${index + 1}`}
                />
              ))}
            </TabList>
          </SampleColumn>
        );
      },
    },
    {
      id: 'tab-bar-five',
      label: 'Tab bar with five tabs and long labels',
      example: 'tab-bar',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'browse');
        return (
          <TabBarFrame>
            <TabList {...props} value={value ?? 'browse'} onChange={setValue}>
              <Tab
                value="browse"
                label="Browse everything"
                icon={<Icon icon="viewColumns" />}
              />
              <Tab
                value="search"
                label="Search"
                icon={<Icon icon="search" />}
              />
              <Tab
                value="calendar"
                label="Upcoming events"
                icon={<Icon icon="calendar" />}
              />
              <Tab
                value="recent"
                label="Recently opened"
                icon={<Icon icon="clock" />}
              />
              <Tab
                value="profile"
                label="Profile"
                icon={<Icon icon="person" />}
                endContent={<Badge label="3" />}
              />
            </TabList>
          </TabBarFrame>
        );
      },
    },
    {
      id: 'icon-only-tabs',
      label: 'Icon-only tabs',
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', 'search');
        return (
          <SampleColumn>
            <TabList {...props} value={value ?? 'search'} onChange={setValue}>
              <Tab
                value="search"
                label="Search"
                isLabelHidden
                icon={<Icon icon="search" />}
              />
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
            </TabList>
          </SampleColumn>
        );
      },
    },
  ],
});
