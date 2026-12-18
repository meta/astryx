// Copyright (c) Meta Platforms, Inc. and affiliates.

// DropdownMenu's `renderTrigger` type (core prop, offered here returning React Native content).
import type * as React from 'react';

/** What the menu hands a custom trigger: `onClick` for the control's press, the rest for controls that show or say them. */
export interface DropdownMenuTriggerProps {
  /** Opens or closes the menu (give it to the control's press: IconButton/Button `onClick`, a row's `onClick`). */
  readonly onClick: () => void;
  /** Whether the menu is open: give it to the control's expanded state (IconButton/Button `isExpanded`), so it says it. */
  readonly isExpanded: boolean;
  /** DropdownMenu `isDisabled`: draw the control disabled (onClick does nothing meanwhile). */
  readonly isDisabled: boolean;
  /**
   * For a control that takes React Native accessibility state (a Pressable): the menu's expanded and disabled state.
   * React Native's iOS view says nothing for `expanded: false`, so on iOS a Pressable given only this says no closed
   * state; IconButton and Button given `isExpanded` say "collapsed".
   */
  readonly accessibilityState: {
    readonly expanded: boolean;
    readonly disabled: boolean;
  };
  /**
   * What activating the control opens, for the control's accessibility hint (IconButton/Button `accessibilityHint`, a
   * Pressable's `accessibilityHint`): the menu word for an anchored or system menu; an empty string, which gives no
   * hint, for a menu that opens as a dialog (a bottom sheet, or a drawn menu whose header or footer renders something).
   */
  readonly accessibilityHint: string;
}

/** Draws the control the menu hangs off (an icon button, a chip, an avatar, a list row) instead of the built-in Button. */
export type DropdownMenuTriggerRenderer = (
  props: DropdownMenuTriggerProps,
) => React.ReactNode;
