// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateInput.submission.test.tsx
 * @input Uses vitest, Testing Library, user-event, DateInput, and the shared
 *   rejected-entry submission suite
 * @output Tests for a rejected date in a native form: the custom validity of
 *   the text input and of the native control, the submissions they stop, and
 *   the Enter that the text input holds back
 * @position Testing; validates DateInput.tsx, NativeDateField.tsx, and
 *   useTypedDate.ts form-submission behavior
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import type {FormEvent} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {getButton} from '../__tests__/fastRoleQueries';
import {describeRejectedEntrySubmission} from '../Field/rejectedEntrySubmission.render-testing';
import type {ISODateString} from '../utils';
import {DateInput, type DateInputProps} from './DateInput';
import {resetDateSegmentProbe} from './nativeDateSegments';

describeRejectedEntrySubmission({
  renderMember: props => (
    <DateInput label="Date" onChange={() => {}} {...props} />
  ),
  role: 'combobox',
  rejectedText: 'tomorrowish',
  validText: '01/15/2024',
  message: 'Invalid date',
  busyProps: {isLoading: true},
  holdsEnterBack: true,
});

function renderInForm(props: Partial<DateInputProps> = {}) {
  const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
  const tree = (fieldProps: Partial<DateInputProps>) => (
    <form onSubmit={onSubmit}>
      <DateInput label="Date" onChange={() => {}} {...fieldProps} />
      <button type="submit">Save</button>
    </form>
  );
  const view = render(tree(props));
  const form = view.container.querySelector('form') as HTMLFormElement;
  const rerender = (next: Partial<DateInputProps>) => view.rerender(tree(next));
  return {form, onSubmit, rerender, user: userEvent.setup()};
}

describe('DateInput typed date in a native form', () => {
  const input = () => screen.getByRole<HTMLInputElement>('combobox');

  it('fails validation as soon as a complete date that it rejects shows, and only at a commit under blur-or-enter', async () => {
    const {user, rerender} = renderInForm();
    await user.type(input(), '02/31/202');
    expect(input().validity.valid).toBe(true);
    await user.type(input(), '6');
    expect(input().validationMessage).toBe('Enter a real date');

    rerender({entryErrorBehavior: 'blur-or-enter'});
    await user.clear(input());
    await user.type(input(), '02/31/2026');
    expect(input().validity.valid).toBe(true);
    await user.keyboard('{Enter}');
    expect(input().validity.customError).toBe(true);
  });

  it.each([
    ['incomplete', '1/5/2', 'Invalid date'],
    [
      'out of range',
      '01/15/2030',
      'Enter a date on or before December 31, 2026',
    ],
  ])(
    'stops requestSubmit() and a press on Save for %s text, and each Enter there starts no submission',
    async (_kind, text, message) => {
      const {form, onSubmit, user} = renderInForm({
        max: '2026-12-31',
        entryErrorBehavior: 'blur-or-enter',
      });
      const invalid: Event[] = [];
      await user.type(input(), text);
      input().addEventListener('invalid', event => invalid.push(event));
      act(() => form.requestSubmit());
      expect(onSubmit).not.toHaveBeenCalled();
      expect(input().validationMessage).toBe(message);
      expect(invalid).toHaveLength(0);

      // The field holds each Enter on this text back, so nothing validates.
      await user.keyboard('{Enter}{Enter}');
      expect(invalid).toHaveLength(0);
      await user.click(screen.getByRole('button', {name: 'Save'}));
      expect(invalid.map(event => event.defaultPrevented)).toEqual([true]);
      expect(input()).toHaveFocus();
      expect(onSubmit).not.toHaveBeenCalled();
    },
  );

  it('judges no empty text and no date at the submit event, and commits neither', async () => {
    const onChange = vi.fn();
    const {form, onSubmit, user} = renderInForm({
      onChange,
      value: '2024-01-15',
    });
    await user.clear(input());
    act(() => form.requestSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();

    // Text that only the fallback reader reads waits for Enter or blur.
    await user.type(input(), '15/01/2025');
    act(() => form.requestSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onChange).not.toHaveBeenCalled();
    expect(input()).toHaveValue('15/01/2025');
  });

  it('submits text of invisible characters only, which a commit drops with no rejection', async () => {
    const {form, onSubmit, user} = renderInForm();
    await user.type(input(), '\u200B\u200B');
    act(() => form.requestSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(input().validity.valid).toBe(true);
    expect(screen.queryByText('Invalid date')).toBeNull();
  });

  it('keeps kept text out of validation while disabled or busy, and stops no submission then', async () => {
    const {form, onSubmit, user, rerender} = renderInForm();
    await user.type(input(), 'tomorrowish');
    await user.tab();
    expect(input().validity.customError).toBe(true);
    for (const lock of [{isLoading: true}, {isDisabled: true}]) {
      rerender(lock);
      expect(input()).toHaveValue('tomorrowish');
      expect(input().validity.customError).toBe(false);
      act(() => form.requestSubmit());
    }
    expect(onSubmit).toHaveBeenCalledTimes(2);
    rerender({});
    expect(input().validationMessage).toBe('Invalid date');
  });

  it('writes the caller error message at the commit, before React renders again', async () => {
    const status = {type: 'error', message: 'Pick a working day'} as const;
    const {user} = renderInForm({status});
    await user.type(input(), 'tomorrowish');
    let atKeyDown = '';
    act(() => {
      fireEvent.keyDown(input(), {key: 'Enter'});
      atKeyDown = input().validationMessage;
    });
    expect(atKeyDown).toBe('Pick a working day');
  });

  it('keeps the custom error through an edit that keeps the rejection', async () => {
    const {user} = renderInForm();
    await user.type(input(), 'tomorrowish{Enter}');
    expect(input().validity.customError).toBe(true);
    await user.type(input(), 'x');
    expect(input()).toHaveValue('tomorrowishx');
    expect(input().validationMessage).toBe('Invalid date');
  });

  it('clears the custom error when a calendar pick or a new value replaces the text', async () => {
    const {user, rerender} = renderInForm({value: '2026-01-10'});
    await user.clear(input());
    await user.type(input(), 'tomorrowish{Enter}');
    expect(input().validity.customError).toBe(true);
    await user.click(getButton(/January 15, 2026/));
    expect(input()).not.toHaveValue('tomorrowish');
    expect(input().validity.valid).toBe(true);

    await user.clear(input());
    await user.type(input(), 'tomorrowish{Enter}');
    expect(input().validity.customError).toBe(true);
    rerender({value: '2024-01-15'});
    expect(input()).not.toHaveValue('tomorrowish');
    expect(input().validity.valid).toBe(true);
  });

  // After a commit keeps rejected text, an edit keeps the shown rejection
  // until the text is a complete date. The browser validates before a commit
  // can read the text. This test pins a recorded gap: it changes when the gap
  // closes.
  it('stops requestSubmit() with the shown rejection while an edit holds text that only a commit reads as a date', async () => {
    const onChange = vi.fn();
    const {form, onSubmit, user} = renderInForm({onChange});
    await user.type(input(), 'tomorrowish{Enter}');
    fireEvent.change(input(), {target: {value: '15/01/2025'}});
    expect(input().validationMessage).toBe('Invalid date');
    act(() => form.requestSubmit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', {name: 'Save'}));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('DateInput native control in a native form', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetDateSegmentProbe();
  });
  const native = () =>
    document.querySelector('input[type="date"]') as HTMLInputElement;
  const RANGE = {
    presentation: 'native',
    value: '2026-03-10' as ISODateString,
    max: '2026-12-31' as ISODateString,
  } as const;
  const MESSAGE = 'Enter a date on or before December 31, 2026';

  it("leaves a refused date to the browser's own range check until Enter shows its rejection", async () => {
    const {onSubmit, user} = renderInForm(RANGE);
    await user.click(native());
    fireEvent.change(native(), {target: {value: '2027-01-05'}});
    expect(native().validity.rangeOverflow).toBe(true);
    expect(native().validity.customError).toBe(false);

    const invalid: Event[] = [];
    native().addEventListener('invalid', event => invalid.push(event));
    let atKeyDown = '';
    act(() => {
      fireEvent.keyDown(native(), {key: 'Enter'});
      atKeyDown = native().validationMessage;
    });
    expect(atKeyDown).toBe(MESSAGE);
    await user.keyboard('{Enter}');
    expect(invalid.map(event => event.defaultPrevented)).toEqual([true]);
    expect(native()).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not stop a submission once blur restores the committed date, though the message stays', async () => {
    const {onSubmit, user, rerender} = renderInForm(RANGE);
    await user.click(native());
    fireEvent.change(native(), {target: {value: '2027-01-05'}});
    fireEvent.keyDown(native(), {key: 'Enter'});
    expect(native().validity.customError).toBe(true);
    await user.click(screen.getByRole('button', {name: 'Save'}));
    expect(native().value).toBe('2026-03-10');
    expect(native().validity.valid).toBe(true);
    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledTimes(1);

    // A caller message that arrives for the shown rejection changes nothing.
    rerender({...RANGE, status: {type: 'error', message: 'Too late'}});
    expect(screen.getByText('Too late')).toBeInTheDocument();
    expect(native().validity.valid).toBe(true);
  });

  it('stops requestSubmit() for a date that dateConstraints refuses and the browser accepts, and takes the caller error message', async () => {
    const status = {type: 'error', message: 'Pick a working day'} as const;
    const {form, onSubmit, user} = renderInForm({
      presentation: 'native',
      dateConstraints: [() => false],
      status,
    });
    await user.click(native());
    fireEvent.change(native(), {target: {value: '2026-03-15'}});
    expect(native().validity.valid).toBe(true);
    let atSubmit = '';
    act(() => {
      form.requestSubmit();
      atSubmit = native().validationMessage;
    });
    expect(atSubmit).toBe('Pick a working day');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(native().validationMessage).toBe('Pick a working day');
  });

  it('holds no refused date after a blur while the field is busy', async () => {
    const props = {
      presentation: 'native',
      dateConstraints: [() => false],
    } as const;
    const {form, onSubmit, user, rerender} = renderInForm(props);
    await user.click(native());
    fireEvent.change(native(), {target: {value: '2026-03-15'}});
    rerender({...props, isLoading: true});
    fireEvent.blur(native());
    rerender(props);
    act(() => form.requestSubmit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(native().validity.valid).toBe(true);
  });

  it('carries no custom error while busy or disabled, or once a new value ends the rejection', async () => {
    const {user, rerender} = renderInForm(RANGE);
    await user.click(native());
    fireEvent.change(native(), {target: {value: '2027-01-05'}});
    fireEvent.keyDown(native(), {key: 'Enter'});
    expect(native().validity.customError).toBe(true);
    for (const lock of [{isLoading: true}, {isDisabled: true}]) {
      rerender({...RANGE, ...lock});
      expect(native().validity.customError).toBe(false);
      rerender(RANGE);
      expect(native().validity.customError).toBe(true);
    }
    rerender({...RANGE, value: '2026-04-01'});
    expect(native().validity.customError).toBe(false);
    fireEvent.keyDown(native(), {key: 'Enter'});
    expect(native().validity.customError).toBe(false);
  });
});
