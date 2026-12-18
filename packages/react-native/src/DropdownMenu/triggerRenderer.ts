// Copyright (c) Meta Platforms, Inc. and affiliates.

// DropdownMenu's `renderTrigger` type (core prop, offered here returning React Native content).
import type * as React from 'react';

/**
 * What the menu hands a custom trigger, with the web's attribute names, so the web's spread is written the same way:
 * `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}`. The web's `aria-controls` (and its
 * ref, id and pointer and key handlers) are web-only: React Native has no relation from a control to the view it opens.
 * Inside an AppHeader, the header decides how the trigger is drawn and what it says.
 */
export interface DropdownMenuTriggerProps {
  /** Opens or closes the menu: the control's press (IconButton/Button `onClick`). */
  readonly onClick: () => void;
  /**
   * What pressing opens: 'menu' for an anchored or system menu; 'dialog' for a menu that opens as a dialog (a bottom
   * sheet, or a drawn menu whose header or footer renders something). For 'menu', IconButton and Button give the hint
   * "Menu" unless they have their own hint, and before a tooltip's words; for 'dialog' they give no menu word. React
   * Native's own views have no popup attribute.
   */
  readonly 'aria-haspopup': 'menu' | 'dialog';
  /**
   * Whether the menu is open. IconButton and Button say expanded or collapsed (on iOS the closed state too).
   */
  readonly 'aria-expanded': boolean;
  /**
   * DropdownMenu `isDisabled` (a library prop the web has not): IconButton and Button draw disabled through the spread;
   * onClick does nothing meanwhile.
   */
  readonly isDisabled: boolean;
}

/** Draws the control the menu hangs off (an icon button, a chip, an avatar, a list row) instead of the built-in Button. */
export type DropdownMenuTriggerRenderer = (
  props: DropdownMenuTriggerProps,
) => React.ReactNode;
