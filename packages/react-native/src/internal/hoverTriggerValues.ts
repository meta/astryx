// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/hoverTriggerValues.ts
 * @input A Tooltip's or HoverCard's `focusTrigger` or `touchTrigger`, a current value or a deprecated alias
 * @output The current value
 * @position Shared by Tooltip and HoverCard. Core's values: `focusTrigger` `never` is `none`, and `touchTrigger`
 *   `tap` is `always`. Both old values still work; they warn only through their types, never at runtime.
 */

export type FocusTriggerValue = 'auto' | 'always' | 'none';
export type TouchTriggerValue = 'auto' | 'always' | 'none';

/** `focusTrigger`, with the deprecated `never` read as `none`. */
export function resolveFocusTrigger(
  value: FocusTriggerValue | 'never',
): FocusTriggerValue {
  return value === 'never' ? 'none' : value;
}

/** `touchTrigger`, with the deprecated `tap` read as `always`. */
export function resolveTouchTrigger(
  value: TouchTriggerValue | 'tap',
): TouchTriggerValue {
  return value === 'tap' ? 'always' : value;
}
