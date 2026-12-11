// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {SidePanel} from './internal/samples';
import {SideNav} from './SideNav';
import {SideNavItem, type SideNavItemProps} from './SideNavItem';
import {SIDE_NAV_ITEM_CONTRACT} from './SideNavItem.contract';

export const examples = defineExamples<SideNavItemProps>({
  name: 'SideNavItem',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'collapsible takes only the config object: `{}` stands for core’s `true` (the boolean arm is not portable).',
    },
    {
      kind: 'platform',
      text: 'as is web-only (LinkProvider’s opener handles href).',
    },
    {
      kind: 'platform',
      text: 'The selected item reads as selected, not as the current page (React Native has no aria-current).',
    },
    {
      kind: 'platform',
      text: 'In a collapsed rail an item with no icon shows its label’s first letter; nested items open in a Popover (a bottom sheet on a compact screen), and a mouse hover does not open it.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'A selected destination',
      props: {...seed<SideNavItemProps>('SideNavItem', SIDE_NAV_ITEM_CONTRACT)},
      source: [
        '<SideNav>',
        '  <SideNavItem',
        '    label="Dashboard"',
        '    icon="viewColumns"',
        '    isSelected',
        '  />',
        '  <SideNavItem label="Projects" icon="funnel" />',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav>
            <SideNavItem label="Dashboard" {...props} />
            <SideNavItem label="Projects" icon="funnel" />
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'nested',
      title: 'A collapsible group',
      description:
        'The row toggles its nested items when it leads nowhere itself.',
      props: {label: 'Projects', icon: 'funnel', collapsible: {}},
      source: [
        '<SideNav>',
        '  <SideNavItem',
        '    label="Projects"',
        '    icon="funnel"',
        '    collapsible={{}}',
        '  >',
        '    <SideNavItem label="Astryx" isSelected onClick={() => …} />',
        '    <SideNavItem label="Catalog" onClick={() => …} />',
        '  </SideNavItem>',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav>
            <SideNavItem label="Projects" {...props}>
              <SideNavItem
                label="Astryx"
                isSelected
                onClick={() => undefined}
              />
              <SideNavItem label="Catalog" onClick={() => undefined} />
            </SideNavItem>
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'link-group',
      title: 'A link with nested items',
      description:
        'The row navigates; a separate chevron button expands and collapses the group.',
      props: {
        label: 'Settings',
        icon: 'wrench',
        href: 'https://example.com/settings',
        collapsible: {},
      },
      source: [
        '<SideNav>',
        '  <SideNavItem',
        '    label="Settings"',
        '    icon="wrench"',
        '    href="https://example.com/settings"',
        '    collapsible={{}}',
        '  >',
        '    <SideNavItem',
        '      label="Members"',
        '      href="https://example.com/settings/members"',
        '    />',
        '    <SideNavItem',
        '      label="Billing"',
        '      href="https://example.com/settings/billing"',
        '    />',
        '  </SideNavItem>',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav>
            <SideNavItem label="Settings" {...props}>
              <SideNavItem
                label="Members"
                href="https://example.com/settings/members"
              />
              <SideNavItem
                label="Billing"
                href="https://example.com/settings/billing"
              />
            </SideNavItem>
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'end-content-actions',
      title: 'End content and actions',
      description:
        'Passive end content (a count) and row-level controls, which take the row’s control size.',
      props: {
        label: 'Inbox',
        icon: 'checkDouble',
        endContent: <Badge label="3" />,
        actions: (
          <IconButton
            label="Inbox options"
            icon="moreHorizontal"
            variant="ghost"
          />
        ),
      },
      source: [
        '<SideNav>',
        '  <SideNavItem',
        '    label="Inbox"',
        '    icon="checkDouble"',
        '    endContent={<Badge label="3" />}',
        '    actions={',
        '      <IconButton',
        '        label="Inbox options"',
        '        icon="moreHorizontal"',
        '        variant="ghost"',
        '      />',
        '    }',
        '  />',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav>
            <SideNavItem label="Inbox" {...props} />
          </SideNav>
        </SidePanel>
      ),
    },
  ],
  stories: [
    {id: 'not-selected', label: 'Not selected', props: {isSelected: false}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {isDisabled: true, isSelected: false},
    },
    {
      id: 'nested-collapsed',
      label: 'Collapsible group, collapsed',
      example: 'nested',
      props: {collapsible: {defaultIsCollapsed: true}},
    },
    // Edge cases.
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Quarterly planning dashboard for the mobile platform organization',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {
        label:
          'https://console.example.com/organizations/acme/settings/billing',
      },
    },
    {id: 'non-latin', label: 'Chinese label', props: {label: '仪表板'}},
    {id: 'arabic', label: 'Arabic label', props: {label: 'لوحة المعلومات'}},
    {
      id: 'no-icon',
      label: 'No icon',
      props: {icon: 'viewColumns', label: 'Dashboard'},
      render: () => (
        <SidePanel>
          <SideNav>
            <SideNavItem label="Dashboard" isSelected />
            <SideNavItem label="Projects" />
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'selected-icon',
      label: 'Different icon when selected',
      props: {icon: 'bookmark', selectedIcon: 'check', isSelected: true},
    },
    {
      id: 'disabled-selected',
      label: 'Disabled and selected',
      props: {isDisabled: true, isSelected: true},
    },
    {id: 'link', label: 'Link', props: {href: 'https://example.com/dashboard'}},
    {
      id: 'long-label-end-actions',
      label: 'Long label with end content and actions',
      example: 'end-content-actions',
      props: {label: 'Messages from people outside your organization'},
    },
    {
      id: 'large-count',
      label: 'Large count',
      example: 'end-content-actions',
      props: {endContent: <Badge label="99,999+" />},
    },
    {
      id: 'disabled-end-actions',
      label: 'Disabled with end content and actions',
      example: 'end-content-actions',
      props: {isDisabled: true},
    },
    {
      id: 'many-children',
      label: 'Group of twenty items',
      example: 'nested',
      render: props => (
        <SidePanel isTall>
          <SideNav>
            <SideNavItem label="Projects" {...props}>
              {Array.from({length: 20}, (_, index) => (
                <SideNavItem
                  key={index}
                  label={`Project ${index + 1}`}
                  isSelected={index === 0}
                  onClick={() => undefined}
                />
              ))}
            </SideNavItem>
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'deep-nesting',
      label: 'Three levels of nesting',
      example: 'nested',
      render: props => (
        <SidePanel isTall>
          <SideNav>
            <SideNavItem label="Projects" {...props}>
              <SideNavItem label="Mobile" collapsible={{}}>
                <SideNavItem label="iOS app" collapsible={{}}>
                  <SideNavItem
                    label="Release 7.4"
                    isSelected
                    onClick={() => undefined}
                  />
                </SideNavItem>
              </SideNavItem>
            </SideNavItem>
          </SideNav>
        </SidePanel>
      ),
    },
  ],
});
