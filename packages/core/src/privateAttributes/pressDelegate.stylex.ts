// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/pressDelegate.stylex.ts
 * @input A control that a row delegates its activation to, and whether the
 *   row does
 * @output setPressDelegate, which marks or frees the control, and
 *   pressDelegateRow and pressDelegateAt, which the press controller reads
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
 * PRESSABLE_CONTAINER_ATTRIBUTE), which that hook's import of this module
 * keeps from being imported here.
 */
const DELEGATING_ROW = '[data-pressable-container]';

/**
 * What takes a press of its own inside a label: a press on one does not name
 * the label's control.
 */
const OWNS_PRESS =
  'a[href], button, input, select, textarea, summary, [role="link"], ' +
  '[role="button"], [tabindex]:not([tabindex="-1"]), ' +
  PRESSABLE;

/** Marks a control as the one its row delegates to, or frees it. */
export function setPressDelegate(control: Element, isDelegate: boolean): void {
  control.toggleAttribute(PRESS_DELEGATE, isDelegate);
}

/**
 * The delegated control whose press `surface` carries: `surface` itself, or a
 * control inside it that is not pressable, whose nearest pressable surface is
 * `surface`, and whose delegating row holds `surface`. A CheckboxInput or a
 * Switch puts its press marker on a wrapper around its input, so the wrapper
 * carries the input's press. The row itself carries none: a CheckboxList or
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
 * if it does: the nearest pressable surface around it.
 */
export function pressDelegateRow(surface: Element): Element | null {
  if (delegateCarriedBy(surface) == null) {
    return null;
  }
  return surface.parentElement?.closest(PRESSABLE) ?? null;
}

/**
 * The delegated control that `target` is in, or that a label `target` is in
 * names, if there is one. A press on a link or another control inside that
 * label is its own, so it names no delegate.
 */
export function pressDelegateAt(target: Element): Element | null {
  const delegate = target.closest(PRESS_DELEGATE_SELECTOR);
  if (delegate != null) {
    return delegate;
  }
  const label = target.closest('label');
  const control = label?.control ?? null;
  if (control?.hasAttribute(PRESS_DELEGATE) !== true) {
    return null;
  }
  const owner = target.closest(OWNS_PRESS);
  return owner != null && owner !== control && label?.contains(owner) === true
    ? null
    : control;
}
