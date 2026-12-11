// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {SampleTabs} from './internal/samples';
import {Tab} from './Tab';
import {TabMenu, type TabMenuProps} from './TabMenu';
import {TAB_MENU_CONTRACT} from './TabMenu.contract';

export const examples = defineExamples<TabMenuProps>({
  name: 'TabMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'TabMenuOption carries value and label only (the fields core’s doc shows).',
    },
    {
      kind: 'missing',
      text: 'The label heading is the menu’s name and the bottom sheet’s title; the anchored menu draws no visible heading divider.',
    },
    {
      kind: 'platform',
      text: 'No controlled open prop (core has none): the doc site cannot show it open without a press, so there is no open state.',
    },
    {
      kind: 'missing',
      text: 'The menu is DropdownMenu’s and shares its gaps (press-drag-release, keyboard navigation, light dismiss needs a LayerProvider).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Overflow tab options',
      description: 'With no option selected the trigger shows its own label.',
      props: {...seed<TabMenuProps>('TabMenu', TAB_MENU_CONTRACT)},
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList',
        '    value="overview"',
        '    onChange={setValue}',
        '    hasDivider={false}',
        '  >',
        '    <Tab value="overview" label="Overview" />',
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
      render: props => (
        <SampleTabs initial="overview">
          <Tab value="overview" label="Overview" />
          <TabMenu label="More" options={[]} {...props} />
        </SampleTabs>
      ),
    },
    {
      id: 'selected-option',
      title: 'An option selected',
      description:
        'The trigger shows the chosen option and reads as selected; the underline sits under it.',
      props: {
        label: 'More',
        options: [
          {value: 'settings', label: 'Settings'},
          {value: 'billing', label: 'Billing'},
        ],
      },
      source: [
        '<VStack',
        '  gap={3}',
        '  padding={4}',
        '>',
        '  <TabList',
        '    value="billing"',
        '    onChange={setValue}',
        '    hasDivider',
        '  >',
        '    <Tab value="overview" label="Overview" />',
        '    <TabMenu',
        '      label="More"',
        '      options={[',
        '        {value: "settings", label: "Settings"},',
        '        {value: "billing", label: "Billing"},',
        '      ]}',
        '    />',
        '  </TabList>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <SampleTabs initial="billing" hasDivider>
          <Tab value="overview" label="Overview" />
          <TabMenu label="More" options={[]} {...props} />
        </SampleTabs>
      ),
    },
  ],
  stories: [
    {id: 'no-options', label: 'No options', props: {options: []}},
    {
      id: 'one-option',
      label: 'One option',
      props: {options: [{value: 'settings', label: 'Settings'}]},
    },
    {
      id: 'long-label',
      label: 'Long trigger label',
      props: {label: 'More destinations for this workspace'},
    },
    {
      id: 'long-selected-option',
      label: 'Selected option with a long label',
      example: 'selected-option',
      props: {
        options: [
          {value: 'settings', label: 'Settings'},
          {
            value: 'billing',
            label: 'Billing, invoices and payment methods for every team',
          },
        ],
      },
    },
    {
      id: 'unbroken-selected-option',
      label: 'Selected option, one long unbroken word',
      example: 'selected-option',
      props: {
        options: [
          {value: 'settings', label: 'Settings'},
          {value: 'billing', label: 'Rechnungsstellungseinstellungen'},
        ],
      },
    },
    {
      id: 'arabic',
      label: 'Arabic labels',
      props: {
        label: 'المزيد',
        options: [
          {value: 'settings', label: 'الإعدادات'},
          {value: 'billing', label: 'الفواتير'},
        ],
      },
    },
    {
      id: 'chinese-selected',
      label: 'Chinese selected option',
      example: 'selected-option',
      props: {
        label: '更多',
        options: [
          {value: 'settings', label: '设置'},
          {value: 'billing', label: '账单 · 李小龍'},
        ],
      },
    },
    {
      id: 'twenty-five-options',
      label: 'Twenty-five options',
      props: {
        options: Array.from({length: 25}, (_, index) => ({
          value: `option-${index + 1}`,
          label: `Archived project ${index + 1}`,
        })),
      },
    },
  ],
});
