// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {SafeAreaOwnerContext} from '../Layout/internal/safeArea';
import {TopNav, type TopNavProps} from './TopNav';
import {TOP_NAV_CONTRACT} from './TopNav.contract';
import {useTopNavStyles} from './TopNav.styles';
import {TopNavHeading} from './TopNavHeading';
import {TopNavItem} from './TopNavItem';
import {TopNavMenu} from './TopNavMenu';

/** Doc-site frame: marks the insets owned, so a preview does not add the app's safe area again (as B05's frames do). */
function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTopNavStyles();
  return (
    <SafeAreaOwnerContext.Provider value>
      <View style={s.sample.frame}>{children}</View>
    </SafeAreaOwnerContext.Provider>
  );
}

const ITEMS = (
  <>
    <TopNavItem label="Overview" href="https://example.com" isSelected />
    <TopNavItem label="Projects" href="https://example.com/projects" />
    <TopNavMenu
      label="Products"
      items={[
        {
          title: 'Analytics',
          description: 'Usage metrics and trends',
          href: 'https://example.com/analytics',
        },
        {
          title: 'Automation',
          description: 'Workflows and rules',
          href: 'https://example.com/automation',
        },
      ]}
    />
  </>
);

const TWENTY = [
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
  'Roadmap',
  'Docs',
  'Support',
  'Status',
  'Changelog',
  'Pricing',
  'Careers',
  'Contact',
];

export const examples = defineExamples<TopNavProps>({
  name: 'TopNav',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Not a navigation landmark: React Native has no landmark roles, so label is a leading screen-reader-only text.',
    },
    {
      kind: 'platform',
      text: 'Start items scroll sideways when they do not fit, with a fade at each edge that has items out of view; core keeps one row and leaves overflow to the app (a More menu). The fade is a React Native backgroundImage gradient and was not checked on a device; the items out of view stay elements, and that VoiceOver/TalkBack scroll them into view as they move to them is not measured.',
    },
    {
      kind: 'missing',
      text: 'centerContent centres by equal start/end sides, not a CSS grid: a side wider than half the rest pushes the centre off centre.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Product heading',
      props: {...seed<TopNavProps>('TopNav', TOP_NAV_CONTRACT)},
      render: props => (
        <Frame>
          <TopNav {...props} />
        </Frame>
      ),
    },
    {
      id: 'items-and-actions',
      title: 'Heading, destinations and end actions',
      props: {
        heading: (
          <TopNavHeading heading="Acme" headingHref="https://example.com" />
        ),
        startContent: ITEMS,
        endContent: <IconButton label="Search" icon="search" variant="ghost" />,
      },
      render: props => (
        <Frame>
          <TopNav {...props} />
        </Frame>
      ),
    },
    {
      id: 'children-alias',
      title: 'Items as children',
      description: 'children is an alias for startContent.',
      props: {heading: <TopNavHeading heading="Acme" />, children: ITEMS},
      source: [
        '<TopNav',
        '  heading={<TopNavHeading heading="Acme" />}',
        '>',
        '  <TopNavItem',
        '    label="Overview"',
        '    href="https://example.com"',
        '    isSelected',
        '  />',
        '  <TopNavItem',
        '    label="Projects"',
        '    href="https://example.com/projects"',
        '  />',
        '  <TopNavMenu',
        '    label="Products"',
        '    items={[',
        '      {',
        '        title: "Analytics",',
        '        description: "Usage metrics and trends",',
        '        href: "https://example.com/analytics",',
        '      },',
        '      {',
        '        title: "Automation",',
        '        description: "Workflows and rules",',
        '        href: "https://example.com/automation",',
        '      },',
        '    ]}',
        '  />',
        '</TopNav>',
      ].join('\n'),
      render: props => (
        <Frame>
          <TopNav {...props} />
        </Frame>
      ),
    },
    {
      id: 'centered',
      title: 'Centred primary navigation',
      props: {
        heading: <TopNavHeading heading="Acme" />,
        centerContent: (
          <>
            <TopNavItem label="Home" href="https://example.com" isSelected />
            <TopNavItem
              label="Search"
              href="https://example.com/search"
              icon="search"
              isIconOnly
            />
          </>
        ),
        endContent: <IconButton label="Menu" icon="menu" variant="ghost" />,
      },
      render: props => (
        <Frame>
          <TopNav {...props} />
        </Frame>
      ),
    },
  ],
  stories: [
    {
      id: 'empty',
      label: 'No content',
      render: () => (
        <Frame>
          <TopNav />
        </Frame>
      ),
    },
    {
      id: 'heading-only',
      label: 'Heading only',
      render: () => (
        <Frame>
          <TopNav heading={<TopNavHeading heading="Acme" />} />
        </Frame>
      ),
    },
    {
      id: 'actions-only',
      label: 'End actions only',
      render: () => (
        <Frame>
          <TopNav
            endContent={
              <IconButton label="Search" icon="search" variant="ghost" />
            }
          />
        </Frame>
      ),
    },
    {
      id: 'long-heading',
      label: 'Long heading beside items and actions',
      example: 'items-and-actions',
      props: {
        heading: (
          <TopNavHeading
            heading="Acme Corporation Design Systems Documentation"
            headingHref="https://example.com"
          />
        ),
      },
    },
    {
      id: 'long-word-heading',
      label: 'Long unbroken heading',
      props: {
        heading: (
          <TopNavHeading heading="design-systems.internal.example.com" />
        ),
      },
    },
    {
      id: 'full-heading',
      label: 'Super-, sub-heading and logo',
      props: {
        heading: (
          <TopNavHeading
            superheading="Acme"
            heading="Design Systems"
            subheading="Documentation"
            logo={<Icon icon="shapes" />}
          />
        ),
      },
    },
    {
      id: 'chinese',
      label: 'Chinese heading and items',
      example: 'items-and-actions',
      props: {
        label: '顶部导航',
        heading: <TopNavHeading heading="设计系统" />,
        startContent: (
          <>
            <TopNavItem label="概览" href="https://example.com" isSelected />
            <TopNavItem label="项目" href="https://example.com/projects" />
          </>
        ),
      },
    },
    {
      id: 'arabic',
      label: 'Arabic heading and items',
      example: 'items-and-actions',
      props: {
        label: 'التنقل العلوي',
        heading: <TopNavHeading heading="مرحبا بالعالم" />,
        startContent: (
          <>
            <TopNavItem
              label="نظرة عامة"
              href="https://example.com"
              isSelected
            />
            <TopNavItem label="المشاريع" href="https://example.com/projects" />
          </>
        ),
      },
    },
    {
      id: 'many-items',
      label: 'Twenty items, scrolled sideways',
      example: 'items-and-actions',
      props: {
        startContent: (
          <>
            {TWENTY.map((label, index) => (
              <TopNavItem
                key={label}
                label={label}
                href={`https://example.com/${label.toLowerCase()}`}
                isSelected={index === 0}
              />
            ))}
          </>
        ),
      },
    },
    {
      id: 'long-items',
      label: 'Long item labels',
      example: 'items-and-actions',
      props: {
        startContent: (
          <>
            <TopNavItem
              label="Getting started with the design system"
              href="https://example.com"
              isSelected
            />
            <TopNavItem
              label="Accessibility guidelines and audits"
              href="https://example.com/a11y"
            />
          </>
        ),
      },
    },
    {
      id: 'disabled-item',
      label: 'A disabled item',
      example: 'items-and-actions',
      props: {
        startContent: (
          <>
            <TopNavItem
              label="Overview"
              href="https://example.com"
              isSelected
            />
            <TopNavItem
              label="Billing"
              href="https://example.com/billing"
              isDisabled
            />
          </>
        ),
      },
    },
    {
      id: 'many-actions',
      label: 'Six end actions',
      example: 'items-and-actions',
      props: {
        endContent: (
          <>
            {(
              ['search', 'bell', 'settings', 'users', 'share', 'menu'] as const
            ).map(icon => (
              <IconButton key={icon} label={icon} icon={icon} variant="ghost" />
            ))}
          </>
        ),
      },
    },
    {
      id: 'centered-wide-sides',
      label: 'Centred items with a wide start side',
      example: 'centered',
      props: {
        heading: (
          <TopNavHeading
            heading="Acme Corporation Design Systems"
            subheading="Documentation"
          />
        ),
      },
    },
    {
      id: 'children-and-start',
      label: 'Children and start content both set',
      example: 'children-alias',
      props: {
        startContent: (
          <TopNavItem label="Pricing" href="https://example.com/pricing" />
        ),
      },
    },
  ],
});
