// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Token} from '../Token/Token';
import {OverflowList, type OverflowListProps} from './OverflowList';
import {OVERFLOW_LIST_CONTRACT} from './OverflowList.contract';
import {useOverflowListStyles} from './OverflowList.styles';

const SECTIONS = [
  'Overview',
  'Activity',
  'Settings',
  'Members',
  'Billing',
  'Integrations',
  'Audit log',
];
const TAGS = ['iOS', 'Android', 'Web', 'Design', 'Docs', 'Bug', 'Urgent'];

/** The edged box the list fills: the stage's inner width, so the collapse point is the box's edge. */
function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useOverflowListStyles();
  return <View style={s.sample.frame}>{children}</View>;
}

const buttons = (labels: readonly string[]) =>
  labels.map(label => <Button key={label} label={label} variant="secondary" />);
const tokens = (labels: readonly string[]) =>
  labels.map(label => <Token key={label} label={label} />);
const MANY = Array.from({length: 40}, (_, index) => `Tag ${index + 1}`);
const LONG_LABELS = [
  'Quarterly planning and regional budget reviews',
  'Accessibility audit for every screen',
  'https://example.com/a/very/long/unbroken/address',
  'Docs',
];
const NON_LATIN = [
  '李小龍',
  'مرحبا بالعالم',
  '截拳道',
  'العربية',
  'Mixed 李 · مرحبا',
];

export const examples = defineExamples<OverflowListProps>({
  name: 'OverflowList',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'overflowRenderer returns React Native content (a "+N" badge, a custom menu), drawn in place of the default indicator, a MoreMenu named "<n> more", and measured the same way; core’s returns web UI.',
    },
    {
      kind: 'missing',
      text: 'The indicator’s rows are built from each collapsed child’s label, icon, onClick, href and isDisabled props; a child without a string label is listed as "1 more".',
    },
    {
      kind: 'platform',
      text: 'Widths are read from an invisible copy of the items, so each item is rendered twice; until the first layout every item up to maxVisibleItems is shown.',
    },
    {
      kind: 'missing',
      text: 'maxRows assumes rows of equal height (as core does); items are not re-measured when only their height changes.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['collapseFrom'],
  examples: [
    {
      id: 'default',
      title: 'Buttons that collapse into a more menu',
      props: {
        ...seed<OverflowListProps>('OverflowList', OVERFLOW_LIST_CONTRACT),
      },
      render: props => (
        <Frame>
          <OverflowList {...props}>
            {props.children ?? buttons(SECTIONS.slice(0, 5))}
          </OverflowList>
        </Frame>
      ),
    },
    {
      id: 'bounds',
      title: 'At least two, at most four visible',
      props: {minVisibleItems: 2, maxVisibleItems: 4, gap: 1},
      source: [
        '<OverflowList',
        '  minVisibleItems={2}',
        '  maxVisibleItems={4}',
        '  gap={1}',
        '>',
        '  <Token label="iOS" />',
        '  <Token label="Android" />',
        '  <Token label="Web" />',
        '  {/* …and 4 more Token like these */}',
        '</OverflowList>',
      ].join('\n'),
      render: props => (
        <Frame>
          <OverflowList {...props}>{tokens(TAGS)}</OverflowList>
        </Frame>
      ),
    },
    {
      id: 'two-rows',
      title: 'Wrap across two rows before collapsing',
      props: {maxRows: 2},
      source: [
        '<OverflowList',
        '  maxRows={2}',
        '>',
        '  <Button label="Overview" variant="secondary" />',
        '  <Button label="Activity" variant="secondary" />',
        '  <Button label="Settings" variant="secondary" />',
        '  {/* …and 4 more Button like these */}',
        '</OverflowList>',
      ].join('\n'),
      render: props => (
        <Frame>
          <OverflowList {...props}>{buttons(SECTIONS)}</OverflowList>
        </Frame>
      ),
    },
  ],
  stories: [
    {
      id: 'custom-indicator',
      label: 'Custom overflow indicator (a "+N" badge)',
      props: {
        overflowRenderer: hidden => <Badge label={`+${hidden.length}`} />,
      },
    },
    {
      id: 'observe-self',
      label: 'Observes its own width',
      props: {behavior: 'observeSelf'},
    },
    {
      id: 'observe-parent',
      label: 'Observes its parent’s width',
      props: {behavior: 'observeParent'},
    },
    {
      id: 'collapse-from-start',
      label: 'Collapses from the start',
      example: 'bounds',
      props: {collapseFrom: 'start'},
    },
    {
      id: 'no-items',
      label: 'No items',
      render: props => (
        <Frame>
          <OverflowList {...props}>{[]}</OverflowList>
        </Frame>
      ),
    },
    {
      id: 'single-item',
      label: 'One item',
      render: props => (
        <Frame>
          <OverflowList {...props}>{buttons(['Overview'])}</OverflowList>
        </Frame>
      ),
    },
    {
      id: 'many-items',
      label: '40 tokens',
      render: props => (
        <Frame>
          <OverflowList {...props}>{tokens(MANY)}</OverflowList>
        </Frame>
      ),
    },
    {
      id: 'many-items-three-rows',
      label: '40 tokens across three rows',
      props: {maxRows: 3},
      render: props => (
        <Frame>
          <OverflowList {...props}>{tokens(MANY)}</OverflowList>
        </Frame>
      ),
    },
    {
      id: 'long-labels',
      label: 'Long labels',
      render: props => (
        <Frame>
          <OverflowList {...props}>{buttons(LONG_LABELS)}</OverflowList>
        </Frame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic labels',
      render: props => (
        <Frame>
          <OverflowList {...props}>{tokens(NON_LATIN)}</OverflowList>
        </Frame>
      ),
    },
    {
      id: 'nothing-visible',
      label: 'At most zero visible',
      props: {maxVisibleItems: 0},
    },
    {
      id: 'minimum-above-count',
      label: 'Minimum above the item count',
      props: {minVisibleItems: 10},
    },
    {
      id: 'all-forced-visible',
      label: 'Seven forced visible, wider than the row',
      props: {minVisibleItems: 7},
      render: props => (
        <Frame>
          <OverflowList {...props}>{buttons(SECTIONS)}</OverflowList>
        </Frame>
      ),
    },
    {id: 'no-gap', label: 'No gap', example: 'bounds', props: {gap: 0}},
    {
      id: 'largest-gap',
      label: 'Largest gap',
      example: 'bounds',
      props: {gap: 10},
    },
    {
      id: 'one-row-limit',
      label: 'One-row limit',
      example: 'two-rows',
      props: {maxRows: 1},
    },
    {
      id: 'unlabelled-items',
      label: 'Items without labels',
      render: props => (
        <Frame>
          <OverflowList {...props}>
            {Array.from({length: 12}, (_, index) => (
              <Token key={index} label={String(index + 1)} />
            ))}
          </OverflowList>
        </Frame>
      ),
    },
  ],
});
