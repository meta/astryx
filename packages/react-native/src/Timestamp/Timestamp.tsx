// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Timestamp — a date or time as human-readable words (core Timestamp).
 * @input value, format, autoThreshold, hasTooltip, tooltipEntries, isTimezoneShown, isLive, type, size, color, weight;
 *   id/isHidden
 * @output the library's Text with the formatted words; for relative words (or once tooltipEntries are set) a Tooltip
 *   with the full date/time rows
 * @position feeds, lists, logs, audit records
 * RN/system control: none fits — no platform date label; `Intl` formats with the InternationalizationProvider
 *   locale (useStrings().locale). The words are the library's Text; the hover card is the library's Tooltip (a
 *   still tap opens it on touch, `touchTrigger="always"`: the words have no tap of their own; a screen reader reads its
 *   rows after the words). Copy: copyable card rows (`isCopyable`, and the default row) get a copy button in a trailing column only when a
 *   capabilities clipboard engine is available (useCopy); without one, rows stay read-only.
 * Composition: Text receives the base props (baseTarget root); Tooltip wraps it when there is a tooltip.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {Text} from '../Text/Text';
import {Tooltip} from '../Tooltip/Tooltip';
import {cardRows, TimestampRows} from './internal/card';
import {
  formatTimestamp,
  isRelativeAt,
  liveInterval,
  parseInstant,
} from './internal/format';
import {
  TIMESTAMP_CONTRACT,
  type TimestampCoreProps,
} from './Timestamp.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {markWordContent} from '../internal/slots/wordContent';

export type TimestampProps = TimestampCoreProps & RNBaseProps;

const DEFAULT_THRESHOLD = Number(
  TIMESTAMP_CONTRACT.core.autoThreshold?.default ?? 604800,
);

/** Re-renders when relative words can change (isLive); otherwise the time read at mount stays. */
function useNow(ms: number, isLive: boolean): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!isLive || Number.isNaN(ms)) {
      return undefined;
    }
    const timer = setTimeout(() => setNow(Date.now()), liveInterval(ms, now));
    return () => clearTimeout(timer);
  }, [isLive, ms, now]);
  return now;
}

export function Timestamp({
  value,
  format = 'auto',
  autoThreshold = DEFAULT_THRESHOLD,
  hasTooltip = true,
  tooltipEntries,
  isTimezoneShown = false,
  isLive = false,
  type = 'supporting',
  size,
  color = 'secondary',
  weight,
  ...base
}: TimestampProps): React.JSX.Element {
  useInspectable('Timestamp', base, undefined, size);
  const strings = useStrings();
  const ms = parseInstant(value);
  const now = useNow(ms, isLive);
  const valid = !Number.isNaN(ms);
  const words = valid
    ? formatTimestamp(ms, format, strings.locale, {
        now,
        autoThreshold,
        showZone: isTimezoneShown,
      })
    : value;
  const text = (
    <Text
      type={type}
      color={color}
      {...(size !== undefined ? {size} : null)}
      {...(weight !== undefined ? {weight} : null)}
      {...base}>
      {words}
    </Text>
  );
  const configured = tooltipEntries !== undefined && tooltipEntries.length > 0;
  const showsTooltip =
    valid &&
    hasTooltip &&
    (configured || isRelativeAt(format, ms, now, autoThreshold));
  if (!showsTooltip) {
    return text;
  }

  const rows = cardRows(ms, tooltipEntries, strings.locale);
  const content = <TimestampRows rows={rows} />;
  // Touch: a still tap opens the card (the words are not a control with a tap of their own); a pointer or focus as Tooltip does.
  return (
    <Tooltip content={content} touchTrigger="always">
      {text}
    </Tooltip>
  );
}
// Words in a row's end slot (Item stacks them under the label at large text).
markWordContent(Timestamp);
