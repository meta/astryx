// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NeutralDateSelection.stories.tsx
 * @input A committed Calendar range and date preset labels in both layouts
 * @output Stock selection and hover states with no styling overrides
 * @position Browser fixture for Neutral date selection
 */

import * as stylex from '@stylexjs/stylex';
import type {Meta, StoryObj} from '@storybook/react';
import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Calendar, type DateRange} from '@astryxdesign/core/Calendar';
import type {DateRangePreset} from '@astryxdesign/core/DateRangeInput';
import {DateRangePresetList} from '../../../packages/core/src/DateRangeInput/DateRangePresetList';

const styles = stylex.create({sidebar: {display: 'inline-flex'}});

const meta: Meta = {title: 'Core/NeutralDateSelection', tags: ['!autodocs']};
export default meta;

const ranges: ReadonlyArray<DateRangePreset> = [
  {
    label: 'Last 7 days',
    getRange: () => ({start: '2026-01-14', end: '2026-01-20'}),
  },
  {
    label: 'Last 14 days through the reporting date',
    getRange: () => ({start: '2026-01-07', end: '2026-01-20'}),
  },
  {
    label: 'Last 30 days',
    getRange: () => ({start: '2025-12-22', end: '2026-01-20'}),
  },
];

function Presets({layout}: {layout: 'row' | 'sidebar'}) {
  const [range, setRange] = useState<DateRange>({
    start: '2026-01-14',
    end: '2026-01-20',
  });
  const [isDisabled, setIsDisabled] = useState(false);
  return (
    <>
      <DateRangePresetList
        layout={layout}
        presets={ranges}
        value={range}
        onSelect={setRange}
        isDisabled={isDisabled}
        isDateDisabled={() => false}
        maxRangeSpan={14}
      />
      {layout === 'row' && (
        <Button label="Disable presets" onClick={() => setIsDisabled(true)} />
      )}
    </>
  );
}

export const Range: StoryObj = {
  render: () => (
    <Calendar
      mode="range"
      focusDate="2026-01-01"
      value={{start: '2026-01-10', end: '2026-01-20'}}
      dateConstraints={[date => date.getDate() !== 16]}
      max="2026-01-21"
    />
  ),
};

export const PresetRow: StoryObj = {render: () => <Presets layout="row" />};
export const PresetSidebar: StoryObj = {
  render: () => (
    <div {...stylex.props(styles.sidebar)}>
      <Presets layout="sidebar" />
      <Calendar mode="range" focusDate="2026-01-01" />
    </div>
  ),
};
