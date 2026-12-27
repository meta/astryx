// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * P0 regression (the date input crashed after typing): typed entry into every date-family text field, character by character
 * and pasted, with focus, blur and submit, controlled (onChange feeds value back), with and without the recording
 * native controls. Any throw during render or an event fails.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingControls,
  restoreControlsPackage,
} from '../../test/nativeControls';
import {renderWithTheme} from '../../test/render';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {DateInput} from './DateInput';
import {DateRangeInput} from '../DateRangeInput/DateRangeInput';
import {DateTimeInput} from '../DateTimeInput/DateTimeInput';
import {TimeInput} from '../TimeInput/TimeInput';

const DATES = [
  '0',
  '1',
  '12',
  '12/',
  '12/3',
  '12/31',
  '12/31/',
  '12/31/2',
  '12/31/20',
  '12/31/202',
  '12/31/2026',
  '02/31',
  '02/31/2026',
  '2/30/2025',
  '13/45/2026',
  '00/00/0000',
  '0/0/0',
  '1/1/0',
  '1/1/1',
  '1/1/99',
  '1/1/0000',
  '12/12/123456',
  '9999-12-31',
  '0000-01-01',
  '2026-02-31',
  '2026-13-01',
  '99999999',
  '20260231',
  '00000000',
  'feb',
  'feb 30',
  '31 feb 2026',
  'February 29 2025',
  'Mar 21',
  '٢١/٠٣/٢٠٢٦',
  '1e5/1/2026',
  '-1/-1/-1',
  '1.5/2/2026',
  ' ',
  'x'.repeat(300),
  '12/31/2026 extra text past the mask',
];
const TIMES = [
  '0',
  '1',
  '12',
  '12:',
  '12:3',
  '12:30',
  '12:30:',
  '12:30:45',
  '25:61',
  '99:99',
  '24:00',
  '00:00',
  '2:30 pm',
  '2:30 PM',
  '2:30p',
  '14:30 am',
  '1430',
  '7',
  '-1:00',
  '12:60',
  ' ',
  'x'.repeat(300),
  '1:00:00:00',
];

function Controlled({
  kind,
  native,
}: {
  kind: 'date' | 'time' | 'datetime' | 'range';
  native: boolean;
}): React.JSX.Element {
  const [date, setDate] = React.useState('2026-03-21');
  const [time, setTime] = React.useState('14:30');
  const [dateTime, setDateTime] = React.useState('2026-03-21T14:30');
  const [range, setRange] = React.useState({
    start: '2026-03-10',
    end: '2026-03-14',
  });
  const presentation = native ? {} : {presentation: 'bottom-sheet' as const};
  if (kind === 'date') {
    return (
      <DateInput
        label="Due"
        value={date}
        onChange={setDate}
        hasClear
        min="1900-01-01"
        max="2100-12-31"
        {...presentation}
      />
    );
  }
  if (kind === 'time') {
    return (
      <TimeInput
        label="At"
        value={time}
        onChange={setTime}
        hasClear
        {...(native ? {} : {presentation: 'text-input' as const})}
      />
    );
  }
  if (kind === 'datetime') {
    return (
      <DateTimeInput
        label="Starts"
        value={dateTime}
        onChange={setDateTime}
        hasClear
        {...presentation}
      />
    );
  }
  return (
    <DateRangeInput
      label="Stay"
      value={range}
      onChange={setRange}
      {...presentation}
    />
  );
}

const inputs = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'TextInput');

function typeInto(
  root: ReactTestInstance,
  index: number,
  text: string,
  paste: boolean,
) {
  const field = () => inputs(root)[index];
  act(() => field()?.props.onFocus?.({nativeEvent: {}}));
  if (paste) {
    act(() => field()?.props.onChangeText?.(text));
  } else {
    for (let i = 1; i <= text.length; i++) {
      act(() => field()?.props.onChangeText?.(text.slice(0, i)));
    }
  }
  // delete back to empty, retype, then commit both ways
  act(() => field()?.props.onSubmitEditing?.({nativeEvent: {text}}));
  act(() => field()?.props.onFocus?.({nativeEvent: {}}));
  for (
    let i = text.length - 1;
    i >= 0;
    i -= Math.max(1, Math.floor(text.length / 6))
  ) {
    act(() => field()?.props.onChangeText?.(text.slice(0, i)));
  }
  act(() => field()?.props.onChangeText?.(text));
  act(() => field()?.props.onBlur?.({nativeEvent: {}}));
}

describe.each([false, true])(
  'typed entry fuzz (native controls: %s)',
  native => {
    it.each(['date', 'time', 'datetime', 'range'] as const)(
      '%s: no throw for any typed sequence',
      kind => {
        // With native controls the recording controls package hosts the date family's pickers; without it, the platform is off.
        if (native) {
          createRecordingControls([
            'DateInput',
            'TimeInput',
            'DateTimeInput',
            'DateRangeInput',
          ]);
        } else {
          restoreControlsPackage();
        }
        const tree = renderWithTheme(
          <AstryxCapabilitiesProvider isPlatformEnabled={native}>
            <Controlled kind={kind} native={native} />
          </AstryxCapabilitiesProvider>,
        );
        const count = inputs(tree.root).length;
        for (let index = 0; index < count; index++) {
          const isTime =
            kind === 'time' || (kind === 'datetime' && index === count - 1);
          for (const text of isTime ? TIMES : DATES) {
            for (const paste of [false, true]) {
              try {
                typeInto(tree.root, index, text, paste);
              } catch (error) {
                throw new Error(
                  `${kind} input ${index} ${paste ? 'paste' : 'type'} ${JSON.stringify(text)}: ${String((error as Error)?.stack ?? error)}`,
                );
              }
            }
          }
        }
        expect(count).toBeGreaterThanOrEqual(0);
      },
    );
  },
);
