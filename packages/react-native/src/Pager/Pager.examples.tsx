// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Card} from '../Card/Card';
import {defineExamples} from '../examples/defineExamples';
import type {ExampleState} from '../examples/types';
import {Heading} from '../Heading/Heading';
import {PlaceholderArt} from '../internal/placeholderArt/PlaceholderArt';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {PageDots} from './PageDots';
import {Pager, type PagerProps} from './Pager';
import {usePagerSampleStyles} from './Pager.styles';

const PHOTOS = ['harbour', 'market', 'ridge', 'night'] as const;

function PagedPhotos({
  props,
  state,
}: {
  props: Partial<PagerProps>;
  state: ExampleState<PagerProps>;
}) {
  const [page = 1, setPage] = state.useValue('page', props.page ?? 1);
  return (
    <VStack gap={2}>
      <Pager {...props} page={page} onPageChange={setPage} label="Photos">
        {PHOTOS.map(seed => (
          <PlaceholderArt key={seed} seed={seed} ratio={4 / 5} />
        ))}
      </Pager>
      <PageDots
        page={page}
        totalPages={PHOTOS.length}
        onChange={setPage}
        label="Photos"
      />
    </VStack>
  );
}

/** A frame of bounded height (a viewer screen in an app); the example sets it in a Card, which the stage gives its full width. */
/** A bounded frame of pages with the given words (the stories' pages). */
function WordPages({
  props,
  words,
}: {
  props: Partial<PagerProps>;
  words: readonly string[];
}): React.JSX.Element {
  return (
    <Card padding={0}>
      <Bounded>
        <Pager label="Pages" {...props}>
          {words.map((word, index) => (
            <Card key={`${index}-${word}`} padding={4}>
              <Text>{word}</Text>
            </Card>
          ))}
        </Pager>
      </Bounded>
    </Card>
  );
}

function Bounded({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = usePagerSampleStyles();
  return <View style={s.frame}>{children}</View>;
}

export const examples = defineExamples<PagerProps>({
  name: 'Pager',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core and lab have no paged container; the contract is this library’s own, not a core contract.',
    },
    {
      kind: 'missing',
      text: 'Horizontal only: no vertical pager, no looping, no peeking neighbour pages, no page gap.',
    },
    {
      kind: 'missing',
      text: 'Every page is mounted (no windowing); long pagers should render light pages.',
    },
    {
      kind: 'missing',
      text: 'Under RTL it converts React Native’s offset, which counts from the content’s left edge on iOS and Android, to the start edge (from React Native’s sources, unverified on a device), as the library’s other horizontal scrollers do.',
    },
    {
      kind: 'missing',
      text: 'No live progress: onPageChange fires once the scroller settles on a page; there is no fractional position for an indicator that follows the finger.',
    },
    {
      kind: 'missing',
      text: 'The screen-reader page control is a separate 1 × 1 element before the pages; what VoiceOver or TalkBack say for it is not measured.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Paged photos with dots',
      description:
        'A Pager and a PageDots share one page value; a swipe, a tap beside the dots or a screen reader’s adjust moves both.',
      props: {},
      source: [
        'const [page, setPage] = useState(1);',
        '<VStack gap={2}>',
        '  <Pager page={page} onPageChange={setPage} label="Photos">',
        '    <PlaceholderArt seed="harbour" ratio={4 / 5} />',
        '    {/* …three more pages */}',
        '  </Pager>',
        '  <PageDots page={page} totalPages={4} onChange={setPage} label="Photos" />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => <PagedPhotos props={props} state={state} />,
    },
    {
      id: 'fill',
      title: 'Pages fill the frame',
      description: 'In a frame with a height, every page takes that height.',
      props: {},
      source: [
        '<Pager label="Open files">',
        '  <PlaceholderArt seed="brief" />',
        '  <PlaceholderArt seed="budget" />',
        '  <PlaceholderArt seed="notes" />',
        '</Pager>',
      ].join('\n'),
      render: props => (
        <Card padding={0}>
          <Bounded>
            <Pager {...props} label="Open files">
              {['brief', 'budget', 'notes'].map(seed => (
                <PlaceholderArt key={seed} seed={seed} />
              ))}
            </Pager>
          </Bounded>
        </Card>
      ),
    },
    {
      id: 'uncontrolled',
      title: 'Uncontrolled, starting on page 2',
      props: {defaultPage: 2},
      source:
        '<Pager defaultPage={2} onPageChange={page => …}>\n  <Card>…</Card>\n  <Card>…</Card>\n  <Card>…</Card>\n</Pager>',
      render: props => (
        <Pager defaultPage={2} {...props}>
          {['Plan', 'Pack', 'Go'].map((step, index) => (
            <Card key={step} padding={4}>
              <VStack gap={1}>
                <Heading level={3}>{step}</Heading>
                <Text color="secondary">{`Step ${index + 1} of 3`}</Text>
              </VStack>
            </Card>
          ))}
        </Pager>
      ),
    },
  ],
  stories: [
    {id: 'third-page', label: 'Third page', props: {page: 3}},
    {id: 'last-page', label: 'Last page', props: {page: 4}},
    {id: 'page-past-end', label: 'Page past the last', props: {page: 9}},
    {
      id: 'one-page',
      label: 'One page',
      render: props => <WordPages props={props} words={['The only page']} />,
    },
    {
      id: 'no-pages',
      label: 'No pages',
      render: props => <WordPages props={props} words={[]} />,
    },
    {
      id: 'twenty-pages',
      label: '20 pages',
      render: props => (
        <WordPages
          props={props}
          words={Array.from({length: 20}, (_, index) => `Page ${index + 1}`)}
        />
      ),
    },
    {
      id: 'twenty-pages-last',
      label: '20 pages, starting on the last',
      props: {defaultPage: 20},
      render: props => (
        <WordPages
          props={props}
          words={Array.from({length: 20}, (_, index) => `Page ${index + 1}`)}
        />
      ),
    },
    {
      id: 'long-text-pages',
      label: 'Pages of long text',
      render: props => (
        <WordPages
          props={props}
          words={[
            'Pack light: one change of clothes, a rain shell, a refillable bottle and the charger you always forget, plus a paper copy of the booking in case your phone runs out of battery on the way.',
            'https://travel.example.com/bookings/2026/spring/regional-offsite/confirmation-7F3K9Q',
            'Go',
          ]}
        />
      ),
    },
    {
      id: 'non-latin-pages',
      label: 'Chinese and Arabic pages',
      props: {label: '頁面 · الصفحات'},
      render: props => (
        <WordPages
          props={props}
          words={['李小龍', 'مرحبا بالعالم', 'Mixed 李小龍 · مرحبا']}
        />
      ),
    },
    {
      id: 'default-page-past-end',
      label: 'Starting page past the last',
      example: 'uncontrolled',
      props: {defaultPage: 7},
    },
    {
      id: 'long-label',
      label: 'Long spoken label',
      example: 'fill',
      props: {
        label:
          'Open files from the regional planning offsite, including the brief, the budget and the notes',
      },
    },
  ],
});
