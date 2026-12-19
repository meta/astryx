// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {SampleBlock, SampleFrame, SampleTile} from '../Layout/internal/samples';
import {Grid, type GridProps} from './Grid';
import {GRID_CONTRACT} from './Grid.contract';
import {GridSpan} from './GridSpan';

// The manifest's items are Cards (B11, a later batch), so the children are stand-in tiles; columns and gap are seeded.
const SEEDABLE = {
  ...GRID_CONTRACT,
  core: Object.fromEntries(
    Object.entries(GRID_CONTRACT.core).filter(([prop]) => prop !== 'children'),
  ),
};
const MANY = Array.from({length: 30}, (_, index) => String(index + 1));
const LONG =
  'Quarterly revenue summary for the North America and Latin America regions, before tax';
const tiles = (words: readonly string[]) =>
  words.map(word => <SampleTile key={word} label={word} />);

export const examples = defineExamples<GridProps>({
  name: 'Grid',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "Responsive columns ({minWidth, max, repeat}) are the component's own GridColumns type: the portable contract keeps only the numeric arm (exactly N equal tracks), and Grid also takes core's object, reflowing by its measured width.",
    },
    {
      kind: 'missing',
      text: "A child's minimum content does not widen its track (core's 1fr tracks can grow to fit); a cell is exactly its share of the width and its content wraps or overflows inside it.",
    },
    {
      kind: 'missing',
      text: "align='stretch' (and unset) stretches each cell to the row height, but only a GridSpan grows with it; any other child keeps its own height, because a parent cannot size its child without cloning.",
    },
    {
      kind: 'missing',
      text: 'No two-dimensional placement: a GridSpan with rows grows to that many row tracks (with rowHeight) but the items after it do not flow into the space beside it in later rows.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['align'],
  examples: [
    {
      id: 'default',
      title: 'Three columns',
      props: seed<GridProps>('Grid', SEEDABLE),
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<Grid',
        '  columns={3}',
        '  gap={2}',
        '>',
        '  <SampleTile label="1" />',
        '  <SampleTile label="2" isTall />',
        '  <SampleTile label="3" />',
        '  <SampleTile label="4" />',
        '  <SampleTile label="5" isTall />',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            <SampleTile label="1" />
            <SampleTile label="2" isTall />
            <SampleTile label="3" />
            <SampleTile label="4" />
            <SampleTile label="5" isTall />
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'week',
      title: 'Fixed seven-day row',
      description:
        'A numeric column count never reflows: use it for rows that must stay fixed.',
      props: {columns: 7, gap: 1, justify: 'center'},
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<Grid',
        '  columns={7}',
        '  gap={1}',
        '  justify="center"',
        '>',
        '  <SampleTile label="S" />',
        '  <SampleTile label="M" />',
        '  <SampleTile label="T" />',
        '  {/* …and 4 more SampleTile like these */}',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid {...props}>{tiles(['S', 'M', 'T', 'W', 'T ', 'F', 'S '])}</Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'spans',
      title: 'An item spanning two columns',
      props: {columns: 3, gap: 2},
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '// SampleBlock is a placeholder box the doc site draws, not a library component.',
        '<Grid',
        '  columns={3}',
        '  gap={2}',
        '>',
        '  <GridSpan columns={2}>',
        '    <SampleBlock label="Spans 2" />',
        '  </GridSpan>',
        '  <SampleTile label="One" />',
        '  <SampleTile label="Two" />',
        '  <SampleTile label="Three" />',
        '  <SampleTile label="Four" />',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            <GridSpan columns={2}>
              <SampleBlock label="Spans 2" />
            </GridSpan>
            <SampleTile label="One" />
            <SampleTile label="Two" />
            <SampleTile label="Three" />
            <SampleTile label="Four" />
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'row-height',
      title: 'Fixed row height with a tall item',
      props: {columns: 3, gap: 2, rowHeight: 48},
      source: [
        '// SampleBlock is a placeholder box the doc site draws, not a library component.',
        '<Grid',
        '  columns={3}',
        '  gap={2}',
        '  rowHeight={48}',
        '>',
        '  <GridSpan rows={2}>',
        '    <SampleBlock label="2 rows" />',
        '  </GridSpan>',
        '  <GridSpan><SampleBlock label="A" /></GridSpan>',
        '  <GridSpan><SampleBlock label="B" /></GridSpan>',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            <GridSpan rows={2}>
              <SampleBlock label="2 rows" />
            </GridSpan>
            <GridSpan>
              <SampleBlock label="A" />
            </GridSpan>
            <GridSpan>
              <SampleBlock label="B" />
            </GridSpan>
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'separate-gaps',
      title: 'Separate row and column gaps',
      props: {columns: 2, rowGap: 4, columnGap: 1, align: 'start'},
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<Grid',
        '  columns={2}',
        '  rowGap={4}',
        '  columnGap={1}',
        '  align="start"',
        '>',
        '  <SampleTile label="North" />',
        '  <SampleTile label="East" isTall />',
        '  <SampleTile label="South" isTall />',
        '  <SampleTile label="West" />',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            <SampleTile label="North" />
            <SampleTile label="East" isTall />
            <SampleTile label="South" isTall />
            <SampleTile label="West" />
          </Grid>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'auto-fit-columns',
      label: 'Auto-fit columns (minWidth 140, at most 4)',
      render: props => (
        <Grid {...props} columns={{minWidth: 140, max: 4}} gap={2}>
          {['Revenue', 'Orders', 'Customers', 'Refunds', 'Returns'].map(
            label => (
              <SampleTile key={label} label={label} />
            ),
          )}
        </Grid>
      ),
    },
    {id: 'justify-end', label: 'Justified to the end', props: {justify: 'end'}},
    {
      id: 'justify-start',
      label: 'Justified to the start',
      props: {justify: 'start'},
    },
    {
      id: 'separate-gaps-align-end',
      label: 'Separate gaps, aligned to the end',
      example: 'separate-gaps',
      props: {align: 'end'},
    },
    {
      id: 'separate-gaps-align-stretch',
      label: 'Separate gaps, stretched to the row',
      example: 'separate-gaps',
      props: {align: 'stretch'},
    },
    {
      id: 'justify-center',
      label: 'Justified to the centre',
      props: {justify: 'center'},
    },
    {
      id: 'justify-stretch',
      label: 'Stretched across tracks',
      props: {justify: 'stretch'},
    },
    {id: 'one-column', label: 'One column', props: {columns: 1}},
    {id: 'no-gap', label: 'No gap', props: {gap: 0}},
    {id: 'largest-gap', label: 'Largest gap', props: {gap: 10}},
    {
      id: 'twelve-columns',
      label: 'Twelve narrow columns',
      props: {columns: 12, gap: 0.5},
      render: props => (
        <SampleFrame>
          <Grid {...props}>{tiles(MANY.slice(0, 24))}</Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'many-items',
      label: 'Thirty items',
      render: props => (
        <SampleFrame>
          <Grid {...props}>{tiles(MANY)}</Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'fewer-items-than-columns',
      label: 'Two items in six columns',
      props: {columns: 6},
      render: props => (
        <SampleFrame>
          <Grid {...props}>{tiles(['One', 'Two'])}</Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'single-item',
      label: 'One item',
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            <SampleTile label="Only" />
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'empty',
      label: 'No items',
      render: props => (
        <SampleFrame>
          <Grid {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'long-text',
      label: 'Long text in a cell',
      render: props => (
        <SampleFrame>
          <Grid {...props}>{tiles([LONG, 'Two', 'Three'])}</Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'unbroken-word',
      label: 'One long unbroken word in a cell',
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            {tiles([
              'https://example.com/reports/2026/quarterly-summary-final',
              'Two',
              'Three',
            ])}
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Non-Latin labels',
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            {tiles([
              '李小龍',
              'مرحبا بالعالم',
              'Привет',
              'こんにちは',
              'नमस्ते',
            ])}
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'span-wider-than-grid',
      label: 'Span wider than the grid',
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            <GridSpan columns={5}>
              <SampleBlock label="Spans 5 of 3" />
            </GridSpan>
            <SampleTile label="One" />
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'short-rows-long-text',
      label: 'Short fixed rows with long text',
      props: {columns: 2, gap: 2, rowHeight: 24},
      render: props => (
        <SampleFrame>
          <Grid {...props}>{tiles([LONG, 'Two', 'Three', 'Four'])}</Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'nested',
      label: 'A grid inside a span',
      render: props => (
        <SampleFrame>
          <Grid {...props}>
            <GridSpan columns={2}>
              <Grid columns={2} gap={1}>
                {tiles(['a', 'b', 'c', 'd'])}
              </Grid>
            </GridSpan>
            <SampleTile label="Beside" />
          </Grid>
        </SampleFrame>
      ),
    },
  ],
});
