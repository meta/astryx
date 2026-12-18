// Copyright (c) Meta Platforms, Inc. and affiliates.

// DropdownMenu's `renderTrigger` type (core prop, offered here returning React Native content).
import type * as React from 'react';

/** What the menu hands a custom trigger: `onClick` for the control's press, the rest for controls that show or say them. */
export interface DropdownMenuTriggerProps {
  /** Opens or closes the menu (give it to the control's press: IconButton/Button `onClick`, a row's `onClick`). */
  readonly onClick: () => void;
  /** Whether the menu is open (a control with an expanded state shows and says it: IconButton/Button `isExpanded`). */
  readonly isExpanded: boolean;
  /** DropdownMenu `isDisabled`: draw the control disabled (onClick does nothing meanwhile). */
  readonly isDisabled: boolean;
  /** For a control that takes React Native accessibility state (a Pressable): the menu's expanded and disabled state. */
  readonly accessibilityState: {
    readonly expanded: boolean;
    readonly disabled: boolean;
  };
  /**
   * For a control that takes a React Native accessibility hint (a Pressable): what activating it opens (the menu word). A library control (IconButton, Button, Avatar, Token, a list row) drawn here says the
   * open state and this hint itself.
   */
  readonly accessibilityHint: string;
}

/** Draws the control the menu hangs off (an icon button, a chip, an avatar, a list row) instead of the built-in Button. */
export type DropdownMenuTriggerRenderer = (
  props: DropdownMenuTriggerProps,
) => React.ReactNode;
