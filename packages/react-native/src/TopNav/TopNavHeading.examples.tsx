// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {NavHeadingMenu} from '../NavMenu/NavHeadingMenu';
import {NavHeadingMenuItem} from '../NavMenu/NavHeadingMenuItem';
import {TopNavHeading, type TopNavHeadingProps} from './TopNavHeading';
import {TOP_NAV_HEADING_CONTRACT} from './TopNavHeading.contract';
import {useTopNavHeadingStyles} from './TopNavHeading.styles';

function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTopNavHeadingStyles();
  return <View style={s.sample.frame}>{children}</View>;
}

const PRODUCTS = [
  'Console',
  'Docs',
  'Status',
  'Billing',
  'Analytics',
  'Automation',
  'Storage',
  'Compute',
  'Networking',
  'Identity',
  'Monitoring',
  'Logs',
  'Search',
  'Messaging',
  'Payments',
  'Maps',
  'Translate',
  'Vision',
  'Speech',
  'Support',
];

const MENU = (
  <NavHeadingMenu>
    <NavHeadingMenuItem
      label="Acme Console"
      description="Current product"
      icon="check"
    />
    <NavHeadingMenuItem label="Acme Docs" href="https://example.com/docs" />
    <NavHeadingMenuItem label="Acme Status" href="https://example.com/status" />
  </NavHeadingMenu>
);

export const examples = defineExamples<TopNavHeadingProps>({
  name: 'TopNavHeading',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'No controlled open prop (core has none): the doc site cannot show the menu open without a press, so there is no open state.',
    },
    {
      kind: 'missing',
      text: 'Links inside a word line are whole lines: superheading, heading and subheading each become one link, not inline spans inside a sentence.',
    },
    {
      kind: 'platform',
      text: 'as (a custom link element) is web-only: routing goes through LinkProvider’s opener.',
    },
    {
      kind: 'missing',
      text: 'The menu is DropdownMenu’s surface and shares its gaps (press-drag-release, hardware-keyboard navigation, light dismiss needs a LayerProvider).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Suite and product',
      props: {
        ...seed<TopNavHeadingProps>('TopNavHeading', TOP_NAV_HEADING_CONTRACT),
      },
      render: props => (
        <Frame>
          <TopNavHeading {...props} />
        </Frame>
      ),
    },
    {
      id: 'linked',
      title: 'One link to the product home',
      description:
        'With no menu and only headingHref, the whole heading is one link.',
      props: {
        heading: 'Acme Console',
        headingHref: 'https://example.com',
        logo: <Icon icon="check" />,
      },
      render: props => (
        <Frame>
          <TopNavHeading {...props} />
        </Frame>
      ),
    },
    {
      id: 'menu-trigger',
      title: 'The whole heading opens the menu',
      description:
        'With a menu and no hrefs, the heading is the trigger and shows a chevron.',
      props: {superheading: 'Acme Suite', heading: 'Acme Console', menu: MENU},
      render: props => (
        <Frame>
          <TopNavHeading {...props} />
        </Frame>
      ),
    },
    {
      id: 'menu-with-links',
      title: 'Independent links and a chevron trigger',
      props: {
        superheading: 'Acme Suite',
        superheadingHref: 'https://example.com/suite',
        heading: 'Acme Console',
        headingHref: 'https://example.com/console',
        subheading: 'Production account',
        menu: MENU,
        headerEndContent: <Badge label="Beta" variant="info" />,
      },
      render: props => (
        <Frame>
          <TopNavHeading {...props} />
        </Frame>
      ),
    },
  ],
  stories: [
    {
      id: 'heading-only',
      label: 'Heading only',
      render: () => (
        <Frame>
          <TopNavHeading heading="Acme" />
        </Frame>
      ),
    },
    {
      id: 'logo-only',
      label: 'Logo only',
      render: () => (
        <Frame>
          <TopNavHeading logo={<Icon icon="shapes" />} />
        </Frame>
      ),
    },
    {
      id: 'logo-and-heading',
      label: 'Logo and heading',
      render: () => (
        <Frame>
          <TopNavHeading heading="Acme Console" logo={<Icon icon="shapes" />} />
        </Frame>
      ),
    },
    {
      id: 'long-heading',
      label: 'Long heading',
      example: 'linked',
      props: {
        heading:
          'Acme Console for Enterprise Customers in Europe, the Middle East and Africa',
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken heading',
      example: 'linked',
      props: {heading: 'console.enterprise-customers.example.com'},
    },
    {
      id: 'long-all-lines',
      label: 'Long super-, main and sub-heading',
      example: 'menu-with-links',
      props: {
        superheading: 'Acme Suite of Developer Tools and Services',
        heading: 'Acme Console for Enterprise Customers',
        subheading:
          'Production account for the payments platform team in Dublin',
      },
    },
    {
      id: 'subheading-link',
      label: 'Linked subheading',
      props: {
        subheading: 'Production account',
        subheadingHref: 'https://example.com/accounts/production',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese',
      example: 'menu-trigger',
      props: {superheading: '阿克米套件', heading: '控制台'},
    },
    {
      id: 'arabic',
      label: 'Arabic',
      example: 'menu-trigger',
      props: {superheading: 'مجموعة أكمي', heading: 'مرحبا بالعالم'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      example: 'linked',
      props: {heading: 'Acme 控制台 لوحة'},
    },
    {
      id: 'large-badge',
      label: 'Long trailing badge',
      example: 'menu-with-links',
      props: {
        headerEndContent: (
          <Badge label="Preview, ends on 31 December" variant="info" />
        ),
      },
    },
    {
      id: 'long-menu',
      label: 'Menu with twenty products',
      example: 'menu-trigger',
      props: {
        menu: (
          <NavHeadingMenu>
            {PRODUCTS.map((product, index) => (
              <NavHeadingMenuItem
                key={product}
                label={`Acme ${product}`}
                {...(index === 0
                  ? {description: 'Current product', icon: 'check' as const}
                  : {href: `https://example.com/${product.toLowerCase()}`})}
              />
            ))}
          </NavHeadingMenu>
        ),
      },
    },
  ],
});
