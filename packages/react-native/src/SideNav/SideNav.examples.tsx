// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ComponentExample} from '../examples/types';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {NavIcon} from '../NavIcon/NavIcon';
import {Text} from '../Text/Text';
import {SidePanel} from './internal/samples';
import {SideNav, type SideNavProps} from './SideNav';
import {SIDE_NAV_CONTRACT} from './SideNav.contract';
import {SideNavHeading} from './SideNavHeading';
import {SideNavItem} from './SideNavItem';
import {SideNavSection} from './SideNavSection';

/** One short section, so every zone of the full nav fits the stage's panel at every text size. */
function Destinations(): React.JSX.Element {
  return (
    <SideNavSection title="Workspace">
      <SideNavItem label="Dashboard" icon="viewColumns" isSelected />
      <SideNavItem
        label="Projects"
        icon="funnel"
        collapsible={{defaultIsCollapsed: true}}>
        <SideNavItem label="Astryx" onClick={() => undefined} />
        <SideNavItem label="Catalog" onClick={() => undefined} />
      </SideNavItem>
      <SideNavItem label="Calendar" icon="calendar" />
      <SideNavItem label="Settings" icon="wrench" />
    </SideNavSection>
  );
}

/** A side nav in the stage's panel around the given content (Storybook stories). */
const navWith =
  (
    content: React.ReactNode,
    isTall = false,
  ): ComponentExample<SideNavProps>['render'] =>
  props => (
    <SidePanel isTall={isTall}>
      <SideNav {...props}>{content}</SideNav>
    </SidePanel>
  );

export const examples = defineExamples<SideNavProps>({
  name: 'SideNav',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'collapsible takes only the config object: `{}` stands for core’s `true` (the boolean arm is not portable).',
    },
    {
      kind: 'missing',
      text: 'resizable is web-only: no drag handle or saved width; the width is core’s 260 dp default (the drawer’s width inside AppShell’s mobile drawer, where it never collapses).',
    },
    {
      kind: 'platform',
      text: 'handleRef is web-only (deprecated; hand the button the same collapsible config).',
    },
    {
      kind: 'platform',
      text: 'No navigation landmark (React Native has none); the collapsed rail’s flyouts open on a tap, not on hover.',
    },
    {
      kind: 'missing',
      text: 'topContent and footer are drawn as given in the collapsed rail (clipped to its width).',
    },
  ],
  platforms: ['ios', 'android'],
  covers: [
    'SideNavItem',
    'SideNavSection',
    'SideNavHeading',
    'SideNavCollapseButton',
  ],
  examples: [
    {
      id: 'default',
      title: 'Destinations',
      props: {...seed<SideNavProps>('SideNav', SIDE_NAV_CONTRACT)},
      source: [
        '<SideNav>',
        '  <SideNavItem',
        '    label="Dashboard"',
        '    icon="viewColumns"',
        '    isSelected',
        '  />',
        '  <SideNavItem label="Projects" icon="funnel" />',
        '  <SideNavItem label="Calendar" icon="calendar" />',
        '  <SideNavItem label="Settings" icon="wrench" />',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav {...props}>
            <SideNavItem label="Dashboard" icon="viewColumns" isSelected />
            <SideNavItem label="Projects" icon="funnel" />
            <SideNavItem label="Calendar" icon="calendar" />
            <SideNavItem label="Settings" icon="wrench" />
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'full',
      title: 'Every zone, collapsible',
      description:
        'Heading, a create button, sections, footer and footer icons; the toggle at the end of the icon row collapses it to a rail.',
      props: {collapsible: {}},
      source: [
        '<SideNav',
        '  collapsible={{onCollapsedChange: () => …}}',
        '  header={',
        '    <SideNavHeading',
        '      heading="Acme Console"',
        '      subheading="Production"',
        '      icon={<NavIcon icon={<Icon icon="layers" />} />}',
        '    />',
        '  }',
        '  topContent={',
        '    <Button',
        '      label="Create"',
        '      icon="upload"',
        '      variant="secondary"',
        '      width="fill"',
        '    />',
        '  }',
        '  footer={',
        '    <Text type="supporting" color="secondary" maxLines={1}>',
        '      v0.7.7',
        '    </Text>',
        '  }',
        '  footerIcons={<IconButton label="Search" icon="search" variant="ghost" />}',
        '>',
        '  <SideNavSection title="Workspace">',
        '    <SideNavItem',
        '      label="Dashboard"',
        '      icon="viewColumns"',
        '      isSelected',
        '    />',
        '    <SideNavItem',
        '      label="Projects"',
        '      icon="funnel"',
        '      collapsible={{defaultIsCollapsed: true}}',
        '    >',
        '      <SideNavItem label="Astryx" onClick={() => …} />',
        '      <SideNavItem label="Catalog" onClick={() => …} />',
        '    </SideNavItem>',
        '    <SideNavItem label="Calendar" icon="calendar" />',
        '    <SideNavItem label="Settings" icon="wrench" />',
        '  </SideNavSection>',
        '</SideNav>',
      ].join('\n'),
      render: (props, state) => {
        const [config, setConfig] = state.useValue(
          'collapsible',
          props.collapsible,
        );
        const collapsible = {
          ...config,
          onCollapsedChange: (isCollapsed: boolean) =>
            setConfig({...config, isCollapsed}),
        };
        return (
          <SidePanel isTall hasContent={config?.isCollapsed === true}>
            <SideNav
              {...props}
              collapsible={collapsible}
              header={
                <SideNavHeading
                  heading="Acme Console"
                  subheading="Production"
                  icon={<NavIcon icon={<Icon icon="layers" />} />}
                />
              }
              topContent={
                <Button
                  label="Create"
                  icon="upload"
                  variant="secondary"
                  width="fill"
                />
              }
              footer={
                <Text type="supporting" color="secondary" maxLines={1}>
                  v0.7.7
                </Text>
              }
              footerIcons={
                <IconButton label="Search" icon="search" variant="ghost" />
              }>
              <Destinations />
            </SideNav>
          </SidePanel>
        );
      },
    },
  ],
  stories: [
    {
      id: 'full-collapsed',
      label: 'Collapsed to a rail',
      example: 'full',
      props: {collapsible: {isCollapsed: true}},
    },
    // Edge cases.
    {id: 'empty', label: 'No content', render: navWith(null)},
    {
      id: 'starts-collapsed',
      label: 'Starts collapsed (uncontrolled)',
      example: 'full',
      props: {collapsible: {defaultIsCollapsed: true}},
    },
    {
      id: 'no-collapse-button',
      label: 'Collapsible, no toggle button',
      example: 'full',
      props: {collapsible: {hasButton: false}},
    },
    {
      id: 'custom-button-label',
      label: 'Custom toggle label',
      example: 'full',
      props: {collapsible: {buttonLabel: 'Hide the navigation menu'}},
    },
    {
      id: 'header-only',
      label: 'Heading only',
      render: props => (
        <SidePanel>
          <SideNav
            {...props}
            header={
              <SideNavHeading heading="Acme Console" subheading="Production" />
            }
          />
        </SidePanel>
      ),
    },
    {
      id: 'long-labels',
      label: 'Long labels',
      render: navWith(
        <>
          <SideNavItem
            label="Quarterly planning dashboard for the mobile platform organization"
            icon="viewColumns"
            isSelected
          />
          <SideNavItem
            label="Projects shared with you by people outside your organization"
            icon="funnel"
          />
          <SideNavItem
            label="https://console.example.com/organizations/acme/settings/billing"
            icon="wrench"
          />
        </>,
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic labels',
      render: navWith(
        <SideNavSection title="工作区 · مساحة العمل">
          <SideNavItem label="仪表板" icon="viewColumns" isSelected />
          <SideNavItem label="المشاريع" icon="funnel" />
          <SideNavItem label="日历 · التقويم" icon="calendar" />
        </SideNavSection>,
      ),
    },
    {
      id: 'many-items',
      label: 'Thirty items',
      render: navWith(
        <SideNavSection title="Projects">
          {Array.from({length: 30}, (_, index) => (
            <SideNavItem
              key={index}
              label={`Project ${index + 1}`}
              icon="layers"
              isSelected={index === 0}
            />
          ))}
        </SideNavSection>,
        true,
      ),
    },
    {
      id: 'deep-nesting',
      label: 'Three levels of nesting',
      render: navWith(
        <SideNavItem
          label="Organization"
          icon="layers"
          collapsible={{defaultIsCollapsed: false}}>
          <SideNavItem label="Mobile" collapsible={{defaultIsCollapsed: false}}>
            <SideNavItem
              label="iOS app"
              collapsible={{defaultIsCollapsed: false}}>
              <SideNavItem
                label="Release 7.4"
                isSelected
                onClick={() => undefined}
              />
              <SideNavItem label="Release 7.5" onClick={() => undefined} />
            </SideNavItem>
          </SideNavItem>
        </SideNavItem>,
        true,
      ),
    },
    {
      id: 'many-sections',
      label: 'Several sections',
      render: navWith(
        <>
          <SideNavSection title="Workspace">
            <SideNavItem label="Dashboard" icon="viewColumns" isSelected />
            <SideNavItem label="Calendar" icon="calendar" />
          </SideNavSection>
          <SideNavSection title="Library" subtitle="Shared with the team">
            <SideNavItem label="Documents" icon="copy" />
            <SideNavItem label="Archive" icon="archive" isDisabled />
          </SideNavSection>
          <SideNavSection title="Hidden header" isHeaderHidden>
            <SideNavItem label="Settings" icon="wrench" />
          </SideNavSection>
        </>,
        true,
      ),
    },
    {
      id: 'long-zones',
      label: 'Long heading, footer and create button',
      props: {collapsible: {}},
      render: props => (
        <SidePanel isTall>
          <SideNav
            {...props}
            header={
              <SideNavHeading
                heading="Acme Corporation Global Operations Console"
                subheading="Production, North America and Europe"
                icon={<NavIcon icon={<Icon icon="layers" />} />}
              />
            }
            topContent={
              <Button
                label="Create a new project from a template"
                icon="upload"
                variant="secondary"
                width="fill"
              />
            }
            footer={
              <Text type="supporting" color="secondary">
                Version 0.7.7, built on November 7, 2026 from the main branch
              </Text>
            }
            footerIcons={
              <IconButton label="Search" icon="search" variant="ghost" />
            }>
            <Destinations />
          </SideNav>
        </SidePanel>
      ),
    },
  ],
});
