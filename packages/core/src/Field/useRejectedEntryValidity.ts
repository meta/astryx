// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useRejectedEntryValidity.ts
 * @input A member's control, the message of the rejected entry that the
 *   control holds, and the member's judgment of an entry that is not committed
 * @output The control's custom validity, the member's report of a person's
 *   stopped submission, and the alert text that repeats the message
 * @position Shared internal hook of the input-field family; used by
 *   NumberInput.tsx, TimeInput/useTypedTime.ts (TimeInput, DateTimeInput), and
 *   DateInput/useTypedDate.ts (DateInput, DateTimeInput)
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Field/useRejectedEntryValidity.test.tsx
 * - /packages/core/src/NumberInput/NumberInput.tsx
 * - /packages/core/src/TimeInput/useTypedTime.ts
 * - /packages/core/src/DateInput/useTypedDate.ts
 */

import {useCallback, useRef, useState, type RefCallback} from 'react';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {shadowRootsOutward} from '../utils/flatTree';
import {subscribeInput} from '../utils/inputStream';
import {sharedWeakMap} from '../utils/sharedRealm';
import type {InputStatus} from './types';
import {getCallerErrorMessage} from './useEntryErrorReport';

/** What a member's listeners read when an event arrives. */
interface MemberBehavior {
  message: string | null;
  isDescribedByMessage: boolean;
  commitRejectedEntry: () => boolean;
}

interface Member {
  /** The custom validity message that the member wrote, or `''` for none. */
  message: string;
  /** The person's submission whose commit revealed the message. */
  revealedIn: PersonSubmission | null;
  /**
   * The submit button of the pointer press whose blur revealed the message.
   */
  revealedByPress: Element | null;
  behavior: {readonly current: MemberBehavior};
  announceAgain: (message: string) => void;
}

interface PersonSubmission {
  submitter: Element | null;
  /** The latest press or key event of the submission. */
  trigger: Event;
  /** A member moved focus or announced again for this press or key. */
  isReported: boolean;
}

interface FormListeners {
  memberCount: number;
  /** The submit button that a pointer press is on, until its click. */
  pressedSubmitter: Element | null;
  /** The member whose message the blur of that press revealed. */
  revealedByPress: Member | null;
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
 * The message of a rejected entry for constraint validation: the caller's
 * error message when the field shows that, else the rejection's own.
 */
export function rejectedEntryMessage(
  rejectionMessage: string,
  status: InputStatus | undefined,
): string {
  return getCallerErrorMessage(status) ?? rejectionMessage;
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

/** The element that an event started on, inside an open shadow root too. */
function targetOf(event: Event): EventTarget | null {
  return event.composedPath()[0] ?? event.target;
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

/** Whether an event's target is a control of the form or is inside it. */
function isInForm(target: EventTarget | null, form: HTMLFormElement): boolean {
  const element = target as Partial<HTMLInputElement> | null;
  return element?.form === form || element?.closest?.('form') === form;
}

function forgetPressReveal(listeners: FormListeners | undefined): void {
  if (listeners?.revealedByPress != null) {
    listeners.revealedByPress.revealedByPress = null;
    listeners.revealedByPress = null;
  }
}

function endPersonSubmission(
  form: HTMLFormElement,
  submission: PersonSubmission,
): void {
  if (personSubmissions.get(form) === submission) {
    personSubmissions.delete(form);
    forgetPressReveal(formListeners.get(form));
  }
}

/**
 * A new key or pointer press in the form ends the person's submission before
 * it, and the press that an earlier blur belongs to.
 */
function startGesture(
  form: HTMLFormElement,
  pressedSubmitter: Element | null,
): void {
  const live = personSubmissions.get(form);
  if (live != null) {
    endPersonSubmission(form, live);
  }
  const listeners = formListeners.get(form);
  forgetPressReveal(listeners);
  if (listeners != null) {
    listeners.pressedSubmitter = pressedSubmitter;
  }
}

/**
 * Marks a person's submission of the form. The events that one key causes
 * after its `keydown`, a `keypress` and the click of the default button,
 * join the submission of that key.
 */
function startPersonSubmission(
  form: HTMLFormElement,
  submitter: Element | null,
  trigger: Event,
): PersonSubmission {
  const submission = personSubmissions.get(form) ?? {
    submitter: null,
    trigger,
    isReported: false,
  };
  submission.submitter = submitter ?? submission.submitter;
  submission.trigger = trigger;
  personSubmissions.set(form, submission);
  // A browser validates after the microtasks of the press or key, so only a
  // new task ends the submission.
  setTimeout(() => endPersonSubmission(form, submission), 0);
  return submission;
}

/**
 * Whether script validates the form, and not the browser for the person's
 * submission.
 */
function isValidatedByScript(
  submission: PersonSubmission,
  form: HTMLFormElement,
): boolean {
  const {trigger} = submission;
  const submitter = submission.submitter as Partial<HTMLButtonElement> | null;
  return (
    // The browser validates after the dispatch of the press or key ends.
    // `currentTarget` is set only while a listener of that event runs. An
    // engine can keep `eventPhase` set through the default action of a key.
    trigger.currentTarget != null ||
    // The browser validates nothing after a press or key whose default
    // action an app prevented, nor where the form or the pressed button
    // skips validation.
    trigger.defaultPrevented ||
    form.noValidate ||
    submitter?.formNoValidate === true
  );
}

function holdsReportedEntry(control: Element): boolean {
  const member = members.get(control);
  return member != null && member.message !== '';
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
    !holdsReportedEntry(control) ||
    isValidatedByScript(submission, form)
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
  // control that the message describes reads the message.
  const isRevealedNow =
    member.revealedIn === submission ||
    (member.revealedByPress != null &&
      member.revealedByPress === submission.submitter);
  const isRead = !hadFocus && member.behavior.current.isDescribedByMessage;
  if (!isRead && !isRevealedNow) {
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
    // A control that is barred from validation, as a read-only one is, stops
    // no submission.
    const isJudged = (control as Partial<HTMLInputElement>).willValidate;
    const member = isJudged === true ? members.get(control) : undefined;
    if (member?.behavior.current.commitRejectedEntry() === true) {
      isRejected = true;
    }
  }
  if (isRejected) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}

/**
 * Hears a press or key of the form's page through the shared input stream.
 * The stream listens on the window, which sees a press or key inside a closed
 * shadow root only on the root's host. A form inside a closed shadow root
 * therefore listens on its own root.
 */
function listenToInput(
  form: HTMLFormElement,
  type: 'click' | 'pointerdown' | 'pointercancel' | 'keydown' | 'keypress',
  listener: (event: Event) => void,
): () => void {
  const root = form.getRootNode();
  const view = form.ownerDocument.defaultView;
  const isHidden = shadowRootsOutward(root).some(
    ({root: shadow}) => shadow.mode === 'closed',
  );
  if (view != null && !isHidden) {
    return subscribeInput(view, type, listener);
  }
  root.addEventListener(type, listener, true);
  return () => root.removeEventListener(type, listener, true);
}

/**
 * Adds the form's listeners for its first member, and removes them with its
 * last. The press and key listeners hear the whole page: a button or a field
 * outside the form can belong to it through `form`.
 */
function retainFormListeners(form: HTMLFormElement): () => void {
  let listeners = formListeners.get(form);
  if (listeners == null) {
    // A pointer press ends at its click, or when the browser cancels it, so a
    // later blur is not its blur.
    const endPress = () => {
      const retained = formListeners.get(form);
      if (retained != null) {
        retained.pressedSubmitter = null;
      }
    };
    const handleClick = (event: Event) => {
      const submitter = submitButtonOf(targetOf(event), form);
      if (submitter != null) {
        startPersonSubmission(form, submitter, event);
      }
      endPress();
    };
    const handleKey = (event: Event) => {
      const key = event as KeyboardEvent;
      if (key.type === 'keydown' && isInForm(targetOf(key), form)) {
        startGesture(form, null);
      }
      const field = targetOf(key) as Partial<HTMLInputElement> | null;
      if (
        key.key === 'Enter' &&
        field?.localName === 'input' &&
        field.form === form
      ) {
        const submission = startPersonSubmission(form, null, key);
        // A held key repeats its events, and the key reports once.
        submission.isReported ||= key.repeat;
      }
    };
    const handlePointerDown = (event: Event) => {
      // Only a press of the primary button ends in a click.
      const isPrimary = ((event as Partial<MouseEvent>).button ?? 0) === 0;
      const target = targetOf(event);
      const pressed = isPrimary ? submitButtonOf(target, form) : null;
      if (pressed != null || isInForm(target, form)) {
        startGesture(form, pressed);
      }
    };
    const handleSubmit = (event: Event) =>
      stopRejectedSubmission(event as SubmitEvent, form);
    const stops = [
      listenToInput(form, 'click', handleClick),
      listenToInput(form, 'pointerdown', handlePointerDown),
      listenToInput(form, 'pointercancel', endPress),
      listenToInput(form, 'keydown', handleKey),
      // An engine can run the key's default action, which validates, in the
      // task of `keypress`.
      listenToInput(form, 'keypress', handleKey),
    ];
    form.addEventListener('submit', handleSubmit, true);
    listeners = {
      memberCount: 0,
      pressedSubmitter: null,
      revealedByPress: null,
      remove: () => {
        stops.forEach(stop => stop());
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
  const live = form == null ? undefined : personSubmissions.get(form);
  member.revealedIn = isRevealed && live != null ? live : null;
  // A pointer press on a submit button blurs the field before its click.
  // Focus then moves to the button, to an element around it, or nowhere: an
  // engine can leave a pressed button without focus.
  const listeners = form == null ? undefined : formListeners.get(form);
  const pressed = listeners?.pressedSubmitter ?? null;
  const isRevealedByPress =
    isRevealed &&
    live == null &&
    pressed != null &&
    (focusTarget == null ||
      (focusTarget as Partial<Node>).contains?.(pressed) === true);
  member.revealedByPress = isRevealedByPress ? pressed : null;
  if (listeners != null && isRevealedByPress) {
    listeners.revealedByPress = member;
  }
}

export interface UseRejectedEntryValidityOptions {
  /**
   * The message of the rejected entry that the control holds: an entry whose
   * rejection the member reveals and that is still in the control. Null when
   * the control holds none, as while the member is disabled or busy.
   */
  message: string | null;
  /**
   * Whether the message describes the control, so focus that moves to the
   * control reads it: in a standalone field, and in a grouped field while
   * the status of its InputGroup shows the field's message.
   */
  isDescribedByMessage: boolean;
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
  /**
   * The ref of an element that the member renders around or after its
   * control. It keeps the control's validity right after each render.
   */
  validityRef: RefCallback<Element>;
  /**
   * Writes the control's validity in the handler of a commit, as
   * `commitRejectedEntryValidity` does.
   */
  commitValidity: (
    message: string | null,
    focusTarget?: EventTarget | null,
  ) => void;
  /** The text of the field's alert, which repeats a message after a stopped submission. */
  alertMessage: string;
}

/**
 * Constraint validation for a member's rejected entry. The control fails
 * validation with the entry's message, so a native submission stops. When
 * the browser validates a person's own submission, the member cancels the
 * browser's bubble, and the first rejected member takes focus when every
 * invalid control of the form holds a rejected entry. A validation that
 * script starts keeps the browser's handling. An entry that is not committed
 * is judged at the form's `submit` event.
 */
export function useRejectedEntryValidity(
  options: UseRejectedEntryValidityOptions,
): RejectedEntryValidity {
  const {message, isDescribedByMessage, alertMessage, commitRejectedEntry} =
    options;
  const behavior = useCommittedRef<MemberBehavior>({
    message,
    isDescribedByMessage,
    commitRejectedEntry,
  });
  const controlNodeRef = useRef<HTMLInputElement | null>(null);
  const [repeat, setRepeat] = useState({message: '', count: 0});
  // The repeat ends when the rejection ends or its message changes, so a
  // later rejection is announced once, by the status or by the alert.
  if (repeat.count > 0 && repeat.message !== message) {
    setRepeat({message: '', count: 0});
  }

  // The ref keeps its identity for the life of the control. A merged caller
  // ref stays attached. The form's submit listener stays before listeners an
  // app adds later.
  const controlRef = useCallback(
    (control: HTMLInputElement | null) => {
      if (control == null) {
        return undefined;
      }
      controlNodeRef.current = control;
      const member = members.get(control) ?? {
        message: '',
        revealedIn: null,
        revealedByPress: null,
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
      writeValidity(control, member, behavior.current.message);
      control.addEventListener('invalid', handleInvalid);
      const releaseFormListeners =
        control.form == null ? null : retainFormListeners(control.form);
      return () => {
        controlNodeRef.current = null;
        control.removeEventListener('invalid', handleInvalid);
        // A caller's ref that changes detaches and attaches the control in
        // one commit. The release waits, so the form's listeners keep their
        // place before the listeners an app added since the control mounted.
        if (releaseFormListeners != null) {
          queueMicrotask(releaseFormListeners);
        }
      };
    },
    [behavior],
  );

  // Keeps the validity right after each render: a new value, new bounds, a
  // disabled or busy field. A commit writes the validity in its handler, and
  // an edit in the same update can end the rejection that the commit kept.
  // The message is then the message of the render before, so the ref is a
  // new function at each render, and each render writes the validity.
  const validityRef = (owned: Element | null) => {
    const control = controlNodeRef.current;
    const member = control == null ? undefined : members.get(control);
    if (owned != null && control != null && member != null) {
      writeValidity(control, member, message);
    }
  };

  const commitValidity = useCallback(
    (committed: string | null, focusTarget: EventTarget | null = null) =>
      commitRejectedEntryValidity(
        controlNodeRef.current,
        committed,
        focusTarget,
      ),
    [],
  );

  const repeatCount =
    message != null && repeat.message === message ? repeat.count : 0;
  let alertText = alertMessage;
  if (message != null && repeatCount > 0) {
    alertText = repeatCount % 2 === 1 ? message + NO_BREAK_SPACE : message;
  }
  return {controlRef, validityRef, commitValidity, alertMessage: alertText};
}
