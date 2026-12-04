// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/pressDelegate.stylex.ts
 * @input A control that a row delegates its activation to, and whether the
 *   row does
 * @output setPressDelegate, which marks or frees the control, and
 *   pressDelegateRow, pressDelegateAt and delegateOfRow, which the press
 *   controller reads
 * @position Owner module of the private press-delegate attribute: the only
 *   file that writes its name. Item marks the control it delegates to through
 *   hooks/useClickableContainer.ts, and the press controller reads it
 *   (utils/pressFeedback.ts). No package entry exports it.
 *
 * The control stays a pressable surface. For a press on it, the controller
 * paints the row around it instead, because that press activates the row.
 */

const PRESS_DELEGATE = 'data-astryx-press-delegate';
const PRESS_DELEGATE_SELECTOR = `[${PRESS_DELEGATE}]`;

/**
 * The public pressable marker (utils/pressFeedback.ts PRESSABLE_ATTRIBUTE).
 * The press controller imports this module, so this module cannot import it.
 */
const PRESSABLE = '[data-astryx-pressable]';

/**
 * The marker a delegating row carries (hooks/useClickableContainer.ts
 * PRESSABLE_CONTAINER_ATTRIBUTE). That hook imports this module, so this
 * module cannot import it.
 */
const DELEGATING_ROW = '[data-pressable-container]';

/** Marks a control as the one its row delegates to, or frees it. */
export function setPressDelegate(control: Element, isDelegate: boolean): void {
  control.toggleAttribute(PRESS_DELEGATE, isDelegate);
}

/**
 * The delegated control whose press `surface` carries. It is `surface`
 * itself, or a control inside it. That control is not pressable. Its nearest
 * pressable surface is `surface`. Its delegating row holds `surface`. A
 * CheckboxInput or a Switch puts its press marker on a wrapper around its
 * input, so the wrapper carries the input's press. The row itself carries none: a CheckboxList or
 * RadioList row that delegates to its own input stays the surface.
 */
function delegateCarriedBy(surface: Element): Element | null {
  if (surface.hasAttribute(PRESS_DELEGATE)) {
    return surface;
  }
  for (const control of surface.querySelectorAll(PRESS_DELEGATE_SELECTOR)) {
    const row = control.closest(DELEGATING_ROW);
    if (
      !control.matches(PRESSABLE) &&
      control.parentElement?.closest(PRESSABLE) === surface &&
      row != null &&
      row !== surface &&
      row.contains(surface)
    ) {
      return control;
    }
  }
  return null;
}

/**
 * The pressable row that `surface` carries a delegated control's press for,
 * if it does: the nearest pressable surface around it. With
 * `carriesWrapper` false, a wrapper around a delegated control carries none:
 * a mouse's press on a CheckboxInput's or a Switch's box paints that box.
 */
export function pressDelegateRow(
  surface: Element,
  carriesWrapper = true,
): Element | null {
  const carries = carriesWrapper
    ? delegateCarriedBy(surface) != null
    : surface.hasAttribute(PRESS_DELEGATE);
  if (!carries) {
    return null;
  }
  return surface.parentElement?.closest(PRESSABLE) ?? null;
}

/** The control that `row`, a delegating row, delegates to, if it has one. */
export function delegateOfRow(row: Element): Element | null {
  if (!row.matches(DELEGATING_ROW)) {
    return null;
  }
  for (const control of row.querySelectorAll(PRESS_DELEGATE_SELECTOR)) {
    if (control.closest(DELEGATING_ROW) === row) {
      return control;
    }
  }
  return null;
}

/**
 * The delegated control that `target` is in, or that a label `target` is in
 * names, if there is one. `surface` is the pressable surface the press
 * lands on. A surface inside that label, such as a Link, takes the press
 * itself (innermost wins), so the label names no delegate for it.
 */
export function pressDelegateAt(
  target: Element,
  surface: Element | null,
): Element | null {
  const delegate = target.closest(PRESS_DELEGATE_SELECTOR);
  if (delegate != null) {
    return delegate;
  }
  const label = target.closest('label');
  const control = label?.control ?? null;
  if (
    control?.hasAttribute(PRESS_DELEGATE) !== true ||
    (surface != null &&
      surface !== control &&
      label?.contains(surface) === true)
  ) {
    return null;
  }
  return control;
}
