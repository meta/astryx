// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/pressOwnAction.stylex.ts
 * @input The control that runs a container: a card's or a row's hidden action
 * @output pressOwnActionProps, which marks that control, and
 *   pressOwnActionSurface, which the press controller reads
 * @position Owner module of the private press-own-action attribute: the only
 *   file that writes its name. ClickableCard, SelectableCard, Item and Token
 *   mark their own action; the press controller reads the mark
 *   (utils/pressFeedback.ts). No package entry exports it.
 *
 * A browser gives a key's `:active` only to the focused element, so a held
 * Space on a container's own action does not paint the container. The press
 * controller paints the container for that key press instead.
 */

const PRESS_OWN_ACTION = 'data-astryx-press-own-action';

/**
 * The public pressable marker (utils/pressFeedback.ts PRESSABLE_ATTRIBUTE).
 * The press controller imports this module, so this module cannot import it.
 */
const PRESSABLE = '[data-astryx-pressable]';

/**
 * Spread on a container's own action: a Space press on it paints the
 * container. Mark only a control that Space activates on release: a button,
 * a checkbox or a radio.
 */
export const pressOwnActionProps: Readonly<Record<string, string>> = {
  [PRESS_OWN_ACTION]: '',
};

/**
 * The pressable container that `target` is the own action of, if it is one:
 * the nearest pressable surface around it.
 */
export function pressOwnActionSurface(target: Element): Element | null {
  if (!target.hasAttribute(PRESS_OWN_ACTION)) {
    return null;
  }
  return target.parentElement?.closest(PRESSABLE) ?? null;
}
