// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {withoutProps} from '../examples/stories';
import {seed} from '../examples/seed';
import {Grid} from '../Grid/Grid';
import {Heading} from '../Heading/Heading';
import {SampleFrame} from '../Layout/internal/samples';
import {Layout} from '../Layout/Layout';
import {LayoutContent} from '../Layout/LayoutContent';
import {LayoutFooter} from '../Layout/LayoutFooter';
import {LayoutHeader} from '../Layout/LayoutHeader';
import {Button} from '../Button/Button';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Card, type CardProps} from './Card';
import {CARD_CONTRACT} from './Card.contract';

const payouts = [
  {
    label: 'Weekly payout',
    amount: '$1,240',
    note: 'Sent to the checking account ending 4821 on Monday',
    id: 'po_1Q8ZK4X7M2N5P3R6T9V1W4YB',
  },
  {
    label: 'Card refund',
    amount: '-$86',
    note: 'Returned to the card used for order 10482',
    id: 're_3NfK9Lm2Qx7Vb4Tz8Rw1Hy6C',
  },
];

export const examples = defineExamples<CardProps>({
  name: 'Card',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'padding defaults to spacing step 4 under every theme: the RN token set has no theme card-padding token (core: the theme’s card padding)',
    },
    {
      kind: 'missing',
      text: 'width, height, maxWidth and minHeight are web-only (CSS lengths); a card takes the size of its track or parent',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant', 'elevation'],
  examples: [
    {
      id: 'default',
      title: 'Card',
      props: seed<CardProps>('Card', CARD_CONTRACT),
      render: props => (
        <SampleFrame>
          <Card {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'phone-row-long-ids',
      title: 'Cards sharing a row on a phone, with long content',
      description:
        'Titles and notes wrap between words; the long reference ID stays on one line.',
      props: {},
      source: [
        '<Grid',
        '  columns={2}',
        '  gap={3}',
        '>',
        '  <Card>',
        '    <VStack gap={1}>',
        '      <Heading level={3}>Weekly payout</Heading>',
        '      <Text hasTabularNumbers>$1,240</Text>',
        '      <Text type="supporting">',
        '        Sent to the checking account ending 4821 on Monday',
        '      </Text>',
        '      <Text type="supporting" maxLines={1}>',
        '        po_1Q8ZK4X7M2N5P3R6T9V1W4YB',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card>',
        '    <VStack gap={1}>',
        '      <Heading level={3}>Card refund</Heading>',
        '      <Text hasTabularNumbers>-$86</Text>',
        '      <Text type="supporting">',
        '        Returned to the card used for order 10482',
        '      </Text>',
        '      <Text type="supporting" maxLines={1}>',
        '        re_3NfK9Lm2Qx7Vb4Tz8Rw1Hy6C',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid columns={2} gap={3}>
            {payouts.map(payout => (
              <Card key={payout.id} {...props}>
                <VStack gap={1}>
                  <Heading level={3}>{payout.label}</Heading>
                  <Text hasTabularNumbers>{payout.amount}</Text>
                  <Text type="supporting">{payout.note}</Text>
                  <Text type="supporting" maxLines={1}>
                    {payout.id}
                  </Text>
                </VStack>
              </Card>
            ))}
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'with-layout',
      title: 'A card with a structured header, content and footer',
      description:
        'A Layout inside a card takes the card padding for its regions.',
      props: {padding: 3, elevation: 'low'},
      source: [
        '<Card',
        '  padding={3}',
        '  elevation="low"',
        '>',
        '  <Layout',
        '    height="auto"',
        '    header={',
        '      <LayoutHeader hasDivider>',
        '        <Heading level={3}>Weekly report</Heading>',
        '      </LayoutHeader>',
        '    }',
        '    content={',
        '      <LayoutContent isScrollable={false}>',
        '        <Text>Active users rose 4% on last week.</Text>',
        '      </LayoutContent>',
        '    }',
        '    footer={',
        '      <LayoutFooter>',
        '        <Button label="Open report" variant="secondary" />',
        '      </LayoutFooter>',
        '    }',
        '  />',
        '</Card>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Card {...props}>
            <Layout
              height="auto"
              header={
                <LayoutHeader hasDivider>
                  <Heading level={3}>Weekly report</Heading>
                </LayoutHeader>
              }
              content={
                <LayoutContent isScrollable={false}>
                  <Text>Active users rose 4% on last week.</Text>
                </LayoutContent>
              }
              footer={
                <LayoutFooter>
                  <Button label="Open report" variant="secondary" />
                </LayoutFooter>
              }
            />
          </Card>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'padding-0', label: 'No padding', props: {padding: 0}},
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'empty',
      label: 'Empty card',
      render: props => (
        <SampleFrame>
          <Card {...withoutProps(props, 'children')} />
        </SampleFrame>
      ),
    },
    {
      id: 'long-text',
      label: 'Long title and paragraph',
      render: props => (
        <SampleFrame>
          <Card {...props}>
            <VStack gap={1}>
              <Heading level={3}>
                Your workspace is close to its storage limit and new uploads
                will pause soon
              </Heading>
              <Text>
                Delete files you no longer need, empty the trash, or ask an
                admin to add storage. Uploads already in progress finish
                normally, and nothing you have stored is removed when the limit
                is reached.
              </Text>
            </VStack>
          </Card>
        </SampleFrame>
      ),
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken URL',
      render: props => (
        <SampleFrame>
          <Card {...props}>
            <Text>
              https://docs.example.com/guides/accessibility/screen-readers/announcing-asynchronous-results-without-moving-focus
            </Text>
          </Card>
        </SampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      render: props => (
        <SampleFrame>
          <Card {...props}>
            <VStack gap={1}>
              <Heading level={3}>每周报告</Heading>
              <Text>
                مرحبا بالعالم — ارتفع عدد المستخدمين النشطين بنسبة 4٪.
              </Text>
            </VStack>
          </Card>
        </SampleFrame>
      ),
    },
    {
      id: 'many-rows',
      label: 'Twenty rows',
      render: props => (
        <SampleFrame>
          <Card {...props}>
            <VStack gap={1}>
              {Array.from({length: 20}, (_, index) => (
                <Text
                  key={
                    index
                  }>{`Invoice ${index + 1} · $${(index + 1) * 120}`}</Text>
              ))}
            </VStack>
          </Card>
        </SampleFrame>
      ),
    },
    {
      id: 'nested',
      label: 'A card inside a card',
      props: {variant: 'muted'},
      render: props => (
        <SampleFrame>
          <Card {...props}>
            <VStack gap={2}>
              <Heading level={3}>Team</Heading>
              <Card elevation="low">
                <Text>Card inside a muted card.</Text>
              </Card>
            </VStack>
          </Card>
        </SampleFrame>
      ),
    },
    {
      id: 'transparent-high',
      label: 'Transparent with high elevation',
      props: {variant: 'transparent', elevation: 'high'},
    },
    {
      id: 'colour-elevated',
      label: 'Colour with medium elevation',
      props: {variant: 'purple', elevation: 'med'},
    },
  ],
});
