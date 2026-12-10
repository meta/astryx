// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Timestamp/internal/card.tsx
 * @input An instant, the tooltip entries and the locale; for the preview, a Timestamp's value and entries
 * @output The time card's rows (`cardRows`), drawn by `TimestampRows` (labels, values, copy buttons when a clipboard
 *   engine is there); `TimestampCardPreview` draws the open card in place, on the tooltip's inverted surface
 * @position Timestamp's tooltip content, and the doc site's drawing of the open card under a timestamp (examples only)
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {useStrings} from '../../i18n/strings';
import {IconButton} from '../../IconButton/IconButton';
import {composeLabel, useAnnounceOnChange} from '../../internal/a11y';
import {useCopy} from '../../platform/capabilities/useCopy';
import {MediaTheme} from '../../theme/MediaTheme';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useTooltipStyles} from '../../Tooltip/Tooltip.styles';
import type {TimestampCoreProps} from '../Timestamp.contract';
import {useTimestampStyles} from '../Timestamp.styles';
import {formatAbsolute, parseInstant} from './format';

export interface CardRow {
  readonly label: string | undefined;
  readonly formatted: string;
  readonly isCopyable: boolean;
}

/** The card's rows: the configured entries, or one row with the full absolute time in the viewer's zone. */
export function cardRows(
  ms: number,
  tooltipEntries: TimestampCoreProps['tooltipEntries'],
  locale: string,
): CardRow[] {
  const configured = tooltipEntries !== undefined && tooltipEntries.length > 0;
  return (configured ? tooltipEntries : [{}]).map(entry => {
    const zone =
      entry.timezoneID !== undefined && entry.timezoneID !== 'local'
        ? entry.timezoneID
        : undefined;
    let formatted: string;
    try {
      formatted = formatAbsolute(ms, entry.format ?? 'full', locale, {
        ...(zone !== undefined ? {timeZone: zone} : null),
        showZone: entry.format === 'date_time' || entry.format === 'time',
      });
    } catch {
      formatted = formatAbsolute(ms, entry.format ?? 'full', locale);
    }
    // With no entries the single default row is copyable (core).
    return {
      label: entry.label,
      formatted,
      isCopyable: configured ? entry.isCopyable === true : true,
    };
  });
}

/** The card rows; its own component so the styles resolve under the Tooltip surface's inverse MediaTheme. */
export function TimestampRows({
  rows,
}: {
  readonly rows: ReadonlyArray<CardRow>;
}): React.JSX.Element {
  const s = useTimestampStyles();
  const strings = useStrings();
  const [copiedRow, setCopiedRow] = React.useState<number | null>(null);
  const copyAction = useCopy();
  useAnnounceOnChange(copyAction.isCopied ? strings.copied : undefined);
  // The trailing column exists only when some row is copyable and a clipboard engine is there to copy with.
  const hasActions = copyAction.isAvailable && rows.some(row => row.isCopyable);
  return (
    <View style={s.rows}>
      {rows.map((row, index) => (
        <View key={index} style={hasActions ? s.rowWithAction : s.row}>
          <View style={hasActions ? s.rowWords : s.row}>
            {row.label ? (
              <RNText style={s.label} {...textRamp('supporting')}>
                {row.label}
              </RNText>
            ) : null}
            <RNText style={s.value} {...textRamp('body')}>
              {row.formatted}
            </RNText>
          </View>
          {hasActions ? (
            <View style={s.action}>
              {row.isCopyable ? (
                <IconButton
                  label={
                    copyAction.isCopied && copiedRow === index
                      ? strings.copied
                      : composeLabel(strings, [strings.copy, row.label])
                  }
                  icon={
                    copyAction.isCopied && copiedRow === index
                      ? 'check'
                      : 'copy'
                  }
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCopiedRow(index);
                    copyAction.copy(row.formatted);
                  }}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/**
 * The open card drawn in place (the tooltip's inverted surface and its inverse MediaTheme), for the doc site: on a
 * device the card floats beside the timestamp once a tap opens it.
 */
export function TimestampCardPreview({
  value,
  tooltipEntries,
}: {
  value: string;
  tooltipEntries?: TimestampCoreProps['tooltipEntries'] | undefined;
}): React.JSX.Element {
  const a = useAstryx();
  const strings = useStrings();
  const styles = useTooltipStyles();
  const ms = parseInstant(value);
  const rows = Number.isNaN(ms)
    ? []
    : cardRows(ms, tooltipEntries, strings.locale);
  return (
    <View style={[styles.surface.inFlow]}>
      <MediaTheme mode={a.mode === 'dark' ? 'light' : 'dark'}>
        <TimestampRows rows={rows} />
      </MediaTheme>
    </View>
  );
}
