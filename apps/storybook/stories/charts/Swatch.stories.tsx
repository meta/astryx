// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {ChartSwatch} from '@astryxdesign/charts';

/**
 * `ChartSwatch` is the small color mark beside a series label in legends and
 * tooltips. This page shows its two variants: `square` for bar series and
 * `line` for the other series.
 */
const meta: Meta<typeof ChartSwatch> = {
  title: 'Charts/Chrome/Swatch',
  component: ChartSwatch,
  tags: ['autodocs'],
  argTypes: {
    color: {control: 'color'},
    variant: {control: 'inline-radio', options: ['square', 'line']},
  },
  args: {color: '#3b82f6', variant: 'square'},
};
export default meta;

/** Interactive single swatch. */
export const Playground: StoryObj = {};

const COLORS = [
  '#3b82f6',
  '#eb6e00',
  '#6b1efd',
  '#0b991f',
  '#f351c0',
  '#f5394f',
];

/** The color swatch primitive — `square` for bar series, `line` for others. */
export const Gallery: StoryObj = {
  parameters: {controls: {disable: true}},
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
      <div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
        {COLORS.map(c => (
          <ChartSwatch key={`sq-${c}`} color={c} variant="square" />
        ))}
      </div>
      <div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
        {COLORS.map(c => (
          <ChartSwatch key={`ln-${c}`} color={c} variant="line" />
        ))}
      </div>
    </div>
  ),
};
