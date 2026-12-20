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
import {useMemo, type FormEvent, type RefCallback} from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {mergeRefs} from '../utils/mergeRefs';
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
  isReadOnly?: boolean;
  isDescribedByMessage?: boolean;
  commitRejectedEntry?: () => boolean;
  callerRef?: RefCallback<HTMLInputElement>;
  /** A new key mounts a new control and keeps the rest of the member. */
  controlKey?: string;
}

const rejectNothing = () => false;

function Member({
  label,
  message = null,
  form,
  isRequired,
  isReadOnly,
  isDescribedByMessage = true,
  commitRejectedEntry = rejectNothing,
  callerRef,
  controlKey,
}: MemberProps) {
  const validity = useRejectedEntryValidity({
    message,
    isDescribedByMessage,
    alertMessage: '',
    commitRejectedEntry,
  });
  const controlRef = useMemo(
    () => mergeRefs(callerRef, validity.controlRef),
    [callerRef, validity.controlRef],
  );
  return (
    <>
      <input
        key={controlKey}
        aria-label={label}
        ref={controlRef}
        form={form}
        required={isRequired}
        readOnly={isReadOnly}
      />
      <div role="alert" ref={validity.validityRef}>
        {validity.alertMessage}
      </div>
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
  it('judges each member once for each submit event, while members join and leave the form', () => {
    const judge = vi.fn(() => false);
    const tree = (labels: string[]) => (
      <form onSubmit={event => event.preventDefault()}>
        {labels.map(label => (
          <Member key={label} label={label} commitRejectedEntry={judge} />
        ))}
      </form>
    );
    const {container, rerender} = render(tree(['First', 'Second']));
    const form = container.querySelector('form') as HTMLFormElement;
    act(() => form.requestSubmit());
    expect(judge).toHaveBeenCalledTimes(2);

    rerender(tree(['Second']));
    act(() => form.requestSubmit());
    expect(judge).toHaveBeenCalledTimes(3);

    // A form that lost its last member and gets a new one hears once again.
    rerender(tree([]));
    rerender(tree(['Third']));
    act(() => form.requestSubmit());
    expect(judge).toHaveBeenCalledTimes(4);
  });

  describe('while a rejection shows and clears', () => {
    const callerRef = vi.fn();
    const tree = (message: string | null, controlKey = 'a') => (
      <form>
        <Member
          controlKey={controlKey}
          label="First"
          message={message}
          callerRef={callerRef}
          commitRejectedEntry={() => true}
        />
      </form>
    );

    it("keeps the caller's ref attached", () => {
      callerRef.mockClear();
      const {rerender, unmount} = render(tree(null));
      const control = input('First');
      rerender(tree('Rejected'));
      expect(control.validationMessage).toBe('Rejected');
      rerender(tree(null));
      expect(control.validity.valid).toBe(true);
      expect(callerRef.mock.calls).toEqual([[control]]);
      unmount();
      expect(callerRef.mock.calls).toEqual([[control], [null]]);
    });

    it('keeps its submit listener before a capture listener that the app adds to the form after the member mounts', () => {
      const {rerender} = render(tree(null));
      const form = input('First').form as HTMLFormElement;
      const lateListener = vi.fn();
      form.addEventListener('submit', lateListener, true);
      rerender(tree('Rejected'));
      rerender(tree(null));
      act(() => form.requestSubmit());
      expect(lateListener).not.toHaveBeenCalled();
    });

    it('marks a control that mounts while the rejection stands', () => {
      const {rerender} = render(tree('Rejected'));
      rerender(tree('Rejected', 'b'));
      expect(input('First').validationMessage).toBe('Rejected');
    });
  });

  it('announces a later rejection once: the repeat ends with the rejection', () => {
    const tree = (message: string | null) => (
      <form>
        <Member label="First" message={message} />
        <button type="submit">Save</button>
      </form>
    );
    const {rerender} = render(tree('Rejected'));
    act(() => input('First').focus());
    fireEvent.keyDown(input('First'), {key: 'Enter'});
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(screen.getByRole('alert').textContent).toBe('Rejected\u00A0');
    rerender(tree(null));
    rerender(tree('Rejected'));
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('ends the repeat when the message changes, so the first message comes back without a repeat', () => {
    const tree = (message: string) => (
      <form>
        <Member label="First" message={message} />
        <button type="submit">Save</button>
      </form>
    );
    const {rerender} = render(tree('First message'));
    act(() => input('First').focus());
    fireEvent.keyDown(input('First'), {key: 'Enter'});
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(screen.getByRole('alert').textContent).toBe('First message\u00A0');
    rerender(tree('Second message'));
    rerender(tree('First message'));
    expect(screen.getByRole('alert').textContent).toBe('');
  });

  it('repeats the message when focus moves to a control that the message does not describe, and repeats nothing when the message describes it', async () => {
    const tree = (isDescribedByMessage: boolean) => (
      <form onSubmit={event => event.preventDefault()}>
        <Member
          label="First"
          message="Rejected"
          isDescribedByMessage={isDescribedByMessage}
        />
        <button type="submit">Save</button>
      </form>
    );
    const {rerender} = render(tree(true));
    const user = userEvent.setup();
    const save = screen.getByRole('button', {name: 'Save'});
    await user.click(save);
    expect(input('First')).toHaveFocus();
    expect(screen.getByRole('alert').textContent).toBe('');

    rerender(tree(false));
    await user.click(save);
    expect(input('First')).toHaveFocus();
    expect(screen.getByRole('alert').textContent).toBe('Rejected\u00A0');
  });

  it.each(['open', 'closed'] as const)(
    'counts a press on a submit button inside a shadow root that is %s',
    mode => {
      const host = document.createElement('div');
      document.body.append(host);
      const container = document.createElement('div');
      host.attachShadow({mode}).append(container);
      const {unmount} = render(
        <form onSubmit={event => event.preventDefault()}>
          <Member label="First" message="Rejected" />
          <button type="submit">Save</button>
        </form>,
        {container},
      );
      const control = container.querySelector('input') as HTMLInputElement;
      const events = recordInvalid(control);
      fireEvent.click(container.querySelector('button') as HTMLButtonElement);
      // The member cancels the event only for a press that it counts.
      expect(events.map(event => event.defaultPrevented)).toEqual([true]);
      unmount();
      host.remove();
    },
  );

  it('judges no member whose control takes no part in validation', () => {
    const judge = vi.fn(() => true);
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const {container} = render(
      <form onSubmit={onSubmit}>
        <Member label="First" commitRejectedEntry={judge} isReadOnly />
      </form>,
    );
    act(() =>
      (container.querySelector('form') as HTMLFormElement).requestSubmit(),
    );
    expect(judge).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('keeps the form listeners in place while the control detaches and attaches in one render, and removes them after the last member', async () => {
    const judge = vi.fn(() => false);
    const tree = (labels: string[]) => (
      <form onSubmit={event => event.preventDefault()}>
        {labels.map(label => (
          <Member
            key={label}
            label={label}
            commitRejectedEntry={judge}
            callerRef={() => {}}
          />
        ))}
      </form>
    );
    const {container, rerender} = render(tree(['First']));
    const form = container.querySelector('form') as HTMLFormElement;
    const lateListener = vi.fn((event: Event) =>
      event.stopImmediatePropagation(),
    );
    form.addEventListener('submit', lateListener, true);
    rerender(tree(['First']));
    act(() => form.requestSubmit());
    // The member still hears the event before the later listener stops it.
    expect(judge).toHaveBeenCalledTimes(1);

    // After the last member, the listeners go: a new member adds one set.
    form.removeEventListener('submit', lateListener, true);
    rerender(tree([]));
    await act(async () => Promise.resolve());
    rerender(tree(['Second']));
    act(() => form.requestSubmit());
    expect(judge).toHaveBeenCalledTimes(2);
  });

  it('counts a blur for the pointer press on the submit button, and for one submission only', async () => {
    const tree = (message: string | null) => (
      <>
        <form>
          <Member label="First" message={message} />
          <button type="submit">Save</button>
        </form>
        <input aria-label="Outside" />
      </>
    );
    const {rerender} = render(tree(null));
    const control = input('First');
    const save = screen.getByRole('button', {name: 'Save'});
    act(() => control.focus());
    fireEvent.pointerDown(save);
    commitRejectedEntryValidity(control, 'Rejected', save);
    rerender(tree('Rejected'));
    // A key outside the form is no new gesture in the form.
    fireEvent.keyDown(input('Outside'), {key: 'a'});
    fireEvent.click(save);
    expect(screen.getByRole('alert').textContent).toBe('');

    await act(async () => new Promise(resolve => setTimeout(resolve, 0)));
    fireEvent.click(save);
    expect(screen.getByRole('alert').textContent).toBe('Rejected\u00A0');
  });

  it('counts a blur for the pointer press when focus moves nowhere or to an element around the button, and not when it moves elsewhere', () => {
    const tree = (message: string | null) => (
      <form>
        <Member label="First" message={message} />
        <div tabIndex={-1} data-testid="around">
          <button type="submit">Save</button>
        </div>
        <input aria-label="Other" />
      </form>
    );
    const alertAfterPress = (focusTarget: () => Element | null) => {
      const {rerender, unmount} = render(tree(null));
      const control = input('First');
      const save = screen.getByRole('button', {name: 'Save'});
      act(() => control.focus());
      fireEvent.pointerDown(save);
      commitRejectedEntryValidity(control, 'Rejected', focusTarget());
      rerender(tree('Rejected'));
      fireEvent.click(save);
      const text = screen.getByRole('alert').textContent;
      unmount();
      return text;
    };
    expect(alertAfterPress(() => null)).toBe('');
    expect(alertAfterPress(() => screen.getByTestId('around'))).toBe('');
    expect(alertAfterPress(() => input('Other'))).toBe('Rejected\u00A0');
  });

  it('ends a pointer press at its click: a later blur belongs to no press', async () => {
    const tree = (message: string | null) => (
      <form>
        <Member label="First" message={message} />
        <button type="submit">Save</button>
      </form>
    );
    const {rerender} = render(tree(null));
    const control = input('First');
    const save = screen.getByRole('button', {name: 'Save'});
    act(() => control.focus());
    fireEvent.pointerDown(save);
    fireEvent.click(save);
    await act(async () => new Promise(resolve => setTimeout(resolve, 0)));
    // No key or pointer press comes before this blur or the click after it.
    commitRejectedEntryValidity(control, 'Rejected', save);
    rerender(tree('Rejected'));
    fireEvent.click(save);
    expect(screen.getByRole('alert').textContent).toBe('Rejected\u00A0');
  });

  it('records no press for a secondary button or a canceled pointer: a later blur to nowhere belongs to no press', () => {
    const tree = (message: string | null) => (
      <form>
        <Member label="First" message={message} />
        <button type="submit">Save</button>
      </form>
    );
    const alertAfter = (press: (save: HTMLElement) => void) => {
      const {rerender, unmount} = render(tree(null));
      const control = input('First');
      const save = screen.getByRole('button', {name: 'Save'});
      act(() => control.focus());
      press(save);
      commitRejectedEntryValidity(control, 'Rejected', null);
      rerender(tree('Rejected'));
      fireEvent.click(save);
      const text = screen.getByRole('alert').textContent;
      unmount();
      return text;
    };
    expect(alertAfter(save => fireEvent.pointerDown(save))).toBe('');
    expect(
      alertAfter(save =>
        save.dispatchEvent(
          new MouseEvent('pointerdown', {bubbles: true, button: 2}),
        ),
      ),
    ).toBe('Rejected\u00A0');
    expect(
      alertAfter(save => {
        fireEvent.pointerDown(save);
        fireEvent.pointerCancel(save);
      }),
    ).toBe('Rejected\u00A0');
  });

  it('handles no validation that script runs after a press whose default action an app prevented, or on a form that skips validation', () => {
    render(
      <form onSubmit={event => event.preventDefault()}>
        <Member label="First" message="Rejected" />
        <button type="submit">Save</button>
      </form>,
    );
    const control = input('First');
    const form = control.form as HTMLFormElement;
    const save = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Save',
    });
    act(() => control.focus());
    const events = recordInvalid(control);
    save.addEventListener('click', event => event.preventDefault(), {
      once: true,
    });
    fireEvent.click(save);
    form.checkValidity();
    expect(events.map(event => event.defaultPrevented)).toEqual([false]);

    form.noValidate = true;
    fireEvent.click(save);
    form.checkValidity();
    expect(events.map(event => event.defaultPrevented)).toEqual([false, false]);

    // jsdom validates for a formNoValidate button, which a browser does not.
    form.noValidate = false;
    save.formNoValidate = true;
    fireEvent.click(save);
    expect(events).toHaveLength(3);
    expect(events.some(event => event.defaultPrevented)).toBe(false);
    expect(screen.getByRole('alert').textContent).toBe('');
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
    // A held key repeats its keydown: the key reports once.
    const invalid = recordInvalid(control);
    fireEvent.keyDown(control, {key: 'Enter', repeat: true});
    fireEvent.keyPress(control, {key: 'Enter', charCode: 13, repeat: true});
    fireEvent.click(save);
    expect(invalid.map(event => event.defaultPrevented)).toEqual([true]);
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
