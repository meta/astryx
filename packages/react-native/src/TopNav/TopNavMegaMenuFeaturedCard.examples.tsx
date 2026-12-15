// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {SAMPLE_SKY} from '../Lightbox/internal/sampleMedia';
import {Text} from '../Text/Text';
import {
  TopNavMegaMenuFeaturedCard,
  type TopNavMegaMenuFeaturedCardProps,
} from './TopNavMegaMenuFeaturedCard';
import {useTopNavMegaMenuFeaturedCardStyles} from './TopNavMegaMenuFeaturedCard.styles';

function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useTopNavMegaMenuFeaturedCardStyles();
  return <View style={s.sample.frame}>{children}</View>;
}

export const examples = defineExamples<TopNavMegaMenuFeaturedCardProps>({
  name: 'TopNavMegaMenuFeaturedCard',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Featured release',
      description:
        'The image is an offline sample; without imageAlt it is decorative.',
      props: {
        title: 'New in Analytics',
        description: 'Funnels now compare cohorts side by side.',
        image: SAMPLE_SKY,
        linkLabel: 'Read the release notes',
        linkHref: 'https://example.com/notes',
      },
      source: [
        '<TopNavMegaMenuFeaturedCard',
        '  title="New in Analytics"',
        '  description="Funnels now compare cohorts side by side."',
        '  image={SAMPLE_SKY}',
        '  linkLabel="Read the release notes"',
        '  linkHref="https://example.com/notes"',
        '/>',
      ].join('\n'),
      render: props => (
        <Frame>
          <TopNavMegaMenuFeaturedCard title="New in Analytics" {...props} />
        </Frame>
      ),
    },
    {
      id: 'no-image',
      title: 'Words only, with custom content',
      props: {
        title: 'Webinar',
        description: 'Thursday at 10:00',
        children: <Text type="supporting">Seats are limited.</Text>,
      },
      render: props => (
        <Frame>
          <TopNavMegaMenuFeaturedCard title="Webinar" {...props} />
        </Frame>
      ),
    },
    {
      id: 'informative-image',
      title: 'An image that carries information',
      props: {
        title: 'Uptime this month',
        image: SAMPLE_SKY,
        imageAlt: 'Uptime chart: no incidents this month',
      },
      source: [
        '<TopNavMegaMenuFeaturedCard',
        '  title="Uptime this month"',
        '  image={SAMPLE_SKY}',
        '  imageAlt="Uptime chart: no incidents this month"',
        '/>',
      ].join('\n'),
      render: props => (
        <Frame>
          <TopNavMegaMenuFeaturedCard title="Uptime this month" {...props} />
        </Frame>
      ),
    },
  ],
  stories: [
    {
      id: 'title-only',
      label: 'Title only',
      render: () => (
        <Frame>
          <TopNavMegaMenuFeaturedCard title="New in Analytics" />
        </Frame>
      ),
    },
    {
      id: 'no-link',
      label: 'Image and words, no link',
      render: () => (
        <Frame>
          <TopNavMegaMenuFeaturedCard
            title="New in Analytics"
            description="Funnels now compare cohorts side by side."
            image={SAMPLE_SKY}
          />
        </Frame>
      ),
    },
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        title:
          'New in Analytics: cohort comparison across every product surface and region',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Compare retention between any two cohorts, break them down by country, platform and plan, and share the result with your team in a single link that stays up to date.',
      },
    },
    {
      id: 'long-link',
      label: 'Long link label',
      props: {
        linkLabel:
          'Read the full release notes and migration guide for this version',
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken word',
      props: {title: 'analytics.example.com/releases/cohort-comparison'},
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {
        title: '分析新功能',
        description: '漏斗现在可以并排比较用户群组。',
        linkLabel: '阅读发布说明',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {
        title: 'مرحبا بالعالم',
        description: 'يمكن الآن مقارنة المجموعات جنبًا إلى جنب.',
        linkLabel: 'اقرأ ملاحظات الإصدار',
      },
    },
    {
      id: 'everything',
      label: 'Image, words, link and custom content',
      props: {
        children: (
          <Text type="supporting">
            Available on every plan from 1 December.
          </Text>
        ),
        imageAlt: 'Funnel chart comparing two cohorts',
      },
    },
  ],
});
