// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's hidden scope: a subtree the library keeps mounted but hides (a search field's Cancel while it is not
 * shown, the scroll-to-latest button while the transcript is at its end). Inside it the library's Pressable renders
 * `focusable={false}` and `accessible={false}` (React Native's Android view makes an accessible view focusable), so a
 * keyboard, D-pad or switch-access user never lands on a control nobody can see. Android's focus search follows the
 * view's focusable state only: transparency, `pointerEvents` and `importantForAccessibility` hide a subtree from touch
 * and the screen reader, not from the keyboard. The subtree is hidden from screen readers already, so `accessible`
 * changes nothing they read.
 *
 * - `HiddenScope` provides the scope to its children while `isHidden`; a nested scope that is not hidden does not undo
 *   an outer one.
 * - `hiddenSubtreeProps(isHidden)` are the touch and screen-reader props the owner puts on the hiding view itself.
 * Internal: not exported from the package.
 */
import React from 'react';
import type {ViewProps} from 'react-native';

const HiddenScopeContext = React.createContext(false);

/** Whether the caller sits inside a hidden library subtree (its press targets take no keyboard focus). */
export function useIsInHiddenScope(): boolean {
  return React.useContext(HiddenScopeContext);
}

export function HiddenScope({
  isHidden,
  children,
}: {
  isHidden: boolean;
  children?: React.ReactNode;
}): React.JSX.Element {
  const outer = React.useContext(HiddenScopeContext);
  return (
    <HiddenScopeContext.Provider value={outer || isHidden}>
      {children}
    </HiddenScopeContext.Provider>
  );
}

/** The hiding view's own props: no touch, and hidden from VoiceOver and TalkBack while hidden (pure). */
export function hiddenSubtreeProps(
  isHidden: boolean,
): Required<
  Pick<ViewProps, 'accessibilityElementsHidden' | 'importantForAccessibility'>
> {
  return {
    accessibilityElementsHidden: isHidden,
    importantForAccessibility: isHidden ? 'no-hide-descendants' : 'auto',
  };
}
