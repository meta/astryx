// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rejectedEntrySubmission.render-testing.tsx
 * @input Uses Testing Library, user-event, Vitest, InputGroup
 * @output Exports describeRejectedEntrySubmission, the shared suite for a
 *   member's rejected entry in a native form: its custom validity, the
 *   submissions it stops, and its report of a person's stopped submission
 * @position Test helper for the input-field members that reject entries. Each
 *   member's test file calls it with a render function and its entries.
 */

/* eslint-disable @astryx/no-hardcoded-i18n-string -- test fixture text */

import {describe, it, expect, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {FormEvent, ReactElement, ReactNode} from 'react';
import {InputGroup} from '../InputGroup';

export interface RejectedEntrySubmissionOptions {
  /** Renders the member with extra props merged into its required props. */
  renderMember: (props: Record<string, unknown>) => ReactElement;
  /** The ARIA role of the member's typed control. */
  role: 'spinbutton' | 'textbox' | 'combobox';
  /** Text that the member rejects at a commit and not before. */
  rejectedText: string;
  /** Text that the member accepts. */
  validText: string;
  /** The member's own rejection message. */
  message: string;
  /** Props that make the member busy, when it has a busy state. */
  busyProps?: Record<string, unknown>;
  /**
   * Whether Enter on typed text commits the text and starts no submission,
   * as a date field's Enter does. An Enter after accepted text, or after
   * kept unreadable text, then starts a submission.
   */
  holdsEnterBack?: boolean;
  /** Whether the member is InputGroup-compatible. Defaults to true. */
  inGroup?: boolean;
}

const NO_BREAK_SPACE = '\u00A0';
const nextTask = async () =>
  act(async () => new Promise(resolve => setTimeout(resolve, 0)));

/**
 * Shared suite for a member's rejected entry in a native form. jsdom shows no
 * validation bubble and ignores `formnovalidate`, so a canceled `invalid`
 * event stands for "no bubble" and the browser specs cover the rest.
 */
export function describeRejectedEntrySubmission({
  renderMember,
  role,
  rejectedText,
  validText,
  message,
  busyProps,
  holdsEnterBack = false,
  inGroup = true,
}: RejectedEntrySubmissionOptions): void {
  const control = (index = 0) =>
    screen.getAllByRole<HTMLInputElement>(role)[index];
  const alertOf = (input: HTMLElement) =>
    input.parentElement?.querySelector('[role="alert"]');
  /** The status of the InputGroup, which says a grouped member's rejection. */
  const groupStatus = () => document.querySelector('.astryx-field-status');
  /** The text of the elements that describe a control. */
  const describedBy = (input: HTMLElement) =>
    (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map(id => document.getElementById(id)?.textContent ?? '')
      .join(' ');

  function renderForm(children: ReactNode, formProps: object = {}) {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const tree = (fields: ReactNode) => (
      <form onSubmit={onSubmit} {...formProps}>
        {fields}
        <button type="submit">Save</button>
      </form>
    );
    const view = render(tree(children));
    const form = view.container.querySelector('form') as HTMLFormElement;
    const save = screen.getByRole('button', {name: 'Save'});
    const rerender = (fields: ReactNode) => view.rerender(tree(fields));
    return {form, save, onSubmit, rerender, user: userEvent.setup()};
  }

  /** Records each `invalid` event of a control. */
  function recordInvalid(input: HTMLElement): Event[] {
    const events: Event[] = [];
    input.addEventListener('invalid', event => events.push(event));
    return events;
  }

  describe('rejected entry in a native form', () => {
    it('fails constraint validation with its message once a commit reveals it, until an edit is valid', async () => {
      const {form, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), rejectedText);
      expect(control().validity.valid).toBe(true);
      expect(form.checkValidity()).toBe(true);
      expect(form.reportValidity()).toBe(true);

      await user.tab();
      expect(control().validity.customError).toBe(true);
      expect(control().validationMessage).toBe(message);
      expect(control().matches(':invalid')).toBe(true);
      expect(form.checkValidity()).toBe(false);
      expect(form.reportValidity()).toBe(false);

      await user.clear(control());
      await user.type(control(), validText);
      expect(control().validity.valid).toBe(true);
      expect(control().validationMessage).toBe('');
    });

    it('holds a custom error only while the field shows a rejection, after an edit in the update of a blur commit', async () => {
      const {user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), rejectedText);
      act(() => {
        fireEvent.blur(control());
        fireEvent.change(control(), {target: {value: validText}});
      });
      const showsRejection = control().getAttribute('aria-invalid') === 'true';
      expect(control().validity.customError).toBe(showsRejection);
    });

    it('writes the validity in the handler of the commit, before React renders again', async () => {
      const {user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), rejectedText);
      let atKeyDown = '';
      act(() => {
        fireEvent.keyDown(control(), {key: 'Enter'});
        atKeyDown = `${control().validationMessage}|${control().getAttribute('aria-invalid')}`;
      });
      expect(atKeyDown).toBe(`${message}|null`);
      expect(control()).toHaveAttribute('aria-invalid', 'true');
    });

    it('takes the caller error message as its validation message', async () => {
      const status = {type: 'error', message: 'Fix this entry'};
      const {user} = renderForm(renderMember({label: 'First', status}));
      await user.type(control(), rejectedText);
      await user.tab();
      expect(control().validationMessage).toBe('Fix this entry');
    });

    it('carries no custom error while disabled or busy', async () => {
      const {user, rerender} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), rejectedText);
      await user.tab();
      expect(control().validity.customError).toBe(true);
      if (busyProps != null) {
        rerender(renderMember({label: 'First', ...busyProps}));
        expect(control().validity.customError).toBe(false);
        rerender(renderMember({label: 'First'}));
        expect(control().validity.customError).toBe(true);
      }
      rerender(renderMember({label: 'First', isDisabled: true}));
      expect(control().validity.customError).toBe(false);
      expect(control().validationMessage).toBe('');
    });

    // An entry that is not committed is judged at blur, at Enter, or at the
    // submit event. A committed one fails validation whatever the trigger.
    const stoppedSubmissions = [
      ['a submit-button press', 'not committed'],
      ['Enter', 'not committed'],
      ['requestSubmit()', 'not committed'],
      ['a submit-button press', 'committed'],
    ] as const;
    it.each(
      // A field that holds Enter back starts no submission with it.
      stoppedSubmissions.filter(
        ([trigger]) => !(holdsEnterBack && trigger === 'Enter'),
      ),
    )('stops %s with an entry that is %s', async (trigger, commitState) => {
      const {form, save, onSubmit, user} = renderForm(
        renderMember({label: 'First'}),
      );
      await user.type(control(), rejectedText);
      if (commitState === 'committed') {
        await user.tab();
        await user.click(control());
      }
      if (trigger === 'a submit-button press') {
        await user.click(save);
      } else if (trigger === 'Enter') {
        await user.keyboard('{Enter}');
      } else {
        act(() => form.requestSubmit());
      }
      expect(onSubmit).not.toHaveBeenCalled();
      expect(control().validationMessage).toBe(message);
      expect(control()).toHaveAttribute('aria-invalid', 'true');
    });

    it('writes the validity at the submit event, before React renders again', async () => {
      const {form, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), rejectedText);
      let atSubmit = '';
      act(() => {
        form.requestSubmit();
        // A script can validate in the task of its `requestSubmit()` call.
        atSubmit = `${control().validationMessage}|${form.checkValidity()}`;
      });
      expect(atSubmit).toBe(`${message}|false`);
    });

    it('stops the submit event before a capture listener that the app adds to the form after the field mounts', async () => {
      const {form, onSubmit, user} = renderForm(renderMember({label: 'First'}));
      const lateListener = vi.fn();
      form.addEventListener('submit', lateListener, true);
      await user.type(control(), rejectedText);
      act(() => form.requestSubmit());
      expect(lateListener).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('follows a caller error message that arrives while the rejection shows', async () => {
      const {user, rerender} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), `${rejectedText}{Enter}`);
      const status = {type: 'error', message: 'Fix this entry'};
      rerender(renderMember({label: 'First', status}));
      expect(control().validationMessage).toBe('Fix this entry');
      rerender(renderMember({label: 'First'}));
      expect(control().validationMessage).toBe(message);
    });

    it('submits a valid draft', async () => {
      const {save, onSubmit, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), validText);
      await user.keyboard(holdsEnterBack ? '{Enter}{Enter}' : '{Enter}');
      expect(onSubmit).toHaveBeenCalledTimes(1);
      await user.click(save);
      expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it('submits a noValidate form, and the control still reports its validity', async () => {
      const {form, save, onSubmit, user} = renderForm(
        renderMember({label: 'First'}),
        {noValidate: true},
      );
      await user.type(control(), rejectedText);
      act(() => form.requestSubmit());
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(control().validity.valid).toBe(true);
      await user.click(save);
      expect(onSubmit).toHaveBeenCalledTimes(2);
      expect(control().validationMessage).toBe(message);
    });

    it('submits from a formNoValidate submitter while the entry is not committed', async () => {
      const {form, onSubmit, user} = renderForm(
        <>
          {renderMember({label: 'First'})}
          <button type="submit" formNoValidate>
            Save draft
          </button>
        </>,
      );
      await user.type(control(), rejectedText);
      const saveDraft = screen.getByRole('button', {name: 'Save draft'});
      act(() => form.requestSubmit(saveDraft));
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it("moves focus to the first rejected field after a person's press, and cancels each invalid event", async () => {
      const {save, onSubmit, user} = renderForm(
        <>
          {renderMember({label: 'First'})}
          {renderMember({label: 'Second'})}
          {renderMember({label: 'Third'})}
        </>,
      );
      await user.type(control(1), rejectedText);
      await user.type(control(2), rejectedText);
      const events = [recordInvalid(control(1)), recordInvalid(control(2))];
      await user.click(save);
      expect(onSubmit).not.toHaveBeenCalled();
      expect(control(1)).toHaveFocus();
      expect(events.flat()).toHaveLength(2);
      expect(events.flat().every(event => event.defaultPrevented)).toBe(true);
      // Focus that moves reads the message as the field's description.
      expect(alertOf(control(1))).toHaveTextContent('');
    });

    it('cancels its event and moves no focus beside another invalid control', async () => {
      const {save, user} = renderForm(
        <>
          {renderMember({label: 'First'})}
          <input aria-label="Name" required />
        </>,
      );
      await user.type(control(), rejectedText);
      const own = recordInvalid(control());
      const other = recordInvalid(screen.getByLabelText('Name'));
      await user.click(save);
      expect(save).toHaveFocus();
      expect(own.map(event => event.defaultPrevented)).toEqual([true]);
      expect(other.map(event => event.defaultPrevented)).toEqual([false]);
    });

    it('moves no focus and repeats nothing after a form onInvalid that cancels', async () => {
      const onInvalid = vi.fn((event: FormEvent) => event.preventDefault());
      const {save, user} = renderForm(renderMember({label: 'First'}), {
        onInvalid,
      });
      await user.type(control(), rejectedText);
      await user.click(save);
      expect(onInvalid).toHaveBeenCalledTimes(1);
      expect(save).toHaveFocus();
      expect(alertOf(control())).toHaveTextContent('');
    });

    it('leaves a script call in another task to the browser', async () => {
      const {form, save, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), rejectedText);
      await user.click(save);
      expect(control()).toHaveFocus();
      act(() => save.focus());
      await nextTask();

      const events = recordInvalid(control());
      expect(form.reportValidity()).toBe(false);
      expect(form.checkValidity()).toBe(false);
      act(() => form.requestSubmit());
      expect(events.map(event => event.defaultPrevented)).toEqual([
        false,
        false,
        false,
      ]);
      expect(save).toHaveFocus();
    });

    it('leaves a validation in a handler of the key to the browser, and reports the key once', async () => {
      const {form, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), `${rejectedText}{Enter}`);
      form.addEventListener('keydown', () => form.reportValidity());
      const events = recordInvalid(control());
      await user.keyboard('{Enter}');
      expect(events.map(event => event.defaultPrevented)).toEqual([
        false,
        true,
      ]);
      expect(alertOf(control())?.textContent).toBe(message + NO_BREAK_SPACE);
    });

    it('repeats nothing for a key whose handler calls checkValidity() and prevents the default action', async () => {
      const {form, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), `${rejectedText}{Enter}`);
      form.addEventListener('keydown', event => {
        form.checkValidity();
        event.preventDefault();
      });
      const events = recordInvalid(control());
      await user.keyboard('{Enter}');
      expect(events.map(event => event.defaultPrevented)).toEqual([false]);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('repeats nothing for Enter when a click handler on Save calls checkValidity() and prevents the default action', async () => {
      const {form, save, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), `${rejectedText}{Enter}`);
      // Enter in a field clicks the form's default button.
      save.addEventListener('click', event => {
        form.checkValidity();
        event.preventDefault();
      });
      const events = recordInvalid(control());
      await user.keyboard('{Enter}');
      expect(events.map(event => event.defaultPrevented)).toEqual([false]);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('moves no focus for a press on Save whose handler calls checkValidity() and prevents the default action', async () => {
      const {form, save, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), rejectedText);
      await user.tab();
      save.addEventListener('click', event => {
        form.checkValidity();
        event.preventDefault();
      });
      const events = recordInvalid(control());
      await user.click(save);
      expect(events.map(event => event.defaultPrevented)).toEqual([false]);
      expect(save).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('repeats nothing for a click on Save whose handler calls checkValidity() and prevents the default action, while focus is in the field', async () => {
      const {form, save, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), `${rejectedText}{Enter}`);
      await nextTask();
      save.addEventListener('click', event => {
        form.checkValidity();
        event.preventDefault();
      });
      fireEvent.click(save);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('moves no focus during a checkValidity() call in a handler of the press, then stops the submission and moves focus once', async () => {
      const {form, save, onSubmit, user} = renderForm(
        renderMember({label: 'First'}),
      );
      await user.type(control(), rejectedText);
      await user.tab();
      let focusAfterCall: Element | null = null;
      save.addEventListener('click', () => {
        form.checkValidity();
        focusAfterCall = document.activeElement;
      });
      const events = recordInvalid(control());
      const onFocus = vi.fn();
      control().addEventListener('focus', onFocus);
      await user.click(save);
      expect(focusAfterCall).toBe(save);
      expect(events.map(event => event.defaultPrevented)).toEqual([
        false,
        true,
      ]);
      expect(onSubmit).not.toHaveBeenCalled();
      expect(control()).toHaveFocus();
      expect(onFocus).toHaveBeenCalledTimes(1);
    });

    it('announces the message again for each Enter in a field that shows its rejection', async () => {
      const {onSubmit, user} = renderForm(renderMember({label: 'First'}));
      await user.type(control(), `${rejectedText}{Enter}`);
      // The commit that reveals the rejection announces it.
      expect(alertOf(control())?.textContent).toBe('');
      await user.keyboard('{Enter}');
      expect(alertOf(control())?.textContent).toBe(message + NO_BREAK_SPACE);
      await user.keyboard('{Enter}');
      expect(alertOf(control())?.textContent).toBe(message);
      expect(control()).toHaveFocus();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('inside an InputGroup, stops the submission with the rejection message and takes focus, and the alert repeats nothing while the group shows the message', async ({
      skip,
    }) => {
      skip(!inGroup);
      const {save, onSubmit, user} = renderForm(
        <InputGroup label="Group">{renderMember({label: 'First'})}</InputGroup>,
      );
      await user.type(control(), rejectedText);
      const events = recordInvalid(control());
      await user.click(save);
      expect(onSubmit).not.toHaveBeenCalled();
      expect(control().validationMessage).toBe(message);
      expect(control()).toHaveFocus();
      expect(events.map(event => event.defaultPrevented)).toEqual([true]);
      // The blur of this press revealed the rejection, which the group's
      // status said. That status describes the field that takes focus.
      expect(groupStatus()).toHaveTextContent(message);
      expect(describedBy(control())).toContain(message);
      expect(alertOf(control())?.textContent).toBe('');

      await user.click(save);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('inside an InputGroup, announces the message once for a press on Save that leaves the button without focus', async ({
      skip,
    }) => {
      skip(!inGroup);
      const {save, onSubmit, user} = renderForm(
        <InputGroup label="Group">{renderMember({label: 'First'})}</InputGroup>,
      );
      await user.type(control(), rejectedText);
      // An engine can leave a pressed button without focus: the field blurs
      // and no element takes focus.
      fireEvent.pointerDown(save);
      act(() => control().blur());
      expect(groupStatus()).toHaveTextContent(message);
      expect(alertOf(control())?.textContent).toBe('');
      fireEvent.click(save);
      expect(onSubmit).not.toHaveBeenCalled();
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('inside an InputGroup, repeats nothing for a press on Save after Tab revealed the rejection, because the group shows the message', async ({
      skip,
    }) => {
      skip(!inGroup);
      const {save, user} = renderForm(
        <InputGroup label="Group">{renderMember({label: 'First'})}</InputGroup>,
      );
      await user.type(control(), rejectedText);
      await user.tab();
      expect(save).toHaveFocus();
      expect(groupStatus()).toHaveTextContent(message);
      expect(alertOf(control())?.textContent).toBe('');
      await user.click(save);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('inside an InputGroup, repeats nothing for a click on Save that no key or pointer press starts, because the group shows the message', async ({
      skip,
    }) => {
      skip(!inGroup);
      const {save, user} = renderForm(
        <InputGroup label="Group">{renderMember({label: 'First'})}</InputGroup>,
      );
      await user.type(control(), rejectedText);
      await user.tab();
      // Assistive technology can activate a button with a click alone.
      fireEvent.click(save);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe('');
    });

    it('inside an InputGroup, repeats the message for Enter again in the field, where focus does not move', async ({
      skip,
    }) => {
      skip(!inGroup);
      const {onSubmit, user} = renderForm(
        <InputGroup label="Group">{renderMember({label: 'First'})}</InputGroup>,
      );
      await user.type(control(), `${rejectedText}{Enter}`);
      expect(groupStatus()).toHaveTextContent(message);
      expect(alertOf(control())?.textContent).toBe('');
      await user.keyboard('{Enter}');
      expect(alertOf(control())?.textContent).toBe(message + NO_BREAK_SPACE);
      expect(control()).toHaveFocus();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('inside an InputGroup that shows its own error message, repeats the message for a press on Save after Tab revealed the rejection', async ({
      skip,
    }) => {
      skip(!inGroup);
      const status = {type: 'error' as const, message: 'Fix the group'};
      const {save, user} = renderForm(
        <InputGroup label="Group" status={status}>
          {renderMember({label: 'First'})}
        </InputGroup>,
      );
      await user.type(control(), rejectedText);
      await user.tab();
      // The group keeps its own message, so the alert said the rejection.
      expect(groupStatus()).toHaveTextContent('Fix the group');
      expect(alertOf(control())?.textContent).toBe(message);
      await user.click(save);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe(message + NO_BREAK_SPACE);
    });

    it('inside an InputGroup, a member with its own error message repeats that message for a press on Save after Tab revealed the rejection', async ({
      skip,
    }) => {
      skip(!inGroup);
      const status = {type: 'error', message: 'Fix this entry'};
      const {save, user} = renderForm(
        <InputGroup label="Group">
          {renderMember({label: 'First', status})}
        </InputGroup>,
      );
      await user.type(control(), rejectedText);
      await user.tab();
      // The group shows no message for a rejection that the member's own
      // status takes.
      expect(groupStatus()?.textContent ?? '').not.toContain(message);
      expect(alertOf(control())?.textContent).toBe(message);
      await user.click(save);
      expect(control()).toHaveFocus();
      expect(alertOf(control())?.textContent).toBe(
        'Fix this entry' + NO_BREAK_SPACE,
      );
    });

    it('keeps its place before a later capture listener while a caller ref changes at each render', async () => {
      const inlineRef = () => renderMember({label: 'First', ref: () => {}});
      const {form, onSubmit, user, rerender} = renderForm(inlineRef());
      const lateListener = vi.fn();
      form.addEventListener('submit', lateListener, true);
      rerender(inlineRef());
      await user.type(control(), rejectedText);
      act(() => form.requestSubmit());
      expect(lateListener).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });
}
