// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/pressDelegate.stylex.ts
 * @input A control that a row delegates its activation to, and whether the
 *   row does
 * @output setPressDelegate, which marks or frees the control,
 *   pressDelegateRow, which the press controller reads, and
 *   delegatedControlOf, which finds a row's marked control
 * @position Owner module of the private press-delegate attribute: the only
 *   file that writes its name. Item marks the control it delegates to through
 *   hooks/useClickableContainer.ts, and the press controller reads it
 *   (utils/pressFeedback.ts). No package entry exports it.
 *
 * The control stays a pressable surface. For a press on it, the controller
 * paints the row around it instead, because that press activates the row.
 */

const PRESS_DELEGATE = 'data-astryx-press-delegate';

/**
 * The public pressable marker (utils/pressFeedback.ts PRESSABLE_ATTRIBUTE).
 * The press controller imports this module, so this module cannot import it.
 */
const PRESSABLE = '[data-astryx-pressable]';

/** Marks a control as the one its row delegates to, or frees it. */
export function setPressDelegate(control: Element, isDelegate: boolean): void {
  control.toggleAttribute(PRESS_DELEGATE, isDelegate);
}

/**
 * The pressable row that `surface` is the delegated control of, if it is
 * one: the nearest pressable surface around it.
 */
export function pressDelegateRow(surface: Element): Element | null {
  if (!surface.hasAttribute(PRESS_DELEGATE)) {
    return null;
  }
  return surface.parentElement?.closest(PRESSABLE) ?? null;
}

/**
 * The control that the pressable row `row` delegates its activation to, if
 * it marks one.
 */
export function delegatedControlOf(row: Element): Element | null {
  for (const control of row.querySelectorAll(`[${PRESS_DELEGATE}]`)) {
    if (pressDelegateRow(control) === row) {
      return control;
    }
  }
  return null;
}
