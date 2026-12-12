// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Timer — the elapsed time of active work (core Timer).
 * @input startTime, format, type, size, color, weight; id/isHidden
 * @output the library's Text with the elapsed words: `elapsed` (5s, 1m 5s, 1h 2m) or `clock` (1:05, 1:02:05), with
 *   tabular digits
 * @position beside a spinner or status: "Processing for 1m 5s"
 * RN/system control: none fits — no platform elapsed-time label; the library's Text, formatted with `Intl` in the
 *   InternationalizationProvider locale. Not a live region: nothing is announced each tick (core best practice).
 * Updates: one timeout to the next change (each second; each minute for `elapsed` past one hour). React Native has
 *   no text node to write outside a render, so each change re-renders this Timer only (core avoids even that).
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {Text} from '../Text/Text';
import {formatElapsed, msUntilChange} from './internal/format';
import type {TimerCoreProps} from './Timer.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TimerProps = TimerCoreProps & RNBaseProps;

export function Timer({
  startTime,
  format = 'elapsed',
  type = 'supporting',
  size,
  color = 'secondary',
  weight,
  ...base
}: TimerProps): React.JSX.Element {
  useInspectable('Timer', base, undefined, size);
  const strings = useStrings();
  const [mountedAt] = React.useState(() => Date.now());
  const start = startTime ?? mountedAt;
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = setTimeout(
      () => setNow(Date.now()),
      msUntilChange(now - start, format),
    );
    return () => clearTimeout(timer);
  }, [now, start, format]);
  return (
    <Text
      type={type}
      color={color}
      hasTabularNumbers
      {...(size !== undefined ? {size} : null)}
      {...(weight !== undefined ? {weight} : null)}
      {...base}>
      {formatElapsed(now - start, format, strings.locale)}
    </Text>
  );
}
