// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Grid} from '../Grid/Grid';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import type {IconName} from '../icons';
import {SampleFrame} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {ClickableCard, type ClickableCardProps} from './ClickableCard';
import {CLICKABLE_CARD_CONTRACT} from './ClickableCard.contract';

// The manifest's demo content uses web playground element names (dropped by seed), so the default draws this stand-in.
// Its words inherit the card's colour, so the disabled card draws them in the disabled ink.
const product = (
  <VStack gap={1}>
    <Heading level={3} color="inherit">
      Wireless Headphones
    </Heading>
    <Text color="inherit">Noise-cancelling, 30-hour battery.</Text>
  </VStack>
);
/** Short destinations with an icon each, so two columns stay readable at large text. */
const DESTINATIONS: ReadonlyArray<{name: string; icon: IconName}> = [
  {name: 'Inbox', icon: 'bell'},
  {name: 'People', icon: 'person'},
  {name: 'Saved', icon: 'bookmark'},
  {name: 'Home', icon: 'home'},
];

export const examples = defineExamples<ClickableCardProps>({
  name: 'ClickableCard',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'press feedback follows core’s touch press model for cards (useRowPressFeedback: 150 ms onset, a flash for a quick tap, a fade over motion.medium; Android ripple); in light mode `color.overlayPressed` reads lighter than UIKit’s list highlight, and the feel is unverified on a device',
    },
    {
      kind: 'missing',
      text: 'a screen reader reads the card as one element named by label; press controls nested inside take their own touches but are not separate screen-reader elements or card actions',
    },
    {
      kind: 'missing',
      text: 'disabled content is not dimmed (no opacity): only children that inherit the owner colour draw in the disabled ink',
    },
    {
      kind: 'missing',
      text: 'padding defaults to spacing step 4 under every theme (no theme card-padding token); width, height and maxWidth are web-only; target is web-only (the href opens through the app’s opener)',
    },
  ],
  nativeAdditions: ['long press'],
  platforms: ['ios', 'android'],
  grid: ['variant', 'elevation'],
  examples: [
    {
      id: 'default',
      title: 'Card that opens a product page',
      props: seed<ClickableCardProps>('ClickableCard', CLICKABLE_CARD_CONTRACT),
      source: [
        '<ClickableCard',
        '  label="View product details"',
        '  href="#"',
        '  padding={4}',
        '>',
        '  <VStack gap={1}>',
        '    <Heading level={3} color="inherit">',
        '      Wireless Headphones',
        '    </Heading>',
        '    <Text color="inherit">Noise-cancelling, 30-hour battery.</Text>',
        '  </VStack>',
        '</ClickableCard>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <ClickableCard label="View product details" {...props}>
            {props.children ?? product}
          </ClickableCard>
        </SampleFrame>
      ),
    },
    {
      id: 'action',
      title: 'Card with a press action and a nested button',
      description:
        'Each press of the card runs onClick (here it toggles the elevation); the nested button takes its own press.',
      props: {label: 'Team standup notes'},
      source: [
        '<ClickableCard',
        '  label="Team standup notes"',
        '  elevation="low"',
        '  onClick={() => …}',
        '>',
        '  <VStack gap={2}>',
        '    <Heading level={3}>Team standup notes</Heading>',
        '    <Text color="secondary">Updated 2 hours ago</Text>',
        '    <HStack>',
        '      <Button label="Share" variant="secondary" size="sm" />',
        '    </HStack>',
        '  </VStack>',
        '</ClickableCard>',
      ].join('\n'),
      render: (props, state) => {
        const [elevation = 'low', setElevation] = state.useValue(
          'elevation',
          'low',
        );
        return (
          <SampleFrame>
            <ClickableCard
              label="Team standup notes"
              {...props}
              elevation={elevation}
              onClick={() =>
                setElevation(elevation === 'low' ? 'high' : 'low')
              }>
              <VStack gap={2}>
                <Heading level={3}>Team standup notes</Heading>
                <Text color="secondary">Updated 2 hours ago</Text>
                <HStack>
                  <Button label="Share" variant="secondary" size="sm" />
                </HStack>
              </VStack>
            </ClickableCard>
          </SampleFrame>
        );
      },
    },
    {
      id: 'long-press',
      title: 'Long press',
      description:
        'A tap raises the card; a 500 ms hold runs onLongPress (mutes it) instead.',
      props: {label: 'Kind of Blue'},
      source: [
        '<ClickableCard',
        '  label="Kind of Blue"',
        '  elevation="low"',
        '  variant="default"',
        '  onClick={() => …}',
        '  onLongPress={() => …}',
        '>',
        '  <VStack gap={1}>',
        '    <Heading level={3}>Kind of Blue</Heading>',
        '    <Text color="secondary">Miles Davis · 1959</Text>',
        '  </VStack>',
        '</ClickableCard>',
      ].join('\n'),
      render: (props, state) => {
        const [elevation = 'low', setElevation] = state.useValue(
          'elevation',
          'low',
        );
        const [variant = 'default', setVariant] = state.useValue(
          'variant',
          'default',
        );
        return (
          <SampleFrame>
            <ClickableCard
              label="Kind of Blue"
              {...props}
              elevation={elevation}
              variant={variant}
              onClick={() => setElevation(elevation === 'low' ? 'high' : 'low')}
              onLongPress={() =>
                setVariant(variant === 'default' ? 'muted' : 'default')
              }>
              <VStack gap={1}>
                <Heading level={3}>Kind of Blue</Heading>
                <Text color="secondary">Miles Davis · 1959</Text>
              </VStack>
            </ClickableCard>
          </SampleFrame>
        );
      },
    },
    {
      id: 'grid',
      title: 'Navigation grid',
      props: {},
      source: [
        '<Grid',
        '  columns={2}',
        '  gap={3}',
        '>',
        '  <ClickableCard',
        '    padding={3}',
        '    label="Inbox"',
        '    href="https://example.com/inbox"',
        '  >',
        '    <VStack gap={2}>',
        '      <Icon icon="bell" color="secondary" />',
        '      <Text weight="semibold">Inbox</Text>',
        '    </VStack>',
        '  </ClickableCard>',
        '  <ClickableCard',
        '    padding={3}',
        '    label="People"',
        '    href="https://example.com/people"',
        '  >',
        '    <VStack gap={2}>',
        '      <Icon icon="person" color="secondary" />',
        '      <Text weight="semibold">People</Text>',
        '    </VStack>',
        '  </ClickableCard>',
        '  <ClickableCard',
        '    padding={3}',
        '    label="Saved"',
        '    href="https://example.com/saved"',
        '  >',
        '    <VStack gap={2}>',
        '      <Icon icon="bookmark" color="secondary" />',
        '      <Text weight="semibold">Saved</Text>',
        '    </VStack>',
        '  </ClickableCard>',
        '  <ClickableCard',
        '    padding={3}',
        '    label="Home"',
        '    href="https://example.com/home"',
        '  >',
        '    <VStack gap={2}>',
        '      <Icon icon="home" color="secondary" />',
        '      <Text weight="semibold">Home</Text>',
        '    </VStack>',
        '  </ClickableCard>',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid columns={2} gap={3}>
            {DESTINATIONS.map(({name, icon}) => (
              <ClickableCard
                key={name}
                padding={3}
                {...props}
                label={name}
                href={`https://example.com/${name.toLowerCase()}`}>
                <VStack gap={2}>
                  <Icon icon={icon} color="secondary" />
                  <Text weight="semibold">{name}</Text>
                </VStack>
              </ClickableCard>
            ))}
          </Grid>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'no-padding', label: 'No padding', props: {padding: 0}},
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'disabled-elevated',
      label: 'Disabled, high elevation, blue',
      props: {isDisabled: true, elevation: 'high', variant: 'blue'},
    },
    {
      id: 'transparent-disabled',
      label: 'Transparent, disabled',
      props: {variant: 'transparent', isDisabled: true},
    },
    {
      id: 'press-action',
      label: 'Press action instead of a link',
      render: () => (
        <SampleFrame>
          <ClickableCard label="View product details" onClick={() => undefined}>
            {product}
          </ClickableCard>
        </SampleFrame>
      ),
    },
    {
      id: 'long-content',
      label: 'Long title and description',
      props: {
        label:
          'View details for the Wireless Noise-Cancelling Over-Ear Headphones with a 30-hour battery and fast charging',
        children: (
          <VStack gap={1}>
            <Heading level={3} color="inherit">
              Wireless Noise-Cancelling Over-Ear Headphones with a 30-Hour
              Battery and Fast Charging
            </Heading>
            <Text color="inherit">
              Adaptive noise cancelling, a transparency mode for conversations,
              multipoint pairing with two devices at once and a fold-flat case
              that fits in a coat pocket.
            </Text>
          </VStack>
        ),
      },
    },
    {
      id: 'long-url',
      label: 'A long unbroken URL in the content',
      props: {
        label: 'Open the shared report',
        children: (
          <Text color="inherit">
            https://example.com/reports/2026/q3/revenue-and-churn-breakdown-by-region-and-customer-segment-final-v2.pdf
          </Text>
        ),
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        label: '查看产品详情',
        children: (
          <VStack gap={1}>
            <Heading level={3} color="inherit">
              无线降噪耳机
            </Heading>
            <Text color="inherit">سماعات لاسلكية مع بطارية تدوم ٣٠ ساعة</Text>
          </VStack>
        ),
      },
    },
    {
      id: 'one-word',
      label: 'One word of content',
      props: {label: 'Inbox', children: <Text color="inherit">Inbox</Text>},
    },
    {
      id: 'empty',
      label: 'No content',
      render: props => (
        <SampleFrame>
          <ClickableCard {...props} label="Empty card" />
        </SampleFrame>
      ),
    },
    {
      id: 'action-disabled',
      label: 'Press action and nested button, disabled',
      example: 'action',
      props: {isDisabled: true},
    },
    {
      id: 'long-press-disabled',
      label: 'Long press, disabled',
      example: 'long-press',
      props: {isDisabled: true},
    },
    {
      id: 'grid-disabled',
      label: 'Navigation grid, disabled',
      example: 'grid',
      props: {isDisabled: true},
    },
    {
      id: 'grid-muted',
      label: 'Navigation grid, muted and elevated',
      example: 'grid',
      props: {variant: 'muted', elevation: 'med'},
    },
    {
      id: 'many',
      label: 'Twelve cards in a grid',
      render: props => (
        <SampleFrame>
          <Grid columns={2} gap={3}>
            {Array.from({length: 12}, (_, i) => (
              <ClickableCard
                key={i}
                padding={3}
                {...props}
                label={`Project ${i + 1}`}
                href={`https://example.com/projects/${i + 1}`}>
                <Text weight="semibold">{`Project ${i + 1}`}</Text>
              </ClickableCard>
            ))}
          </Grid>
        </SampleFrame>
      ),
    },
  ],
});
