// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useRejectedEntryValidity.test.tsx
 * @input Uses vitest, @testing-library/react, user-event,
 *   useRejectedEntryValidity
 * @output Tests for the shared form wiring of a member's rejected entry: its
 *   form listeners, which presses count, the stopped submit event, and what
 *   it leaves to the app and the browser
 * @position Testing; validates Field/useRejectedEntryValidity.ts. The
 *   members' own suites cover the behavior in each input.
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  commitRejectedEntryValidity,
  rejectedEntryMessage,
  useRejectedEntryValidity,
} from './useRejectedEntryValidity';

interface MemberProps {
  label: string;
  message?: string | null;
  form?: string;
  isRequired?: boolean;
  commitRejectedEntry?: () => boolean;
}

const rejectNothing = () => false;

function Member({
  label,
  message = null,
  form,
  isRequired,
  commitRejectedEntry = rejectNothing,
}: MemberProps) {
  const validity = useRejectedEntryValidity({
    message,
    isInGroup: false,
    alertMessage: '',
    commitRejectedEntry,
  });
  return (
    <>
      <input
        aria-label={label}
        ref={validity.controlRef}
        form={form}
        required={isRequired}
      />
      <div role="alert">{validity.alertMessage}</div>
    </>
  );
}

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

function recordInvalid(control: HTMLElement): Event[] {
  const events: Event[] = [];
  control.addEventListener('invalid', event => events.push(event));
  return events;
}

afterEach(() => vi.restoreAllMocks());

describe('useRejectedEntryValidity', () => {
  it('adds one set of form listeners for the members of a form, and removes it with the last member', () => {
    const add = vi.spyOn(HTMLFormElement.prototype, 'addEventListener');
    const remove = vi.spyOn(HTMLFormElement.prototype, 'removeEventListener');
    const count = (spy: typeof add) =>
      spy.mock.calls.filter(
        ([type, , capture]) => type === 'submit' && capture === true,
      ).length;
    const tree = (labels: string[], message: string | null = null) => (
      <form>
        {labels.map(label => (
          <Member key={label} label={label} message={message} />
        ))}
      </form>
    );
    const {rerender} = render(tree(['First', 'Second']));
    expect(count(add)).toBe(1);
    rerender(tree(['First']));
    expect(count(remove)).toBe(0);
    rerender(tree([]));
    expect([count(add), count(remove)]).toEqual([1, 1]);

    rerender(tree(['First']));
    rerender(tree(['First'], 'Rejected'));
    rerender(tree([], 'Rejected'));
    expect(count(add)).toBe(count(remove));
  });

  it('counts a press on a submit button that belongs to the form from outside it', async () => {
    render(
      <>
        <form id="outside-submitter">
          <Member label="First" message="Rejected" />
        </form>
        <button type="submit" form="outside-submitter">
          Save
        </button>
        <button type="button">Other</button>
      </>,
    );
    const events = recordInvalid(input('First'));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', {name: 'Save'}));
    expect(events.map(event => event.defaultPrevented)).toEqual([true]);
    expect(input('First')).toHaveFocus();
  });

  it('reports each key again when a second Enter comes before a new task ends the first', () => {
    render(
      <form>
        <Member label="First" message="Rejected" />
        <button type="submit">Save</button>
      </form>,
    );
    const control = input('First');
    const save = screen.getByRole('button', {name: 'Save'});
    act(() => control.focus());
    // Enter in a field clicks the form's default button.
    const pressEnter = () => {
      fireEvent.keyDown(control, {key: 'Enter'});
      fireEvent.keyPress(control, {key: 'Enter', charCode: 13});
      fireEvent.click(save);
    };
    pressEnter();
    expect(screen.getByRole('alert').textContent).toBe('Rejected\u00A0');
    pressEnter();
    expect(screen.getByRole('alert').textContent).toBe('Rejected');
    // Another key is a new gesture too: Space on the button clicks it.
    fireEvent.keyDown(save, {key: ' '});
    fireEvent.click(save);
    expect(screen.getByRole('alert').textContent).toBe('Rejected\u00A0');
  });

  it('lets only the first rejected member report, and passes a control that takes no part in validation', async () => {
    render(
      <form>
        <input
          aria-label="Read only"
          readOnly
          ref={control => control?.setCustomValidity('Not validated')}
        />
        <Member label="First" message="Rejected" />
        <Member label="Second" message="Rejected" />
        <button type="submit">Save</button>
      </form>,
    );
    const user = userEvent.setup();
    const save = screen.getByRole('button', {name: 'Save'});
    await user.click(save);
    expect(input('First')).toHaveFocus();

    // An app cancels the first member's event before the member hears it.
    const cancel = (event: Event) => event.preventDefault();
    input('First').addEventListener('invalid', cancel, true);
    await user.click(save);
    expect(save).toHaveFocus();
  });

  it('stops the submit event of an entry that a member rejects there: the form does not hear it, a capture listener above does', () => {
    const onSubmit = vi.fn();
    const commitRejectedEntry = vi.fn(() => true);
    render(
      <form onSubmit={onSubmit}>
        <Member label="First" commitRejectedEntry={commitRejectedEntry} />
      </form>,
    );
    const form = input('First').form as HTMLFormElement;
    const onForm = vi.fn();
    const above: Event[] = [];
    form.addEventListener('submit', onForm);
    form.addEventListener('submit', onForm, true);
    const record = (event: Event) => above.push(event);
    document.addEventListener('submit', record, true);
    const invalid = recordInvalid(input('First'));
    act(() => form.requestSubmit());
    document.removeEventListener('submit', record, true);

    expect(commitRejectedEntry).toHaveBeenCalledTimes(1);
    expect(above.map(event => event.defaultPrevented)).toEqual([true]);
    expect(onForm).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(invalid).toHaveLength(0);
  });

  it('writes a commit at once, and keeps the custom validity of an app on a control it never marked', () => {
    const {rerender} = render(<Member label="First" />);
    const control = input('First');
    control.setCustomValidity('Set by the app');
    rerender(<Member label="First" message={null} />);
    expect(control.validationMessage).toBe('Set by the app');

    commitRejectedEntryValidity(control, null);
    expect(control.validationMessage).toBe('Set by the app');

    commitRejectedEntryValidity(control, 'Rejected');
    expect(control.validationMessage).toBe('Rejected');
    rerender(<Member label="First" message="Rejected" />);
    rerender(<Member label="First" />);
    expect(control.validity.valid).toBe(true);
  });

  it("leaves a failure of the browser's own constraint to the browser in a person's submission", async () => {
    render(
      <form>
        <Member label="First" isRequired />
        <button type="submit">Save</button>
      </form>,
    );
    const events = recordInvalid(input('First'));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', {name: 'Save'}));
    expect(events.map(event => event.defaultPrevented)).toEqual([false]);
  });

  it('takes the caller error message only from an error status that has one', () => {
    const own = 'Invalid number';
    expect(rejectedEntryMessage(own, undefined)).toBe(own);
    expect(rejectedEntryMessage(own, {type: 'error'})).toBe(own);
    expect(rejectedEntryMessage(own, {type: 'warning', message: 'Low'})).toBe(
      own,
    );
    expect(rejectedEntryMessage(own, {type: 'error', message: 'Whole'})).toBe(
      'Whole',
    );
  });
});
