// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateTimeInput.submission.test.tsx
 * @input Uses vitest, Testing Library, user-event, DateTimeInput, and the
 *   shared rejected-entry submission suite
 * @output Tests for a rejected date or time in a native form: the custom
 *   validity of each segment's control, the submissions they stop, and the
 *   segment that takes focus
 * @position Testing; validates DateTimeInput.tsx, NativeDateSegment.tsx, and
 *   NativeTimeSegment.tsx form-submission behavior
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import type {FormEvent} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {resetDateSegmentProbe} from '../DateInput/nativeDateSegments';
import {describeRejectedEntrySubmission} from '../Field/rejectedEntrySubmission.render-testing';
import {
  DateTimeInput,
  type DateTimeInputProps,
  type ISODateTimeString,
} from './DateTimeInput';

const VALUE = '2026-03-15T10:00' as ISODateTimeString;

describe('DateTimeInput date segment', () => {
  describeRejectedEntrySubmission({
    renderMember: props => (
      <DateTimeInput label="Starts" onChange={() => {}} {...props} />
    ),
    role: 'combobox',
    rejectedText: 'tomorrowish',
    validText: '01/15/2024',
    message: 'Invalid date',
    busyProps: {isLoading: true},
    holdsEnterBack: true,
    inGroup: false,
  });
});

describe('DateTimeInput time segment', () => {
  describeRejectedEntrySubmission({
    renderMember: props => (
      <DateTimeInput
        label="Starts"
        value={VALUE}
        onChange={() => {}}
        {...props}
      />
    ),
    role: 'textbox',
    rejectedText: '25:99',
    validText: '11:15 AM',
    message: 'Invalid time',
    busyProps: {isLoading: true},
    inGroup: false,
  });
});

function renderInForm(props: Partial<DateTimeInputProps> = {}) {
  const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
  const tree = (fieldProps: Partial<DateTimeInputProps>) => (
    <form onSubmit={onSubmit}>
      <DateTimeInput label="Starts" onChange={() => {}} {...fieldProps} />
      <button type="submit">Save</button>
    </form>
  );
  const view = render(tree(props));
  const form = view.container.querySelector('form') as HTMLFormElement;
  const save = screen.getByRole('button', {name: 'Save'});
  const rerender = (next: Partial<DateTimeInputProps>) =>
    view.rerender(tree(next));
  return {form, save, onSubmit, rerender, user: userEvent.setup()};
}

const invalidControls = (form: HTMLFormElement) =>
  Array.from(form.elements).filter(
    control => !(control as HTMLInputElement).validity.valid,
  );

describe('DateTimeInput segments in a native form', () => {
  const date = () => screen.getByRole<HTMLInputElement>('combobox');
  const time = () => screen.getByRole<HTMLInputElement>('textbox');

  it('fails validation on the segment that holds the rejected entry, and never on the hidden input', async () => {
    const {form, save, onSubmit, user} = renderInForm({
      value: VALUE,
      ...{name: 'starts'},
    });
    await user.type(time(), '25:99');
    await user.click(save);
    expect(invalidControls(form)).toEqual([time()]);
    expect(time().validationMessage).toBe('Invalid time');
    expect(time()).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(time());
    await user.type(time(), '11:15 AM');
    await user.clear(date());
    await user.type(date(), 'tomorrowish');
    await user.click(save);
    expect(form.querySelector('input[type="hidden"]')).not.toBeNull();
    expect(invalidControls(form)).toEqual([date()]);
    expect(date()).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('with both segments rejected, each carries its own message and the date segment takes focus', async () => {
    const {form, save, onSubmit, user} = renderInForm({value: VALUE});
    await user.clear(date());
    await user.type(date(), 'tomorrowish');
    await user.type(time(), '25:99');
    await user.click(save);
    expect(invalidControls(form)).toEqual([date(), time()]);
    expect(date().validationMessage).toBe('Invalid date');
    expect(time().validationMessage).toBe('Invalid time');
    expect(date()).toHaveFocus();

    // The time segment still stops the submission after the date is right.
    await user.clear(date());
    await user.type(date(), '03/16/2026{Enter}');
    await user.click(save);
    expect(invalidControls(form)).toEqual([time()]);
    expect(time()).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('repeats the time message through the alert of the time segment for Enter again', async () => {
    const {onSubmit, user} = renderInForm({value: VALUE});
    // The field's own alerts, without the shared live region of its status.
    const alerts = () =>
      screen
        .getAllByRole('alert')
        .filter(alert => !alert.hasAttribute('data-astryx-live-region'))
        .map(alert => alert.textContent)
        .filter(Boolean);
    await user.type(time(), '25:99{Enter}');
    expect(alerts()).toEqual([]);
    await user.keyboard('{Enter}');
    expect(alerts()).toEqual(['Invalid time\u00A0']);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('moves focus from the time segment to a rejected date segment for Enter there', async () => {
    const {onSubmit, user} = renderInForm({value: VALUE});
    await user.clear(date());
    await user.type(date(), 'tomorrowish');
    await user.type(time(), '11:15 AM{Enter}');
    expect(date()).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('writes no custom error at the blur of a busy field that holds rejected time text', async () => {
    const props = {value: VALUE, entryErrorBehavior: 'blur-or-enter'} as const;
    const {user, rerender} = renderInForm(props);
    await user.type(time(), '25:99');
    rerender({...props, isLoading: true});
    fireEvent.blur(time());
    expect(time().validity.customError).toBe(false);
    rerender(props);
    expect(time().validationMessage).toBe('Invalid time');
  });

  it('stops the form that the form attribute names for a rejected time', async () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <>
        <form id="details" onSubmit={onSubmit} />
        <DateTimeInput
          label="Starts"
          value={VALUE}
          onChange={() => {}}
          {...{form: 'details'}}
        />
      </>,
    );
    const form = document.getElementById('details') as HTMLFormElement;
    await userEvent.setup().type(time(), '25:99');
    act(() => form.requestSubmit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(time().validationMessage).toBe('Invalid time');
  });
});

describe('DateTimeInput native segments in a native form', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetDateSegmentProbe();
  });
  const nativeDate = () =>
    document.querySelector('input[type="date"]') as HTMLInputElement;
  const nativeTime = () =>
    document.querySelector('input[type="time"]') as HTMLInputElement;
  const NATIVE = {presentation: 'native'} as const;

  it('stops requestSubmit() for a native date that dateConstraints refuses, until blur restores the committed date', () => {
    const {form, onSubmit} = renderInForm({
      ...NATIVE,
      dateConstraints: [() => false],
    });
    act(() => nativeDate().focus());
    fireEvent.change(nativeDate(), {target: {value: '2026-03-15'}});
    expect(nativeDate().validity.valid).toBe(true);
    act(() => form.requestSubmit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(nativeDate().validationMessage).toBe('Enter an available date');
    expect(invalidControls(form)).toEqual([nativeDate()]);

    act(() => nativeDate().blur());
    expect(nativeDate().validity.valid).toBe(true);
    act(() => form.requestSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('fails validation with the time message while the native time control holds a time outside the range', () => {
    const {form, onSubmit} = renderInForm({
      ...NATIVE,
      value: VALUE,
      min: '2026-03-15T09:00' as ISODateTimeString,
      max: '2026-03-15T17:00' as ISODateTimeString,
    });
    act(() => nativeTime().focus());
    fireEvent.change(nativeTime(), {target: {value: '08:00'}});
    // The segment shows this rejection at the change, with no commit.
    expect(screen.getByText('Invalid time')).toBeInTheDocument();
    expect(nativeTime().validity.rangeUnderflow).toBe(true);
    expect(nativeTime().validationMessage).toBe('Invalid time');
    act(() => form.requestSubmit());
    expect(onSubmit).not.toHaveBeenCalled();

    act(() => nativeTime().blur());
    expect(nativeTime().value).toBe('10:00');
    expect(nativeTime().validity.valid).toBe(true);
  });
});
