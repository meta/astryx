// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file InputGroup.memberRejection.test.tsx
 * @input Uses vitest, @testing-library/react, InputGroup, InputGroupText, NumberInput, TimeInput, DateInput, DateTimeInput, TextInput
 * @output Tests for a grouped input's own rejection shown as the group's status
 * @position Test file; validates InputGroup.tsx with Field/useEntryErrorReport.ts
 */

import type {ReactElement} from 'react';
import {afterEach, describe, expect, it} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {InputGroup, type InputGroupProps} from './InputGroup';
import {InputGroupText} from './InputGroupText';
import {DateInput} from '../DateInput/DateInput';
import {DateTimeInput} from '../DateTimeInput/DateTimeInput';
import {NumberInput, type NumberInputProps} from '../NumberInput/NumberInput';
import {TextInput} from '../TextInput/TextInput';
import {TimeInput} from '../TimeInput/TimeInput';
import {__resetLiveRegionsForTest} from '../hooks/useAnnounce';
import type {ISOTimeString} from '../utils/timeParser';

const NUMBER_MESSAGE = 'Invalid number';
const TIME_MESSAGE = 'Invalid time';
const noop = () => {};

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach(cleanup => cleanup());
  __resetLiveRegionsForTest();
});

/**
 * Records each announcement in order: each text that the shared assertive
 * live region shows, where a status announces, and each text that a field's
 * own alert shows, as `alert: <text>`.
 */
function recordAnnouncements(): string[] {
  const heard: string[] = [];
  let regionText = '';
  const alertTexts = new Map<Element, string>();
  const observer = new MutationObserver(() => {
    const text =
      document.querySelector('[data-astryx-live-region="assertive"]')
        ?.textContent ?? '';
    if (text !== regionText) {
      regionText = text;
      if (text) {
        heard.push(text);
      }
    }
    const alerts = document.querySelectorAll(
      '[role="alert"]:not([data-astryx-live-region])',
    );
    for (const alert of alerts) {
      const alertText = alert.textContent ?? '';
      if (alertText !== (alertTexts.get(alert) ?? '')) {
        alertTexts.set(alert, alertText);
        if (alertText) {
          heard.push(`alert: ${alertText}`);
        }
      }
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  cleanups.push(() => observer.disconnect());
  return heard;
}

/** Waits long enough for a late announcement to show. */
async function settle() {
  await act(async () => new Promise(resolve => setTimeout(resolve, 50)));
}

function query<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (element == null) {
    throw new Error(`Nothing matches ${selector}`);
  }
  return element;
}

const row = (name = 'Booking') => screen.getByRole('group', {name});
const groupStatus = () =>
  document.querySelector<HTMLElement>('.astryx-field-status');
const describedBy = (element: HTMLElement) =>
  element.getAttribute('aria-describedby')?.split(' ') ?? [];
const alertOf = (input: HTMLElement) =>
  input
    .closest('.astryx-number-input, .astryx-time-input, .astryx-date-input')
    ?.querySelector('[role="alert"]');

function numberField(props: Partial<NumberInputProps> = {}) {
  return (
    <NumberInput
      label="Seats"
      isLabelHidden
      value={7}
      onChange={noop}
      {...props}
    />
  );
}
function rejectNumber(name = /Seats/): HTMLElement {
  const input = screen.getByRole('spinbutton', {name});
  fireEvent.focus(input);
  fireEvent.change(input, {target: {value: '1a'}});
  fireEvent.blur(input);
  return input;
}
const typedTime = (
  <TimeInput
    label="Start time"
    isLabelHidden
    presentation="text-input"
    onChange={noop}
  />
);
function rejectTypedTime(): HTMLElement {
  const input = screen.getByRole('textbox', {name: /Start time/});
  fireEvent.change(input, {target: {value: '25:99'}});
  fireEvent.blur(input);
  return input;
}

function grouped(member: ReactElement, props: Partial<InputGroupProps> = {}) {
  return (
    <InputGroup label="Booking" {...props}>
      <InputGroupText>For</InputGroupText>
      {member}
      <TextInput label="Note" isLabelHidden value="" onChange={noop} />
    </InputGroup>
  );
}

interface Member {
  element: ReactElement;
  message: string;
  reject: () => HTMLElement;
  fixedText: string;
}

const members: [string, Member][] = [
  [
    'NumberInput',
    {
      element: numberField(),
      message: NUMBER_MESSAGE,
      reject: rejectNumber,
      fixedText: '8',
    },
  ],
  [
    'a typed TimeInput',
    {
      element: typedTime,
      message: TIME_MESSAGE,
      reject: rejectTypedTime,
      fixedText: '',
    },
  ],
  [
    'a native TimeInput',
    {
      element: (
        <TimeInput
          label="Start time"
          isLabelHidden
          presentation="native"
          value={'09:00' as ISOTimeString}
          min={'08:00' as ISOTimeString}
          max={'17:00' as ISOTimeString}
          onChange={noop}
        />
      ),
      message: TIME_MESSAGE,
      reject: () => {
        const input = query<HTMLInputElement>('input[type="time"]');
        fireEvent.change(input, {target: {value: '18:00'}});
        return input;
      },
      fixedText: '10:00',
    },
  ],
  [
    'a typed DateInput',
    {
      element: <DateInput label="Start date" isLabelHidden onChange={noop} />,
      message: 'Invalid date',
      reject: () => {
        const input = screen.getByRole('combobox');
        fireEvent.change(input, {target: {value: 'tomorrowish'}});
        fireEvent.blur(input);
        return input;
      },
      fixedText: '',
    },
  ],
  [
    'a native DateInput',
    {
      element: (
        <DateInput
          label="Start date"
          isLabelHidden
          presentation="native"
          dateConstraints={[date => date.getDay() !== 0]}
          value={'2026-03-23'}
          onChange={noop}
        />
      ),
      message: 'Enter an available date',
      reject: () => {
        const input = query<HTMLInputElement>('input[type="date"]');
        fireEvent.change(input, {target: {value: '2026-03-22'}});
        fireEvent.blur(input);
        return input;
      },
      fixedText: '2026-03-24',
    },
  ],
];

describe('InputGroup member rejections', () => {
  it.each(members)(
    'shows the rejection of %s below the row as an error status, described and announced once, and clears it',
    async (_, {element, message, reject, fixedText}) => {
      const announced = recordAnnouncements();
      render(grouped(element));
      expect(groupStatus()).toBeNull();
      expect(row()).not.toHaveAttribute('data-status');

      const input = reject();
      const status = groupStatus();
      expect(status).toHaveTextContent(message);
      expect(row()).not.toContainElement(status);
      expect(
        row().compareDocumentPosition(status ?? document.body) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(row()).toHaveAttribute('data-status', 'error');
      const statusID = status?.id ?? '';
      expect(statusID).not.toBe('');
      expect(describedBy(row())).toContain(statusID);
      expect(describedBy(input)).toContain(statusID);
      const note = screen.getByRole('textbox', {name: /Note/});
      expect(describedBy(note)).toContain(statusID);
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(note).not.toHaveAttribute('aria-invalid');
      expect(alertOf(input)).toHaveTextContent('');
      await settle();
      expect(announced).toEqual([message]);

      fireEvent.change(input, {target: {value: fixedText}});
      expect(groupStatus()).toBeNull();
      expect(row()).not.toHaveAttribute('data-status');
      expect(describedBy(input)).not.toContain(statusID);
      expect(input).not.toHaveAttribute('aria-invalid');
      expect(alertOf(input)).toHaveTextContent('');
      await settle();
      expect(announced).toEqual([message]);
    },
  );

  it('moves the status to an earlier member that rejects later, and does not announce the first one again', async () => {
    const announced = recordAnnouncements();
    render(
      <InputGroup label="Booking">
        {typedTime}
        {numberField()}
      </InputGroup>,
    );
    const number = rejectNumber();
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    await settle();

    const time = rejectTypedTime();
    expect(groupStatus()).toHaveTextContent(TIME_MESSAGE);
    expect(alertOf(time)).toHaveTextContent('');
    expect(alertOf(number)).toHaveTextContent('');
    expect(time).toHaveAttribute('aria-invalid', 'true');
    expect(number).toHaveAttribute('aria-invalid', 'true');
    await settle();
    expect(announced).toEqual([NUMBER_MESSAGE, TIME_MESSAGE]);

    // The status announces the message that it newly shows.
    fireEvent.change(time, {target: {value: ''}});
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    expect(row()).toHaveAttribute('data-status', 'error');
    await settle();
    expect(announced).toEqual([NUMBER_MESSAGE, TIME_MESSAGE, NUMBER_MESSAGE]);
    expect(alertOf(number)).toHaveTextContent('');
  });

  it('keeps the status on the first member, and a later member announces once through its own alert', async () => {
    const announced = recordAnnouncements();
    render(
      <InputGroup label="Booking">
        {typedTime}
        {numberField()}
      </InputGroup>,
    );
    const time = rejectTypedTime();
    await settle();
    const number = rejectNumber();
    expect(groupStatus()).toHaveTextContent(TIME_MESSAGE);
    expect(alertOf(number)).toHaveTextContent(NUMBER_MESSAGE);
    expect(number).toHaveAttribute('aria-invalid', 'true');
    await settle();
    expect(announced).toEqual([TIME_MESSAGE, `alert: ${NUMBER_MESSAGE}`]);

    fireEvent.change(time, {target: {value: ''}});
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    expect(alertOf(number)).toHaveTextContent('');
    await settle();
    expect(announced).toEqual([
      TIME_MESSAGE,
      `alert: ${NUMBER_MESSAGE}`,
      NUMBER_MESSAGE,
    ]);
  });

  it('announces through the alert a rejection that changes no status, because the status shows the same words', async () => {
    const announced = recordAnnouncements();
    render(
      <InputGroup label="Booking">
        {numberField()}
        {numberField({label: 'Rows'})}
      </InputGroup>,
    );
    const rows = rejectNumber(/Rows/);
    await settle();
    const seats = rejectNumber();
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    expect(alertOf(seats)).toHaveTextContent(NUMBER_MESSAGE);
    expect(alertOf(rows)).toHaveTextContent('');
    await settle();
    expect(announced).toEqual([NUMBER_MESSAGE, `alert: ${NUMBER_MESSAGE}`]);
  });

  it('shows the first rejected member whose own error status does not take its message', () => {
    render(
      <InputGroup label="Booking">
        {numberField({status: {type: 'error', message: 'Pick 1 to 40 seats'}})}
        {typedTime}
      </InputGroup>,
    );
    const number = rejectNumber();
    expect(groupStatus()).toBeNull();
    const time = rejectTypedTime();
    expect(groupStatus()).toHaveTextContent(TIME_MESSAGE);
    expect(alertOf(time)).toHaveTextContent('');
    expect(alertOf(number)).toHaveTextContent(NUMBER_MESSAGE);
  });

  it('reads the tree order again when a member holds a rejection after a keyed reorder', () => {
    const time = (
      <TimeInput
        key="time"
        label="Start time"
        isLabelHidden
        presentation="text-input"
        onChange={noop}
      />
    );
    const number = (
      <NumberInput
        key="number"
        label="Seats"
        isLabelHidden
        value={7}
        onChange={noop}
      />
    );
    const members = (order: ReactElement[]) => (
      <InputGroup label="Booking">
        {order}
        <DateInput label="Start date" isLabelHidden onChange={noop} />
      </InputGroup>
    );
    const {rerender} = render(members([time, number]));
    rejectTypedTime();
    rejectNumber();
    expect(groupStatus()).toHaveTextContent(TIME_MESSAGE);

    rerender(members([number, time]));
    const dateInput = screen.getByRole('combobox');
    fireEvent.change(dateInput, {target: {value: 'tomorrowish'}});
    fireEvent.blur(dateInput);
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
  });

  it('keeps a group error status with a message shown, and the member alert announces the rejection', async () => {
    const announced = recordAnnouncements();
    render(
      grouped(numberField(), {
        status: {type: 'error', message: 'Check the booking'},
      }),
    );
    await settle();
    const input = rejectNumber();
    expect(groupStatus()).toHaveTextContent('Check the booking');
    expect(row()).toHaveAttribute('data-status', 'error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(alertOf(input)).toHaveTextContent(NUMBER_MESSAGE);
    await settle();
    expect(announced).toEqual([
      'Check the booking',
      `alert: ${NUMBER_MESSAGE}`,
    ]);
  });

  it('does not announce a shown rejection again when a group error status with a message takes its place', async () => {
    const announced = recordAnnouncements();
    const status = {type: 'error' as const, message: 'Check the booking'};
    const {rerender} = render(grouped(numberField()));
    const input = rejectNumber();
    await settle();
    rerender(grouped(numberField(), {status}));
    expect(groupStatus()).toHaveTextContent('Check the booking');
    expect(alertOf(input)).toHaveTextContent('');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await settle();
    expect(announced).toEqual([NUMBER_MESSAGE, 'Check the booking']);

    // The status announces the message that it newly shows.
    rerender(grouped(numberField()));
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    await settle();
    expect(announced).toEqual([
      NUMBER_MESSAGE,
      'Check the booking',
      NUMBER_MESSAGE,
    ]);
  });

  it.each<[string, NonNullable<InputGroupProps['status']>]>([
    ['an error status without a message', {type: 'error'}],
    ['a warning status', {type: 'warning', message: 'Seats are limited'}],
  ])(
    'shows the rejection in place of %s, and returns to it when the rejection clears',
    (_, status) => {
      render(grouped(numberField(), {status}));
      const input = rejectNumber();
      expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
      expect(row()).toHaveAttribute('data-status', 'error');
      expect(alertOf(input)).toHaveTextContent('');

      fireEvent.change(input, {target: {value: '8'}});
      expect(groupStatus()?.textContent ?? null).toBe(status.message ?? null);
      expect(row()).toHaveAttribute('data-status', status.type);
    },
  );

  it('shows no rejection of a disabled member, of a member in a disabled group, or of a member that unmounts', () => {
    const {rerender} = render(grouped(numberField()));
    rejectNumber();
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    rerender(grouped(numberField({isDisabled: true})));
    expect(groupStatus()).toBeNull();
    expect(row()).not.toHaveAttribute('data-status');

    rerender(grouped(numberField()));
    rejectNumber();
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    rerender(grouped(numberField(), {isDisabled: true}));
    expect(groupStatus()).toBeNull();

    rerender(grouped(numberField()));
    rejectNumber();
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    rerender(grouped(<InputGroupText>seats</InputGroupText>));
    expect(groupStatus()).toBeNull();
    expect(row()).not.toHaveAttribute('data-status');
  });

  it('shows no rejection of a busy member, and shows it again once the member is editable', () => {
    const dateField = (isLoading: boolean) => (
      <DateInput
        label="Start date"
        isLabelHidden
        isLoading={isLoading}
        onChange={noop}
      />
    );
    const {rerender} = render(grouped(dateField(false)));
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'tomorrowish'}});
    fireEvent.blur(input);
    expect(groupStatus()).toHaveTextContent('Invalid date');

    rerender(grouped(dateField(true)));
    expect(groupStatus()).toBeNull();
    expect(row()).not.toHaveAttribute('data-status');

    rerender(grouped(dateField(false)));
    expect(groupStatus()).toHaveTextContent('Invalid date');
  });

  it('shows a rejection in the nearest group only', () => {
    render(
      <InputGroup label="Trip">
        <InputGroupText>For</InputGroupText>
        <InputGroup label="Booking">{numberField()}</InputGroup>
      </InputGroup>,
    );
    rejectNumber();
    const statusID = groupStatus()?.id ?? '';
    expect(document.querySelectorAll('.astryx-field-status')).toHaveLength(1);
    expect(row()).toHaveAttribute('data-status', 'error');
    expect(describedBy(row())).toContain(statusID);
    expect(row('Trip')).not.toHaveAttribute('data-status');
    expect(describedBy(row('Trip'))).not.toContain(statusID);
  });

  it.each<
    [
      string,
      (status?: {type: 'error'; message: string}) => ReactElement,
      () => HTMLElement,
      string,
    ]
  >([
    [
      'a NumberInput',
      status => numberField({status}),
      rejectNumber,
      NUMBER_MESSAGE,
    ],
    [
      'a typed DateInput',
      status => (
        <DateInput
          label="Start date"
          isLabelHidden
          onChange={noop}
          status={status}
        />
      ),
      () => {
        const input = screen.getByRole('combobox');
        fireEvent.change(input, {target: {value: 'tomorrowish'}});
        fireEvent.blur(input);
        return input;
      },
      'Invalid date',
    ],
  ])(
    'does not announce the rejection of %s again when its own error status with a message arrives after the group announced it',
    async (_name, member, reject, message) => {
      const announced = recordAnnouncements();
      const status = {type: 'error' as const, message: 'Pick another entry'};
      const {rerender} = render(grouped(member()));
      const input = reject();
      await settle();
      expect(announced).toEqual([message]);

      // The member's own status takes the rejection and shows no message.
      rerender(grouped(member(status)));
      expect(groupStatus()).toBeNull();
      expect(input).toHaveAttribute('aria-invalid', 'true');
      await settle();
      expect(alertOf(input)).toHaveTextContent('');
      expect(announced).toEqual([message]);

      // The group's status shows the message again.
      rerender(grouped(member()));
      expect(groupStatus()).toHaveTextContent(message);
      await settle();
      expect(alertOf(input)).toHaveTextContent('');
      expect(announced.filter(text => text.startsWith('alert:'))).toEqual([]);
    },
  );

  it('shows no message under a member error status with a message, which keeps the alert', () => {
    render(
      grouped(
        numberField({status: {type: 'error', message: 'Pick 1 to 40 seats'}}),
      ),
    );
    const input = rejectNumber();
    expect(groupStatus()).toBeNull();
    expect(row()).not.toHaveAttribute('data-status');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(alertOf(input)).toHaveTextContent(NUMBER_MESSAGE);
  });

  it('shows the message below the row for a member with the tooltip status placement', () => {
    render(grouped(numberField({statusVariant: 'tooltip'})));
    const input = rejectNumber();
    expect(groupStatus()).toHaveTextContent(NUMBER_MESSAGE);
    expect(row()).not.toContainElement(groupStatus());
    expect(describedBy(input)).toContain(groupStatus()?.id);
  });

  it('leaves a DateTimeInput, which is not a group member, with its own status', () => {
    render(
      <InputGroup label="Booking">
        <DateTimeInput label="Starts" onChange={noop} />
      </InputGroup>,
    );
    const date = screen.getByRole('combobox');
    fireEvent.change(date, {target: {value: 'tomorrowish'}});
    fireEvent.blur(date);
    expect(groupStatus()).toHaveTextContent('Invalid date');
    expect(row()).toContainElement(groupStatus());
    expect(row()).not.toHaveAttribute('data-status');
  });
});
