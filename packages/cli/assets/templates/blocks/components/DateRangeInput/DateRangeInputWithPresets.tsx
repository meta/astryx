// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {DateRangeInput} from '@astryxdesign/core/DateRangeInput';
import type {DateRange} from '@astryxdesign/core/DateRangeInput';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {Stack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

// Builds the date from local fields: toISOString() is UTC, which late in
// the day west of UTC already reads as tomorrow.
function toISODate(date: Date): ISODateString {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}` as ISODateString;
}

// The range counts both endpoints, so the last n days end today and start
// n - 1 days back.
function lastDays(n: number): DateRange {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (n - 1));
  return {start: toISODate(start), end: toISODate(end)};
}

const presets = [
  {label: 'Last 7 days', getRange: () => lastDays(7)},
  {label: 'Last 14 days', getRange: () => lastDays(14)},
  {label: 'Last 30 days', getRange: () => lastDays(30)},
  {label: 'Last 90 days', getRange: () => lastDays(90)},
];

export default function DateRangeInputWithPresets() {
  const [range, setRange] = useState<DateRange | null>(null);

  return (
    <Stack direction="vertical" gap={4} width="100%" style={{maxWidth: 400}}>
      <Text type="supporting" color="secondary">
        {range ? `${range.start} → ${range.end}` : 'No range selected'}
      </Text>
      <DateRangeInput
        label="Report period"
        description="Use a preset or pick a custom range"
        value={range}
        onChange={setRange}
        presets={presets}
      />
    </Stack>
  );
}
