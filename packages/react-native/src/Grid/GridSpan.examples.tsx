// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {SampleBlock, SampleFrame, SampleTile} from '../Layout/internal/samples';
import {Grid} from './Grid';
import {GridSpan, type GridSpanProps} from './GridSpan';
import {GRID_SPAN_CONTRACT} from './GridSpan.contract';

export const examples = defineExamples<GridSpanProps>({
  name: 'GridSpan',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "columns='full' is not offered (core's number | 'full' mixes kinds); pass the Grid's column count instead.",
    },
    {
      kind: 'missing',
      text: "A span wider than the Grid's columns is clamped to them; core's CSS grid would add implicit tracks.",
    },
    {
      kind: 'missing',
      text: 'rows reserves row tracks only with a Grid rowHeight, and later items do not flow beside a row span (no two-dimensional placement).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Spans two of three columns',
      props: seed<GridSpanProps>('GridSpan', GRID_SPAN_CONTRACT),
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<Grid',
        '  columns={3}',
        '  gap={2}',
        '>',
        '  <GridSpan columns={2}>Spans 2 columns</GridSpan>',
        '  <SampleTile label="One" />',
        '  <SampleTile label="Two" />',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid columns={3} gap={2}>
            <GridSpan {...props} />
            <SampleTile label="One" />
            <SampleTile label="Two" />
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'rows',
      title: 'Spans two rows of a fixed row height',
      props: {rows: 2},
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '// SampleBlock is a placeholder box the doc site draws, not a library component.',
        '<Grid',
        '  columns={2}',
        '  gap={2}',
        '  rowHeight={40}',
        '>',
        '  <GridSpan rows={2}>',
        '    <SampleBlock label="2 rows" />',
        '  </GridSpan>',
        '  <SampleTile label="Beside" />',
        '</Grid>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Grid columns={2} gap={2} rowHeight={40}>
            <GridSpan {...props}>
              <SampleBlock label="2 rows" />
            </GridSpan>
            <SampleTile label="Beside" />
          </Grid>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'all-columns', label: 'Every column', props: {columns: 3}},
    {id: 'one-column', label: 'One column', props: {columns: 1}},
    {
      id: 'wider-than-grid',
      label: 'Wider than the grid (clamped)',
      props: {columns: 5},
    },
    {
      id: 'long-text',
      label: 'Long text',
      props: {
        children:
          'Quarterly revenue summary for the North America and Latin America regions, before tax',
      },
    },
    {
      id: 'unbroken-word',
      label: 'One long unbroken word',
      props: {
        children: 'https://example.com/reports/2026/quarterly-summary-final',
      },
    },
    {
      id: 'non-latin',
      label: 'Non-Latin text',
      props: {children: 'مرحبا بالعالم · 李小龍'},
    },
    {id: 'empty', label: 'No content', props: {children: undefined}},
    {id: 'three-rows', label: 'Three rows', example: 'rows', props: {rows: 3}},
    {
      id: 'rows-without-row-height',
      label: 'Rows without a row height',
      example: 'rows',
      render: props => (
        <SampleFrame>
          <Grid columns={2} gap={2}>
            <GridSpan {...props}>
              <SampleBlock label="2 rows" />
            </GridSpan>
            <SampleTile label="Beside" />
          </Grid>
        </SampleFrame>
      ),
    },
    {
      id: 'span-and-rows',
      label: 'Two columns and two rows',
      example: 'rows',
      props: {columns: 2, rows: 2},
      render: props => (
        <SampleFrame>
          <Grid columns={3} gap={2} rowHeight={40}>
            <GridSpan {...props}>
              <SampleBlock label="2 × 2" />
            </GridSpan>
            <SampleTile label="One" />
            <SampleTile label="Two" />
          </Grid>
        </SampleFrame>
      ),
    },
  ],
});
