// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Timestamp (rn-library.md section 4; authored by A §1.2: upstream has no components/Timestamp.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Timestamp',
  /** The one Text element with the formatted words (inside the tooltip anchor when it has one); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  webOnly: {
    timezoneID: 'the device time zone is used',
  },
  typeOverrides: {
    /** core's `string | number` mixes kinds; the string carries both forms here: ISO 8601, or decimal Unix seconds. */
    value: 'string',
    /** core's row `format` names `TimestampTooltipFormat`, a string union no portable record can declare; inlined. */
    tooltipEntries:
      "ReadonlyArray<{timezoneID?: string; format?: 'full' | 'date' | 'date_long' | 'date_weekday' | 'date_time' | 'time' | 'system_date' | 'system_date_time' | 'system_time' | 'unix_seconds'; label?: string; isCopyable?: boolean}>",
  },
};
