// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {SafeAreaOwnerContext} from '../Layout/internal/safeArea';
import {SAMPLE_DUSK} from '../Lightbox/internal/sampleMedia';
import {TopNav} from './TopNav';
import {TopNavHeading} from './TopNavHeading';
import {TopNavMegaMenu, type TopNavMegaMenuProps} from './TopNavMegaMenu';
import {useTopNavMegaMenuStyles} from './TopNavMegaMenu.styles';
import {TopNavMegaMenuFeaturedCard} from './TopNavMegaMenuFeaturedCard';
import {TopNavMegaMenuItem} from './TopNavMegaMenuItem';

/** Core's playground wraps the mega menu in a TopNav so the panel opens below the bar; the doc frame owns the insets. */
function InTopNav({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTopNavMegaMenuStyles();
  return (
    <SafeAreaOwnerContext.Provider value>
      <View style={s.sample.frame}>
        <TopNav heading={<TopNavHeading heading="Acme" />}>{children}</TopNav>
      </View>
    </SafeAreaOwnerContext.Provider>
  );
}

const ITEMS = (
  <>
    <TopNavMegaMenuItem
      title="Analytics"
      description="Usage metrics and trends"
      icon="info"
      href="https://example.com/analytics"
    />
    <TopNavMegaMenuItem
      title="Automation"
      description="Workflows and rules"
      icon="wrench"
      href="https://example.com/automation"
    />
    <TopNavMegaMenuItem
      title="Search"
      description="Find anything"
      icon="search"
      href="https://example.com/search"
    />
    <TopNavMegaMenuItem
      title="Billing"
      icon="calendar"
      href="https://example.com/billing"
    />
  </>
);
const TWENTY = [
  'Analytics',
  'Automation',
  'Search',
  'Billing',
  'Storage',
  'Compute',
  'Networking',
  'Identity',
  'Monitoring',
  'Logs',
  'Messaging',
  'Payments',
  'Maps',
  'Translate',
  'Vision',
  'Speech',
  'Support',
  'Security',
  'Releases',
  'Status',
];
const FEATURED = (
  <TopNavMegaMenuFeaturedCard
    title="New in Analytics"
    description="Cohort comparison"
    image={SAMPLE_DUSK}
    linkLabel="Read more"
    linkHref="https://example.com/notes"
  />
);

export const examples = defineExamples<TopNavMegaMenuProps>({
  name: 'TopNavMegaMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Compact form on a phone: a window narrower than 768 dp or shorter than 500 dp opens a bottom sheet with the items in one column and the featured content below (core’s mobile drawer layout); the full-width hover panel is drawn only on wider windows.',
    },
    {
      kind: 'platform',
      text: 'Opens on a press: touch screens send no hover. Hover opening (delay / hideDelay) follows React Native pointer events and was not observed on a device.',
    },
    {
      kind: 'missing',
      text: 'The wide panel spans the TopNav bar only inside a LayerProvider (measured when it opens, not re-measured on scroll or rotation); without one it opens below the trigger in one column.',
    },
    {
      kind: 'platform',
      text: 'No controlled open prop (core has none): the doc site cannot show the panel open without a press, so there is no open state.',
    },
    {
      kind: 'missing',
      text: 'No initial screen-reader focus is moved into the panel (focus returns to the trigger on close); no arrow-key navigation between items.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Products mega menu in a TopNav',
      props: {label: 'Products', items: ITEMS, featured: FEATURED},
      source: [
        '<TopNav',
        '  heading={<TopNavHeading heading="Acme" />}',
        '>',
        '  <TopNavMegaMenu',
        '    label="Products"',
        '    items={',
        '      <>',
        '        <TopNavMegaMenuItem',
        '          title="Analytics"',
        '          description="Usage metrics and trends"',
        '          icon="info"',
        '          href="https://example.com/analytics"',
        '        />',
        '        <TopNavMegaMenuItem',
        '          title="Automation"',
        '          description="Workflows and rules"',
        '          icon="wrench"',
        '          href="https://example.com/automation"',
        '        />',
        '        <TopNavMegaMenuItem',
        '          title="Search"',
        '          description="Find anything"',
        '          icon="search"',
        '          href="https://example.com/search"',
        '        />',
        '        <TopNavMegaMenuItem',
        '          title="Billing"',
        '          icon="calendar"',
        '          href="https://example.com/billing"',
        '        />',
        '      </>',
        '    }',
        '    featured={',
        '      <TopNavMegaMenuFeaturedCard',
        '        title="New in Analytics"',
        '        description="Cohort comparison"',
        '        image={SAMPLE_DUSK}',
        '        linkLabel="Read more"',
        '        linkHref="https://example.com/notes"',
        '      />',
        '    }',
        '  />',
        '</TopNav>',
      ].join('\n'),
      render: props => (
        <InTopNav>
          <TopNavMegaMenu label="Products" {...props} />
        </InTopNav>
      ),
    },
    {
      id: 'items-only',
      title: 'Items without featured content',
      props: {label: 'Solutions', items: ITEMS, onOpenChange: () => undefined},
      source: [
        '<TopNav',
        '  heading={<TopNavHeading heading="Acme" />}',
        '>',
        '  <TopNavMegaMenu',
        '    label="Solutions"',
        '    items={',
        '      <>',
        '        <TopNavMegaMenuItem',
        '          title="Analytics"',
        '          description="Usage metrics and trends"',
        '          icon="info"',
        '          href="https://example.com/analytics"',
        '        />',
        '        <TopNavMegaMenuItem',
        '          title="Automation"',
        '          description="Workflows and rules"',
        '          icon="wrench"',
        '          href="https://example.com/automation"',
        '        />',
        '        <TopNavMegaMenuItem',
        '          title="Search"',
        '          description="Find anything"',
        '          icon="search"',
        '          href="https://example.com/search"',
        '        />',
        '        <TopNavMegaMenuItem',
        '          title="Billing"',
        '          icon="calendar"',
        '          href="https://example.com/billing"',
        '        />',
        '      </>',
        '    }',
        '    onOpenChange={() => …}',
        '  />',
        '</TopNav>',
      ].join('\n'),
      render: props => (
        <InTopNav>
          <TopNavMegaMenu label="Solutions" {...props} />
        </InTopNav>
      ),
    },
  ],
  stories: [
    {
      id: 'long-label',
      label: 'Long trigger label',
      props: {label: 'Products and services for enterprise teams'},
    },
    {
      id: 'long-word-label',
      label: 'Long unbroken trigger label',
      props: {label: 'enterprise-products.example.com'},
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {
        label: '产品',
        items: (
          <>
            <TopNavMegaMenuItem
              title="分析"
              description="使用指标和趋势"
              icon="info"
              href="https://example.com/analytics"
            />
            <TopNavMegaMenuItem
              title="自动化"
              description="工作流和规则"
              icon="wrench"
              href="https://example.com/automation"
            />
          </>
        ),
      },
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {
        label: 'المنتجات',
        items: (
          <>
            <TopNavMegaMenuItem
              title="التحليلات"
              description="مرحبا بالعالم"
              icon="info"
              href="https://example.com/analytics"
            />
            <TopNavMegaMenuItem
              title="الأتمتة"
              description="سير العمل والقواعد"
              icon="wrench"
              href="https://example.com/automation"
            />
          </>
        ),
      },
    },
    {
      id: 'featured-only',
      label: 'Featured content only',
      render: () => (
        <InTopNav>
          <TopNavMegaMenu label="News" featured={FEATURED} />
        </InTopNav>
      ),
    },
    {
      id: 'one-item',
      label: 'A single item',
      props: {
        items: (
          <TopNavMegaMenuItem
            title="Analytics"
            description="Usage metrics and trends"
            icon="info"
            href="https://example.com/analytics"
          />
        ),
      },
    },
    {
      id: 'titles-only',
      label: 'Items with titles only',
      props: {
        items: (
          <>
            <TopNavMegaMenuItem
              title="Analytics"
              href="https://example.com/analytics"
            />
            <TopNavMegaMenuItem
              title="Automation"
              href="https://example.com/automation"
            />
            <TopNavMegaMenuItem
              title="Billing"
              href="https://example.com/billing"
            />
          </>
        ),
      },
    },
    {
      id: 'long-items',
      label: 'Long item titles and descriptions',
      props: {
        items: (
          <>
            <TopNavMegaMenuItem
              title="Analytics for product, marketing and sales teams"
              description="Usage metrics, retention cohorts, funnels and trends for every product surface you ship, refreshed hourly"
              icon="info"
              href="https://example.com/analytics"
            />
            <TopNavMegaMenuItem
              title="Automation"
              description="https://example.com/automation/workflows/rules/triggers/schedules"
              icon="wrench"
              href="https://example.com/automation"
            />
          </>
        ),
      },
    },
    {
      id: 'many-items',
      label: 'Twenty items',
      props: {
        items: (
          <>
            {TWENTY.map(title => (
              <TopNavMegaMenuItem
                key={title}
                title={title}
                description={`${title} for your team`}
                href={`https://example.com/${title.toLowerCase()}`}
              />
            ))}
          </>
        ),
      },
    },
    {
      id: 'long-featured',
      label: 'Long featured card text, no image',
      props: {
        featured: (
          <TopNavMegaMenuFeaturedCard
            title="New in Analytics: cohort comparison across every product surface"
            description="Compare retention between any two cohorts, break them down by country, platform and plan, and share the result with your team in one link"
            linkLabel="Read the release notes"
            linkHref="https://example.com/notes"
          />
        ),
      },
    },
  ],
});
