// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Timestamp (rn-library.md section 4). No runtime.
import type {TimestampProps} from './Timestamp';

export const accepted: TimestampProps[] = [
  {value: '2025-03-21T21:51:07Z'},
  {
    value: '1742593867',
    format: 'relative_short',
    autoThreshold: 60,
    hasTooltip: false,
    isTimezoneShown: true,
    isLive: true,
  },
  {
    value: 'x',
    type: 'inherit',
    size: 'lg',
    color: 'inherit',
    weight: 'bold',
    tooltipEntries: [
      {timezoneID: 'UTC', format: 'full', label: 'UTC', isCopyable: true},
    ],
    id: 't',
    isHidden: false,
  },
];

export const rejected: TimestampProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {format: 'date'},
  // prettier-ignore
  // @ts-expect-error value is a string here (ISO 8601 or decimal Unix seconds); core's string | number is a mixed union
  {value: 1742593867},
  // prettier-ignore
  // @ts-expect-error format is a closed set
  {value: 'x', format: 'iso'},
  // prettier-ignore
  // @ts-expect-error a tooltip row format is never relative
  {value: 'x', tooltipEntries: [{format: 'relative'}]},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {value: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {value: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {value: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {value: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {value: 'x', onPress: () => undefined},
];
