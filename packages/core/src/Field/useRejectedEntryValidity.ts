// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useRejectedEntryValidity.ts
 * @input A member's control, the message of the rejected entry that the
 *   control holds, and the member's judgment of an entry that is not committed
 * @output The control's custom validity, the member's report of a person's
 *   stopped submission, and the alert text that repeats the message
 * @position Shared internal hook of the input-field family; used by
 *   NumberInput.tsx and TimeInput.tsx
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Field/useRejectedEntryValidity.test.tsx
 * - /packages/core/src/NumberInput/NumberInput.tsx
 * - /packages/core/src/TimeInput/TimeInput.tsx
 */

import {useCallback, useState, type RefCallback} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {sharedWeakMap} from '../utils/sharedRealm';
import type {InputStatus} from './types';

/** What a member's listeners read when an event arrives. */
interface MemberBehavior {
  isInGroup: boolean;
  commitRejectedEntry: () => boolean;
}

interface Member {
  /** The custom validity message that the member wrote, or `''` for none. */
  message: string;
  /**
   * The person's submission whose commit revealed the message, or the submit
   * button whose press did.
   */
  revealedBy: object | null;
  behavior: {readonly current: MemberBehavior};
  announceAgain: (message: string) => void;
}

interface PersonSubmission {
  submitter: Element | null;
  /** A member moved focus or announced again for this press or key. */
  isReported: boolean;
}

interface FormListeners {
  memberCount: number;
  remove: () => void;
}

const members = sharedWeakMap<Element, Member>(
  'field/use-rejected-entry-validity/members',
  1,
);
const personSubmissions = sharedWeakMap<HTMLFormElement, PersonSubmission>(
  'field/use-rejected-entry-validity/person-submissions',
  1,
);
const formListeners = sharedWeakMap<HTMLFormElement, FormListeners>(
  'field/use-rejected-entry-validity/form-listeners',
  1,
);

// A live region announces a change of its text. The space makes each repeat
// of the same message a change.
const NO_BREAK_SPACE = '\u00A0';

/**
 * Whether a member reports a person's stopped submission in place of the
 * browser's bubble and focus move. Inside an InputGroup the field shows no
 * message, and its alert carries the message.
 */
function replacesBrowserReport(_isInGroup: boolean): boolean {
  return true;
}

/**
 * The message of a rejected entry for constraint validation: the caller's
 * error message when the field shows that, else the rejection's own.
 */
export function rejectedEntryMessage(
  rejectionMessage: string,
  status: InputStatus | undefined,
): string {
  return status?.type === 'error' && status.message
    ? status.message
    : rejectionMessage;
}

function writeValidity(
  control: HTMLInputElement,
  member: Member,
  message: string | null,
): void {
  const next = message ?? '';
  // A control that the member never marked keeps an app's own custom validity.
  if (member.message !== next) {
    member.message = next;
    control.setCustomValidity(next);
  }
}

function submitButtonOf(
  target: EventTarget | null,
  form: HTMLFormElement,
): Element | null {
  const button = (target as Partial<Element> | null)?.closest?.<
    HTMLButtonElement | HTMLInputElement
  >('button, input');
  if (button == null || button.form !== form) {
    return null;
  }
  const isSubmitButton =
    button.type === 'submit' ||
    (button.localName === 'input' && button.type === 'image');
  return isSubmitButton ? button : null;
}

function endPersonSubmission(
  form: HTMLFormElement,
  submission: PersonSubmission,
): void {
  if (personSubmissions.get(form) !== submission) {
    return;
  }
  personSubmissions.delete(form);
  for (const control of Array.from(form.elements)) {
    const member = members.get(control);
    if (
      member != null &&
      (member.revealedBy === submission ||
        member.revealedBy === submission.submitter)
    ) {
      member.revealedBy = null;
    }
  }
}

/**
 * Marks a person's submission of the form. A new press or key starts a new
 * submission. The events that one key causes after its `keydown`, a
 * `keypress` and the click of the default button, join the submission of
 * that key.
 */
function startPersonSubmission(
  form: HTMLFormElement,
  submitter: Element | null,
  isNewGesture: boolean,
): void {
  const live = personSubmissions.get(form);
  if (live != null && isNewGesture) {
    endPersonSubmission(form, live);
  }
  const submission = personSubmissions.get(form) ?? {
    submitter: null,
    isReported: false,
  };
  submission.submitter = submitter ?? submission.submitter;
  personSubmissions.set(form, submission);
  // A browser validates after the microtasks of the press or key, so only a
  // new task ends the submission.
  setTimeout(() => endPersonSubmission(form, submission), 0);
}

function holdsReportedEntry(control: Element): boolean {
  const member = members.get(control);
  return (
    member != null &&
    member.message !== '' &&
    replacesBrowserReport(member.behavior.current.isInGroup)
  );
}

// A read-only control can carry a custom error and still take no part in
// validation, so `validity.valid` alone is not enough.
function isInvalidControl(element: Element): boolean {
  const control = element as Partial<HTMLInputElement>;
  return control.willValidate === true && control.validity?.valid === false;
}

function handleInvalid(event: Event): void {
  const control = event.currentTarget as HTMLInputElement;
  const member = members.get(control);
  const form = control.form;
  const submission = form == null ? undefined : personSubmissions.get(form);
  // The browser keeps a validation that script starts, an event that an app
  // canceled, and a failure of one of its own constraints.
  if (
    member == null ||
    form == null ||
    submission == null ||
    event.defaultPrevented ||
    !holdsReportedEntry(control)
  ) {
    return;
  }
  event.preventDefault();
  if (submission.isReported) {
    return;
  }
  const invalidControls = Array.from(form.elements).filter(isInvalidControl);
  if (
    invalidControls[0] !== control ||
    !invalidControls.every(holdsReportedEntry)
  ) {
    return;
  }
  submission.isReported = true;
  const hadFocus = control.matches(':focus');
  if (!hadFocus) {
    control.focus();
  }
  // The commit that reveals a message announces it. Focus that moves to a
  // standalone field reads the message as the field's description.
  const isRevealedNow =
    member.revealedBy != null &&
    (member.revealedBy === submission ||
      member.revealedBy === submission.submitter);
  if ((hadFocus || member.behavior.current.isInGroup) && !isRevealedNow) {
    member.announceAgain(member.message);
  }
}

function stopRejectedSubmission(
  event: SubmitEvent,
  form: HTMLFormElement,
): void {
  const submitter = event.submitter as Partial<HTMLButtonElement> | null;
  if (form.noValidate || submitter?.formNoValidate === true) {
    return;
  }
  let isRejected = false;
  for (const control of Array.from(form.elements)) {
    if (members.get(control)?.behavior.current.commitRejectedEntry() === true) {
      isRejected = true;
    }
  }
  if (isRejected) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}

/**
 * Adds the form's listeners for its first member, and removes them with its
 * last. The press and key listeners are on the form's root: a button or a
 * field outside the form can belong to it through `form`.
 */
function retainFormListeners(form: HTMLFormElement): () => void {
  let listeners = formListeners.get(form);
  if (listeners == null) {
    const root = form.getRootNode();
    const handleClick = (event: Event) => {
      const submitter = submitButtonOf(event.target, form);
      if (submitter != null) {
        // A click with no pointer comes from a key or from script.
        const isPointerPress = (event as MouseEvent).detail > 0;
        startPersonSubmission(form, submitter, isPointerPress);
      }
    };
    const handleKey = (event: Event) => {
      const isKeyDown = event.type === 'keydown';
      const live = personSubmissions.get(form);
      if (isKeyDown && live != null) {
        endPersonSubmission(form, live);
      }
      const field = event.target as Partial<HTMLInputElement> | null;
      if (
        (event as KeyboardEvent).key === 'Enter' &&
        field?.localName === 'input' &&
        field.form === form
      ) {
        startPersonSubmission(form, null, isKeyDown);
      }
    };
    const handleSubmit = (event: Event) =>
      stopRejectedSubmission(event as SubmitEvent, form);
    root.addEventListener('click', handleClick, true);
    root.addEventListener('keydown', handleKey, true);
    // An engine can run the key's default action, which validates, in the
    // task of `keypress`.
    root.addEventListener('keypress', handleKey, true);
    form.addEventListener('submit', handleSubmit, true);
    listeners = {
      memberCount: 0,
      remove: () => {
        root.removeEventListener('click', handleClick, true);
        root.removeEventListener('keydown', handleKey, true);
        root.removeEventListener('keypress', handleKey, true);
        form.removeEventListener('submit', handleSubmit, true);
      },
    };
    formListeners.set(form, listeners);
  }
  const retained = listeners;
  retained.memberCount += 1;
  return () => {
    retained.memberCount -= 1;
    if (retained.memberCount === 0) {
      retained.remove();
      formListeners.delete(form);
    }
  };
}

/**
 * Writes a control's validity in the handler of a commit, because a browser
 * can validate before React renders again. `focusTarget` is the element that
 * takes focus at a blur commit.
 */
export function commitRejectedEntryValidity(
  control: HTMLInputElement | null,
  message: string | null,
  focusTarget: EventTarget | null = null,
): void {
  const member = control == null ? undefined : members.get(control);
  if (control == null || member == null) {
    return;
  }
  const isRevealed = message != null && message !== member.message;
  writeValidity(control, member, message);
  const form = control.form;
  member.revealedBy =
    !isRevealed || form == null
      ? null
      : (personSubmissions.get(form) ?? submitButtonOf(focusTarget, form));
}

export interface UseRejectedEntryValidityOptions {
  /**
   * The message of the rejected entry that the control holds: an entry whose
   * rejection the member reveals and that is still in the control. Null when
   * the control holds none, as while the member is disabled or busy.
   */
  message: string | null;
  /** Inside an InputGroup the field shows no message of its own. */
  isInGroup: boolean;
  /** The rejection message that no shown status announces. */
  alertMessage: string;
  /**
   * Judges an entry that is not committed as a commit does. Commits an entry
   * that the member rejects, which reveals the rejection, and returns true.
   */
  commitRejectedEntry: () => boolean;
}

export interface RejectedEntryValidity {
  /** The ref of the member's control: its typed input or its native control. */
  controlRef: RefCallback<HTMLInputElement>;
  /** The text of the field's alert, which repeats a message after a stopped submission. */
  alertMessage: string;
}

/**
 * Constraint validation for a member's rejected entry. The control fails
 * validation with the entry's message, so a native submission stops. In a
 * person's own submission the member cancels the browser's bubble, and the
 * first rejected member takes focus when no other control is invalid. An
 * entry that is not committed is judged at the form's `submit` event.
 */
export function useRejectedEntryValidity(
  options: UseRejectedEntryValidityOptions,
): RejectedEntryValidity {
  const {message, isInGroup, alertMessage, commitRejectedEntry} = options;
  const behavior = useCommittedRef<MemberBehavior>({
    isInGroup,
    commitRejectedEntry,
  });
  const [repeat, setRepeat] = useState({message: '', count: 0});

  const controlRef = useCallback(
    (control: HTMLInputElement | null) => {
      if (control == null) {
        return undefined;
      }
      const member = members.get(control) ?? {
        message: '',
        revealedBy: null,
        behavior,
        announceAgain: () => {},
      };
      member.behavior = behavior;
      member.announceAgain = said =>
        setRepeat(prev => ({
          message: said,
          count: prev.message === said ? prev.count + 1 : 1,
        }));
      members.set(control, member);
      // Keeps the validity right after a render that changes it: a new
      // value, new bounds, a disabled or busy field.
      writeValidity(control, member, message);
      control.addEventListener('invalid', handleInvalid);
      const releaseFormListeners =
        control.form == null ? null : retainFormListeners(control.form);
      return () => {
        control.removeEventListener('invalid', handleInvalid);
        releaseFormListeners?.();
      };
    },
    [behavior, message],
  );

  const repeatCount =
    message != null && repeat.message === message ? repeat.count : 0;
  let alertText = alertMessage;
  if (message != null && repeatCount > 0) {
    alertText = repeatCount % 2 === 1 ? message + NO_BREAK_SPACE : message;
  }
  return {controlRef, alertMessage: alertText};
}
