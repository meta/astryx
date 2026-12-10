// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for the root helpers (src/helpers). No runtime.
import type * as React from 'react';
import type {TextStyle} from 'react-native';
import type {ColorValue} from '../theme/generated/Tokens';
import {
  composeLabel,
  createVelocityTracker,
  setAccessibilityFocus,
  SurroundingText,
  useAnnounce,
  useAnnounceOnChange,
  type AnnounceFn,
  type AnnounceOptions,
  type AnnouncePoliteness,
  type InputHandle,
  type LabelStrings,
  type SurroundingTextValue,
  type UseAnnounceOptions,
  type VelocityTracker,
} from '../index';

export const label: string = composeLabel({listSeparator: ', '}, [
  'a',
  false,
  null,
  undefined,
  'b',
]);
// prettier-ignore
// @ts-expect-error parts are words or skipped values, not numbers
composeLabel({listSeparator: ', '}, [3]);
// prettier-ignore
// @ts-expect-error the strings need the list separator
composeLabel({}, ['a']);
export const strings: LabelStrings = {listSeparator: ' · '};

export const tracker: VelocityTracker = createVelocityTracker(80);
export const velocity: {vx: number; vy: number} = tracker.velocity();
// prettier-ignore
// @ts-expect-error a sample is x, y and a timestamp
tracker.add(1, 2);

setAccessibilityFocus(null);
// prettier-ignore
// @ts-expect-error a view instance, not a react tag
setAccessibilityFocus(12);

declare const ink: ColorValue;
declare const body: TextStyle;
export const surrounding: SurroundingTextValue = {color: ink, textStyle: body};
export const owner: React.ReactElement = SurroundingText({
  color: ink,
  children: null,
});
// prettier-ignore
// @ts-expect-error children are required
SurroundingText({color: ink});

// Hooks are called inside a component (rules of hooks), never at module level.
export function AnnounceProbe(): null {
  const announce: AnnounceFn = useAnnounce();
  announce('Removed');
  announce('Lost', 'assertive');
  // prettier-ignore
  // @ts-expect-error politeness is polite or assertive
  announce('x', 'off');
  // Core code type-checks: core's options are accepted.
  const replacing: AnnounceFn = useAnnounce({hasReplace: true});
  void replacing;
  // prettier-ignore
  // @ts-expect-error core's useAnnounce takes options, not a message (that is useAnnounceOnChange)
  useAnnounce('Saved');
  useAnnounceOnChange('Saved');
  useAnnounceOnChange(undefined, {priority: 'assertive'});
  // prettier-ignore
  // @ts-expect-error useAnnounceOnChange returns nothing
  const nothing: AnnounceFn = useAnnounceOnChange('x');
  void nothing;
  return null;
}
export const politeness: AnnouncePoliteness = 'polite';
export const announceOptions: UseAnnounceOptions = {hasReplace: false};
export const options: AnnounceOptions = {priority: 'polite'};

declare const handle: InputHandle;
handle.focus();
export const focused: boolean = handle.isFocused();
// prettier-ignore
// @ts-expect-error the handle has no value
handle.value;
