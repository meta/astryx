// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Card} from '../Card/Card';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {SampleFrame} from '../Layout/internal/samples';
import {PlaceholderArt} from '../internal/placeholderArt/PlaceholderArt';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Carousel, type CarouselProps} from './Carousel';
import {CAROUSEL_CONTRACT} from './Carousel.contract';

// Each example is one way a phone row moves, told by its layout: the next item showing at the trailing edge says the
// row continues, page dots say how far, and the snap or the free coast is felt on the first drag.

// Peeking cards: one card per view, the next peeking, snapping one per swipe, dots underneath.
const PROMOS = [
  {title: 'Free shipping', detail: 'On orders over $50'},
  {title: 'New arrivals', detail: 'Every Friday morning'},
  {title: 'Members save', detail: '10% on every order'},
  {title: 'Gift cards', detail: 'Sent the same day'},
  {title: 'Easy returns', detail: 'Free for 30 days'},
];
const promos = PROMOS.map(promo => (
  <Card key={promo.title} padding={4}>
    <VStack gap={1}>
      <Heading level={4}>{promo.title}</Heading>
      <Text type="supporting" color="secondary">
        {promo.detail}
      </Text>
    </VStack>
  </Card>
));

// Full-width pages: artwork that fills the view, one page per swipe.
const SLIDES = [
  {label: 'Coastal drive', recipe: 'horizon', tone: 'blue'},
  {label: 'City lights', recipe: 'grid', tone: 'purple'},
  {label: 'Desert bloom', recipe: 'orbs', tone: 'orange'},
  {label: 'Forest trail', recipe: 'stripes', tone: 'green'},
] as const;
const slides = SLIDES.map(entry => (
  <PlaceholderArt
    key={entry.label}
    seed={entry.label}
    ratio={16 / 9}
    recipe={entry.recipe}
    tone={entry.tone}
    radius="container"
    label={entry.label}
    alt={entry.label}
  />
));

// A shelf: album tiles, two (or more) per view and the next peeking, coasting freely with the platform's momentum.
const ALBUMS = [
  {title: 'Night Swim', artist: 'The Tides', tone: 'teal', recipe: 'orbs'},
  {title: 'Paper Planes', artist: 'Juno Park', tone: 'yellow', recipe: 'split'},
  {title: 'Low Light', artist: 'Avenue', tone: 'purple', recipe: 'horizon'},
  {title: 'Wildflowers', artist: 'Mara Lee', tone: 'pink', recipe: 'stripes'},
  {title: 'Blue Hour', artist: 'North Fork', tone: 'blue', recipe: 'grid'},
  {title: 'Ember', artist: 'Sol Rey', tone: 'red', recipe: 'orbs'},
] as const;
const albums = ALBUMS.map(album => (
  <VStack key={album.title} gap={1}>
    <PlaceholderArt
      seed={album.title}
      ratio={1}
      recipe={album.recipe}
      tone={album.tone}
      radius="element"
      alt={`${album.title}, ${album.artist}`}
    />
    <Text type="label" maxLines={1}>
      {album.title}
    </Text>
    <Text type="supporting" color="secondary" maxLines={1}>
      {album.artist}
    </Text>
  </VStack>
));

// Items at their own width: cards as wide as their words, snapping to each card's start.
const PRODUCTS = [
  'Headphones',
  'Speaker',
  'Turntable',
  'Microphone',
  'Amplifier',
  'Earbuds',
];
const products = PRODUCTS.map(name => (
  <Card key={name} padding={3}>
    <VStack gap={1}>
      <Heading level={4}>{name}</Heading>
      <Text type="supporting" color="secondary">
        In stock
      </Text>
    </VStack>
  </Card>
));

/** A slide of a title and a line, for the Storybook's edge cases. */
function slide(title: string, detail: string): React.JSX.Element {
  return (
    <Card key={title} padding={4}>
      <VStack gap={1}>
        <Heading level={4}>{title}</Heading>
        <Text type="supporting" color="secondary">
          {detail}
        </Text>
      </VStack>
    </Card>
  );
}

export const examples = defineExamples<CarouselProps>({
  name: 'Carousel',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'hasEdgeFade draws nothing: React Native has no mask, and a gradient would need the colour behind the row; the next item peeking at the trailing edge (itemWidth) is what shows the row continues',
    },
    {
      kind: 'missing',
      text: 'the region name is the strings catalog’s carousel word, not a caller’s (core’s aria-label is web-only); it is read as leading words, not a landmark',
    },
    {
      kind: 'missing',
      text: 'the imperative handle (scrollNext, scrollPrev, scrollTo, canScrollNext, canScrollPrev) is web-only (the library forwards refs only on text fields)',
    },
    {
      kind: 'missing',
      text: 'page actions (increment/decrement) sit on the scroll view, which is not an accessibility element itself, so they may not be offered; with hasPageDots the dots are the adjustable element ("Page 2 of 5"), and the Previous/Next buttons also show while a screen reader runs',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Peeking cards',
      props: {
        ...seed<CarouselProps>('Carousel', CAROUSEL_CONTRACT),
        children: promos,
        gap: 2,
        padding: 3,
        itemWidth: 'peek',
        hasSnap: true,
        hasPageDots: true,
        hasButtons: false,
      },
      source: [
        '<Carousel',
        '  gap={2}',
        '  padding={3}',
        '  itemWidth="peek"',
        '  hasSnap',
        '  hasPageDots',
        '  hasButtons={false}',
        '>',
        '  <Card padding={4}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Free shipping</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        On orders over $50',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={4}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>New arrivals</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        Every Friday morning',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={4}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Members save</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        10% on every order',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={4}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Gift cards</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        Sent the same day',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={4}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Easy returns</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        Free for 30 days',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '</Carousel>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Carousel {...props}>{props.children ?? promos}</Carousel>
        </SampleFrame>
      ),
    },
    {
      id: 'pages',
      title: 'Full-width pages',
      props: {
        padding: 3,
        itemWidth: 'page',
        hasPageDots: true,
        hasButtons: false,
      },
      source: [
        '<Carousel',
        '  padding={3}',
        '  itemWidth="page"',
        '  hasPageDots',
        '  hasButtons={false}',
        '>',
        '  <PlaceholderArt',
        '    seed="Coastal drive"',
        '    ratio={16 / 9}',
        '    recipe="horizon"',
        '    tone="blue"',
        '    radius="container"',
        '    label="Coastal drive"',
        '    alt="Coastal drive"',
        '  />',
        '  <PlaceholderArt',
        '    seed="City lights"',
        '    ratio={16 / 9}',
        '    recipe="grid"',
        '    tone="purple"',
        '    radius="container"',
        '    label="City lights"',
        '    alt="City lights"',
        '  />',
        '  <PlaceholderArt',
        '    seed="Desert bloom"',
        '    ratio={16 / 9}',
        '    recipe="orbs"',
        '    tone="orange"',
        '    radius="container"',
        '    label="Desert bloom"',
        '    alt="Desert bloom"',
        '  />',
        '  <PlaceholderArt',
        '    seed="Forest trail"',
        '    ratio={16 / 9}',
        '    recipe="stripes"',
        '    tone="green"',
        '    radius="container"',
        '    label="Forest trail"',
        '    alt="Forest trail"',
        '  />',
        '</Carousel>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Carousel {...props}>{slides}</Carousel>
        </SampleFrame>
      ),
    },
    {
      id: 'shelf',
      title: 'Free-scrolling shelf',
      props: {gap: 3, padding: 3, itemWidth: 'shelf', hasButtons: false},
      source: [
        '<Carousel',
        '  gap={3}',
        '  padding={3}',
        '  itemWidth="shelf"',
        '  hasButtons={false}',
        '>',
        '  <VStack gap={1}>',
        '    <PlaceholderArt',
        '      seed="Night Swim"',
        '      ratio={1}',
        '      recipe="orbs"',
        '      tone="teal"',
        '      radius="element"',
        '      alt="Night Swim, The Tides"',
        '    />',
        '    <Text type="label" maxLines={1}>Night Swim</Text>',
        '    <Text type="supporting" color="secondary" maxLines={1}>',
        '      The Tides',
        '    </Text>',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <PlaceholderArt',
        '      seed="Paper Planes"',
        '      ratio={1}',
        '      recipe="split"',
        '      tone="yellow"',
        '      radius="element"',
        '      alt="Paper Planes, Juno Park"',
        '    />',
        '    <Text type="label" maxLines={1}>Paper Planes</Text>',
        '    <Text type="supporting" color="secondary" maxLines={1}>',
        '      Juno Park',
        '    </Text>',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <PlaceholderArt',
        '      seed="Low Light"',
        '      ratio={1}',
        '      recipe="horizon"',
        '      tone="purple"',
        '      radius="element"',
        '      alt="Low Light, Avenue"',
        '    />',
        '    <Text type="label" maxLines={1}>Low Light</Text>',
        '    <Text type="supporting" color="secondary" maxLines={1}>',
        '      Avenue',
        '    </Text>',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <PlaceholderArt',
        '      seed="Wildflowers"',
        '      ratio={1}',
        '      recipe="stripes"',
        '      tone="pink"',
        '      radius="element"',
        '      alt="Wildflowers, Mara Lee"',
        '    />',
        '    <Text type="label" maxLines={1}>Wildflowers</Text>',
        '    <Text type="supporting" color="secondary" maxLines={1}>',
        '      Mara Lee',
        '    </Text>',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <PlaceholderArt',
        '      seed="Blue Hour"',
        '      ratio={1}',
        '      recipe="grid"',
        '      tone="blue"',
        '      radius="element"',
        '      alt="Blue Hour, North Fork"',
        '    />',
        '    <Text type="label" maxLines={1}>Blue Hour</Text>',
        '    <Text type="supporting" color="secondary" maxLines={1}>',
        '      North Fork',
        '    </Text>',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <PlaceholderArt',
        '      seed="Ember"',
        '      ratio={1}',
        '      recipe="orbs"',
        '      tone="red"',
        '      radius="element"',
        '      alt="Ember, Sol Rey"',
        '    />',
        '    <Text type="label" maxLines={1}>Ember</Text>',
        '    <Text type="supporting" color="secondary" maxLines={1}>',
        '      Sol Rey',
        '    </Text>',
        '  </VStack>',
        '</Carousel>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Carousel {...props}>{albums}</Carousel>
        </SampleFrame>
      ),
    },
    {
      id: 'product-row',
      title: 'Items at their own width',
      props: {gap: 2, padding: 3, hasSnap: true},
      source: [
        '<Carousel',
        '  gap={2}',
        '  padding={3}',
        '  hasSnap',
        '>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Headphones</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        In stock',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Speaker</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        In stock',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Turntable</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        In stock',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Microphone</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        In stock',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Amplifier</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        In stock',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Earbuds</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        In stock',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '</Carousel>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Carousel {...props}>{products}</Carousel>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'with-buttons',
      label: 'Peeking cards with buttons',
      props: {hasButtons: true},
    },
    {
      id: 'product-row-free',
      label: 'Items at their own width, no snapping',
      example: 'product-row',
      props: {hasSnap: false},
    },
    {
      id: 'product-row-loop',
      label: 'Items at their own width, looping',
      example: 'product-row',
      props: {hasLoop: true},
    },
    {
      id: 'product-row-no-edge-fade',
      label: 'Items at their own width, no edge fade',
      example: 'product-row',
      props: {hasEdgeFade: false},
    },
    {id: 'single-slide', label: 'One slide', props: {children: promos[0]}},
    {id: 'no-slides', label: 'No slides', props: {children: []}},
    {
      id: 'fits-without-scrolling',
      label: 'Slides that fit without scrolling',
      props: {
        itemWidth: 'auto',
        hasPageDots: false,
        children: [slide('Sale', 'Today'), slide('New', 'Friday')],
      },
    },
    {
      id: 'many-slides',
      label: 'Twenty-four slides',
      props: {
        children: Array.from({length: 24}, (_, index) =>
          slide(`Item ${index + 1}`, 'In stock'),
        ),
      },
    },
    {
      id: 'long-text',
      label: 'Slides with long text',
      props: {
        children: [
          slide(
            'Free shipping on every order over fifty dollars, all year long',
            'Applies to standard delivery in the continental United States only',
          ),
          slide(
            'Members save ten percent on everything they buy in the app',
            'Sign in before you check out to see the member price',
          ),
        ],
      },
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken long word in a slide',
      props: {
        children: [
          slide('SUMMER2026-FREESHIPPING-MEMBERS-ONLY-CODE', 'Promo code'),
          ...promos,
        ],
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {
        children: [
          slide('免费送货', '订单满 50 美元'),
          slide('وصل حديثا', 'كل يوم جمعة'),
          slide('李小龍', '会员专享'),
        ],
      },
    },
    {id: 'no-gap', label: 'No gap', example: 'product-row', props: {gap: 0}},
    {
      id: 'largest-gap-padding',
      label: 'Largest gap and padding',
      example: 'product-row',
      props: {gap: 4, padding: 10},
    },
    {
      id: 'loop-snap-no-buttons',
      label: 'Looping, snapping, no buttons',
      example: 'product-row',
      props: {hasLoop: true, hasSnap: true, hasButtons: false},
    },
  ],
});
