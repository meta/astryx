// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {SidePanel} from './internal/samples';
import {SideNav} from './SideNav';
import {SideNavItem} from './SideNavItem';
import {SideNavSection, type SideNavSectionProps} from './SideNavSection';
import {SIDE_NAV_SECTION_CONTRACT} from './SideNavSection.contract';

export const examples = defineExamples<SideNavSectionProps>({
  name: 'SideNavSection',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'A hidden header (isHeaderHidden, or the collapsed rail) is read as plain words, not as a heading.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A titled group',
      props: {
        ...seed<SideNavSectionProps>(
          'SideNavSection',
          SIDE_NAV_SECTION_CONTRACT,
        ),
      },
      source: [
        '<SideNav>',
        '  <SideNavSection title="Workspace">',
        '    <SideNavItem label="Dashboard" isSelected />',
        '    <SideNavItem label="Projects" />',
        '    <SideNavItem label="Settings" />',
        '  </SideNavSection>',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav>
            <SideNavSection title="Workspace" {...props} />
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'two-sections',
      title: 'Sections in a side nav',
      props: {title: 'Library'},
      source: [
        '<SideNav>',
        '  <SideNavSection title="Workspace">',
        '    <SideNavItem',
        '      label="Dashboard"',
        '      icon="viewColumns"',
        '      isSelected',
        '    />',
        '    <SideNavItem label="Projects" icon="funnel" />',
        '  </SideNavSection>',
        '  <SideNavSection title="Library">',
        '    <SideNavItem label="Components" icon="checkDouble" />',
        '    <SideNavItem label="Tokens" icon="wrench" />',
        '  </SideNavSection>',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav>
            <SideNavSection title="Workspace">
              <SideNavItem label="Dashboard" icon="viewColumns" isSelected />
              <SideNavItem label="Projects" icon="funnel" />
            </SideNavSection>
            <SideNavSection title="Library" {...props}>
              <SideNavItem label="Components" icon="checkDouble" />
              <SideNavItem label="Tokens" icon="wrench" />
            </SideNavSection>
          </SideNav>
        </SidePanel>
      ),
    },
  ],
  stories: [
    {
      id: 'subtitle',
      label: 'Subtitle',
      props: {subtitle: 'Shared with your team'},
    },
    {
      id: 'header-hidden',
      label: 'Hidden header',
      props: {isHeaderHidden: true},
    },
    {
      id: 'end-content',
      label: 'End badge',
      props: {endContent: <Badge label="3" />},
    },
    // Edge cases.
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        title: 'Projects shared with you by people outside your organization',
      },
    },
    {
      id: 'long-subtitle',
      label: 'Long subtitle',
      props: {
        subtitle:
          'Everything your team pinned this quarter, newest first, including archived work',
      },
    },
    {
      id: 'long-everything',
      label: 'Long title and subtitle with an end badge',
      props: {
        title: 'Projects shared with you by other teams',
        subtitle: 'Everything your team pinned this quarter',
        endContent: <Badge label="1,284" />,
      },
    },
    {
      id: 'unbroken-title',
      label: 'Unbroken title',
      props: {title: 'shared-projects-from-external-organizations-2026'},
    },
    {
      id: 'non-latin',
      label: 'Chinese title, Arabic subtitle',
      props: {title: '工作区', subtitle: 'مشتركة مع فريقك'},
    },
    {id: 'empty-title', label: 'Empty title', props: {title: ''}},
    {
      id: 'hidden-header-end',
      label: 'Hidden header with an end badge',
      props: {isHeaderHidden: true, endContent: <Badge label="3" />},
    },
    {
      id: 'many-items',
      label: 'Twenty-five items',
      props: {
        children: Array.from({length: 25}, (_, index) => (
          <SideNavItem
            key={index}
            label={`Project ${index + 1}`}
            icon="layers"
            isSelected={index === 0}
          />
        )),
      },
    },
    {
      id: 'with-items',
      label: 'Title, subtitle and items',
      props: {
        subtitle: 'Shared with your team',
        children: [
          <SideNavItem
            key="a"
            label="Dashboard"
            icon="viewColumns"
            isSelected
          />,
          <SideNavItem key="b" label="Calendar" icon="calendar" />,
        ],
      },
    },
  ],
});
