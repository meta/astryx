// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {NavIcon} from '../NavIcon/NavIcon';
import {VStack} from '../VStack/VStack';
import {SidePanel} from './internal/samples';
import {SideNav} from './SideNav';
import {SideNavHeading, type SideNavHeadingProps} from './SideNavHeading';
import {SIDE_NAV_HEADING_CONTRACT} from './SideNavHeading.contract';
import {SideNavItem} from './SideNavItem';

const MENU = (
  <VStack gap={1}>
    <Button label="Switch workspace" variant="ghost" size="sm" />
    <Button label="Account settings" variant="ghost" size="sm" />
  </VStack>
);

export const examples = defineExamples<SideNavHeadingProps>({
  name: 'SideNavHeading',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'The menu is a Popover (anchored, or a bottom sheet on a compact screen) holding the given content. NavHeadingMenu rows close it on selection (the close context core injects); other controls inside it do not, as in core.',
    },
    {
      kind: 'platform',
      text: 'With links, the menu opens from a separate chevron button rather than from the empty part of the row.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Product and environment',
      props: {
        ...seed<SideNavHeadingProps>(
          'SideNavHeading',
          SIDE_NAV_HEADING_CONTRACT,
        ),
      },
      source: [
        '<SideNav',
        '  header={',
        '    <SideNavHeading',
        '      heading="Acme Console"',
        '      subheading="Production"',
        '    />',
        '  }',
        '>',
        '  <SideNavItem',
        '    label="Dashboard"',
        '    icon="viewColumns"',
        '    isSelected',
        '  />',
        '</SideNav>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav
            header={<SideNavHeading heading="Acme Console" {...props} />}>
            <SideNavItem label="Dashboard" icon="viewColumns" isSelected />
          </SideNav>
        </SidePanel>
      ),
    },
    {
      id: 'links',
      title: 'Linked lines',
      description: 'Each line with an href is a link of its own.',
      props: {
        heading: 'Acme Console',
        headingHref: 'https://example.com/',
        superheading: 'Acme Inc.',
        superheadingHref: 'https://example.com/org',
        subheading: 'Production',
      },
      source: [
        '<SideNav',
        '  header={',
        '    <SideNavHeading',
        '      heading="Acme Console"',
        '      headingHref="https://example.com/"',
        '      superheading="Acme Inc."',
        '      superheadingHref="https://example.com/org"',
        '      subheading="Production"',
        '    />',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav
            header={<SideNavHeading heading="Acme Console" {...props} />}
          />
        </SidePanel>
      ),
    },
    {
      id: 'menu',
      title: 'With a menu',
      description: 'With no links the whole heading opens the menu.',
      props: {
        heading: 'Acme Console',
        subheading: 'Production',
        icon: <NavIcon icon={<Icon icon="wrench" />} />,
        menu: MENU,
      },
      source: [
        '<SideNav',
        '  header={',
        '    <SideNavHeading',
        '      heading="Acme Console"',
        '      subheading="Production"',
        '      icon={<NavIcon icon={<Icon icon="wrench" />} />}',
        '      menu={',
        '        <VStack gap={1}>',
        '          <Button',
        '            label="Switch workspace"',
        '            variant="ghost"',
        '            size="sm"',
        '          />',
        '          <Button',
        '            label="Account settings"',
        '            variant="ghost"',
        '            size="sm"',
        '          />',
        '        </VStack>',
        '      }',
        '    />',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav
            header={<SideNavHeading heading="Acme Console" {...props} />}
          />
        </SidePanel>
      ),
    },
    {
      id: 'menu-and-link',
      title: 'A link and a menu',
      description:
        'The heading navigates; the chevron button beside it opens the menu.',
      props: {
        heading: 'Acme Console',
        headingHref: 'https://example.com/',
        menu: MENU,
      },
      source: [
        '<SideNav',
        '  header={',
        '    <SideNavHeading',
        '      heading="Acme Console"',
        '      headingHref="https://example.com/"',
        '      menu={',
        '        <VStack gap={1}>',
        '          <Button',
        '            label="Switch workspace"',
        '            variant="ghost"',
        '            size="sm"',
        '          />',
        '          <Button',
        '            label="Account settings"',
        '            variant="ghost"',
        '            size="sm"',
        '          />',
        '        </VStack>',
        '      }',
        '    />',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SidePanel>
          <SideNav
            header={<SideNavHeading heading="Acme Console" {...props} />}
          />
        </SidePanel>
      ),
    },
  ],
  stories: [
    {
      id: 'icon',
      label: 'Icon',
      props: {icon: <NavIcon icon={<Icon icon="wrench" />} />},
    },
    {
      id: 'superheading',
      label: 'Superheading',
      props: {superheading: 'Acme Inc.'},
    },
    {
      id: 'end-content',
      label: 'End badge',
      props: {headerEndContent: <Badge label="Beta" variant="info" />},
    },
    // Edge cases.
    {
      id: 'long-heading',
      label: 'Long heading',
      props: {
        heading:
          'Acme Corporation Global Operations and Infrastructure Console',
      },
    },
    {
      id: 'long-subheading',
      label: 'Long subheading',
      props: {
        subheading:
          'Production environment for North America, Europe and Asia Pacific',
      },
    },
    {
      id: 'long-superheading',
      label: 'Long superheading',
      props: {
        superheading:
          'Acme Incorporated, Platform Engineering and Developer Experience',
      },
    },
    {
      id: 'everything-long',
      label: 'Every line long, icon and end badge',
      props: {
        heading: 'Acme Corporation Global Operations Console',
        superheading: 'Acme Incorporated, Platform Engineering',
        subheading: 'Production, North America and Europe',
        icon: <NavIcon icon={<Icon icon="layers" />} />,
        headerEndContent: <Badge label="Beta" variant="info" />,
      },
    },
    {
      id: 'unbroken-heading',
      label: 'Unbroken heading',
      props: {heading: 'acme-global-operations-console-production-us-east-1'},
    },
    {
      id: 'non-latin',
      label: 'Chinese heading, Arabic subheading',
      props: {heading: '控制台', subheading: 'بيئة الإنتاج'},
    },
    {
      id: 'single-character',
      label: 'Single-character heading',
      props: {heading: 'A'},
    },
    {id: 'empty-heading', label: 'Empty heading', props: {heading: ''}},
    {
      id: 'all-links-long',
      label: 'Every line a link, long',
      example: 'links',
      props: {
        heading: 'Acme Corporation Global Operations Console',
        superheading: 'Acme Incorporated, Platform Engineering',
        subheadingHref: 'https://example.com/env',
      },
    },
    {
      id: 'menu-long',
      label: 'Menu, long heading',
      example: 'menu',
      props: {
        heading: 'Acme Corporation Global Operations Console',
        subheading: 'Production, North America and Europe',
      },
    },
    {
      id: 'menu-link-end',
      label: 'Link, menu and end badge',
      example: 'menu-and-link',
      props: {headerEndContent: <Badge label="Beta" variant="info" />},
    },
  ],
});
