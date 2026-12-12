// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Timestamp/Timestamp.doc.mjs) with this library's additions (./Timestamp.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   timezoneID (the device time zone is used)
// diverges from upstream: none
// type overrides:
//   value (doc type replaced by `string`, DECISIONS A5)
//   tooltipEntries (doc type replaced by `ReadonlyArray<{timezoneID?: string; format?: 'full' | 'date' | 'date_long' | 'date_weekday' | 'date_time' | 'time' | 'system_date' | 'system_date_time' | 'system_time' | 'unix_seconds'; label?: string; isCopyable?: boolean}>`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Timestamp core contract: shared by iOS and Android. */
export interface TimestampCoreProps extends AstryxSharedBaseProps {
  /** The date/time to display. Accepts Unix timestamps (seconds) or ISO 8601 strings. */
  value: string;
  /** Display format. 'relative' uses the locale's native long relative-time wording ('2 hours ago' in English), 'relative_short' uses its narrow pattern ('2h ago' in English) for compact surfaces, 'date' shows 'Mar 21, 2025', 'date_long' shows 'March 21, 2025', 'date_weekday' shows 'Wed, Mar 21, 2025', 'date_time' shows 'Mar 21, 2025, 2:51 PM', 'time' shows '2:51 PM', 'system_*' variants use ISO-style formatting, 'unix_seconds' shows the Unix time in whole seconds since the epoch (an absolute, zone-independent value), 'auto' switches from relative to date_time based on recency. Absolute formats never read the current time. 'relative', 'relative_short' and 'auto' read it on the client only: a server render or static prerender shows the full date and time in UTC, labelled, and the client switches to the format's normal output after hydration. Date-bearing formats ('date', 'date_long', 'date_weekday', 'date_time', and the full date in the hover card and the accessible name) use the InternationalizationProvider calendar, such as calendar="persian"; 'time', the relative formats, 'system_*', and 'unix_seconds' do not change. */
  format?:
    | 'relative'
    | 'relative_short'
    | 'auto'
    | 'date'
    | 'date_long'
    | 'date_weekday'
    | 'date_time'
    | 'time'
    | 'system_date'
    | 'system_date_time'
    | 'system_time'
    | 'unix_seconds';
  /** Threshold in seconds for 'auto' format to switch from relative to date_time. */
  autoThreshold?: number;
  /** Whether to show a copyable hover card with the full date/time on hover or keyboard focus. Applies to relative timestamps and to any format once tooltipEntries is configured. */
  hasTooltip?: boolean;
  /** Lines to show on hover, so one instant can be read (and optionally copied) in several time zones and/or formats at once. Each entry is one line, in the order given. An entry without timezoneID follows the Timestamp timezoneID when set, else the viewer's zone; 'local' always means the viewer's zone; format defaults to the full absolute style and also accepts 'full' alongside every non-relative TimestampFormat. Rows are read-only unless they set isCopyable (default false); copyable rows show a copy button in a dedicated trailing action column so buttons align, and the column is only present when some row is copyable. With no entries the card shows a single default row with the full absolute time, which is copyable. Configuring entries also attaches the surface to absolute formats, which otherwise have none. */
  tooltipEntries?: ReadonlyArray<{
    timezoneID?: string;
    format?:
      | 'full'
      | 'date'
      | 'date_long'
      | 'date_weekday'
      | 'date_time'
      | 'time'
      | 'system_date'
      | 'system_date_time'
      | 'system_time'
      | 'unix_seconds';
    label?: string;
    isCopyable?: boolean;
  }>;
  /** Whether to append the timezone abbreviation to the visible text. Applies to the date_time and time formats; system_* formats stay machine-readable and never carry one. Use tooltipEntries to control the tooltip's time zones. */
  isTimezoneShown?: boolean;
  /** Whether the relative time should update live (e.g. "2 min ago" → "3 min ago"). */
  isLive?: boolean;
  /** Semantic text type from Text. Determines size, weight, and line-height. */
  type?:
    | 'body'
    | 'large'
    | 'label'
    | 'supporting'
    | 'code'
    | 'display-1'
    | 'display-2'
    | 'display-3'
    | 'inherit';
  /** Explicit font size override. Overrides the size from type. */
  size?:
    | '4xs'
    | '3xs'
    | '2xs'
    | 'xsm'
    | 'sm'
    | 'base'
    | 'lg'
    | 'xl'
    | '2xl'
    | '3xl'
    | '4xl';
  /** Text color. */
  color?:
    'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit';
  /** Font weight override. */
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
}

export const TIMESTAMP_CONTRACT: ContractData = {
  name: 'Timestamp',
  baseTarget: 'root',
  core: {
    value: {kind: 'string', required: true},
    format: {
      kind: 'enum',
      required: false,
      values: [
        'relative',
        'relative_short',
        'auto',
        'date',
        'date_long',
        'date_weekday',
        'date_time',
        'time',
        'system_date',
        'system_date_time',
        'system_time',
        'unix_seconds',
      ],
      default: 'auto',
    },
    autoThreshold: {kind: 'number', required: false, default: 604800},
    hasTooltip: {kind: 'boolean', required: false, default: true},
    tooltipEntries: {kind: 'array', required: false},
    isTimezoneShown: {kind: 'boolean', required: false, default: false},
    isLive: {kind: 'boolean', required: false, default: false},
    type: {
      kind: 'enum',
      required: false,
      values: [
        'body',
        'large',
        'label',
        'supporting',
        'code',
        'display-1',
        'display-2',
        'display-3',
        'inherit',
      ],
      default: 'supporting',
    },
    size: {
      kind: 'enum',
      required: false,
      values: [
        '4xs',
        '3xs',
        '2xs',
        'xsm',
        'sm',
        'base',
        'lg',
        'xl',
        '2xl',
        '3xl',
        '4xl',
      ],
    },
    color: {
      kind: 'enum',
      required: false,
      values: [
        'primary',
        'secondary',
        'disabled',
        'placeholder',
        'accent',
        'inherit',
      ],
      default: 'secondary',
    },
    weight: {
      kind: 'enum',
      required: false,
      values: ['normal', 'medium', 'semibold', 'bold'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['timezoneID'],
  divergesFromUpstream: [],
  typeOverrides: ['value', 'tooltipEntries'],
};
