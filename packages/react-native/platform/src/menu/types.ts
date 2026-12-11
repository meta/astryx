// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The system menu's contracts: a menu described as data (actions, groups, a loading row) with symbol names for icons, the
 * host component's props and the handle it exposes. `SystemMenuView` draws it with UIMenu; the library's ContextMenu and
 * Menu map their models onto it.
 */
import type * as React from 'react';
import type {StyleProp, ViewStyle} from 'react-native';
import type {AstryxCapability} from '../capability';

/** One action row. `id` is unique within the description and comes back through `onSelect`. */
export interface SystemMenuAction {
  readonly type: 'action';
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  /** An icon: an SF Symbol name, or a name the host's `symbols` table maps to one (the library passes its icon vocabulary); unmapped names draw none. */
  readonly icon?: string;
  /**
   * An emoji or short text to draw as the row's image when it has no icon (DropdownMenuItem `glyph`, library
   * addition): the host renders the characters to an image in their own colours (a reaction).
   */
  readonly glyph?: string;
  /** A checkable row's state (UIKit draws a leading checkmark for `on`). */
  readonly state?: 'on' | 'off';
  /** Drawn as a destructive action (UIKit's red). */
  readonly isDestructive?: boolean;
  readonly isDisabled?: boolean;
  /** Keep the menu open after this row is chosen (core `hasCloseOnSelect: false`). */
  readonly keepsMenuPresented?: boolean;
  /** @deprecated Use `isDestructive`. Removed in 0.8.0. */
  readonly destructive?: boolean;
  /** @deprecated Use `isDisabled`. Removed in 0.8.0. */
  readonly disabled?: boolean;
}

/** A submenu (`inline: false`; one level only) or an inline section of rows (`inline: true`; separators around it). */
export interface SystemMenuGroup {
  readonly type: 'menu';
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly icon?: string;
  readonly inline: boolean;
  /** A single-select group (DropdownMenuRadioGroup, the Selector's options). */
  readonly singleSelection?: boolean;
  /**
   * An inline group whose rows sit side by side (DropdownMenuGroup `layout="row"`, library addition): UIKit's
   * `UIMenu.preferredElementSize` — `small` is a row of icon-only elements (iOS 16+), `medium` up to four with a title
   * under each. Hosts that cannot draw it list the rows.
   */
  readonly elementSize?: 'small' | 'medium';
  readonly isDisabled?: boolean;
  readonly children: readonly SystemMenuElement[];
  /** @deprecated Use `isDisabled`. Removed in 0.8.0. */
  readonly disabled?: boolean;
}

/** A placeholder the host draws as the platform's loading row (DropdownMenuSubMenu `hasSpinner`). */
export interface SystemMenuLoading {
  readonly type: 'loading';
  readonly id: string;
}

export type SystemMenuElement =
  SystemMenuAction | SystemMenuGroup | SystemMenuLoading;

export interface SystemMenuDescription {
  /** The menu's name (DropdownMenu's label, ContextMenu's `label`): its identity, not drawn by default. */
  readonly title: string;
  /** A visible menu title (a DropdownMenu `header` that is plain text). */
  readonly heading?: string;
  readonly children: readonly SystemMenuElement[];
}

/** Imperative handle of a host: open or close the system menu from JS (a screen-reader activation, `isMenuOpen`). */
export interface SystemMenuHandle {
  present(): void;
  dismiss(): void;
}

/** `onSelect`: the person chose the action `id` (a `SystemMenuAction`'s id). */
export interface SystemMenuSelectEvent {
  readonly id: string;
}

/** `onOpenChange`: the system menu appeared (`isOpen` true) or went away (false), whoever opened it. */
export interface SystemMenuOpenChangeEvent {
  readonly isOpen: boolean;
}

/**
 * Why `present()` could not open the system menu: `os` (the OS has no API to open a menu from code: before iOS 17.4),
 * `disabled` (the trigger is disabled or the menu empty), `not-shown` (the OS did not show the menu shortly after the
 * request), `no-native-view` (this build has no native menu view: the component is a plain `View`). An unknown native
 * token reads as `error`.
 */
export type SystemMenuUnavailableReason =
  'os' | 'disabled' | 'not-shown' | 'no-native-view' | 'error';

/** `onUnavailable`: `present()` could not open the system menu; the caller opens its drawn menu instead. */
export interface SystemMenuUnavailableEvent {
  readonly reason: SystemMenuUnavailableReason;
}

/**
 * The host's props. It carries no accessibility props of its own by design: the wrapped trigger (`children`) is the
 * accessibility element — its label, hint, role and state — and the system menu, once open, is the OS's own.
 */
export interface SystemMenuProps {
  readonly menu: SystemMenuDescription;
  /** `tap`: a pull-down button (the menu is the trigger's primary action). `longPress`: a context menu. */
  readonly trigger: 'tap' | 'longPress';
  /** No menu opens while disabled (a disabled or loading trigger). */
  readonly isDisabled?: boolean;
  /** The person chose an action (one object per event, principle 9). */
  readonly onSelect: (event: SystemMenuSelectEvent) => void;
  /** The system menu appeared (`isOpen` true) or went away (false), whoever opened it. Optional (an observer). */
  readonly onOpenChange?: (event: SystemMenuOpenChangeEvent) => void;
  /** `present()` could not open the system menu (`reason` says why): the caller opens its drawn menu instead. Optional. */
  readonly onUnavailable?: (event: SystemMenuUnavailableEvent) => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string | undefined;
  readonly ref?: React.Ref<SystemMenuHandle>;
  readonly children?: React.ReactNode;
  /**
   * iOS, `trigger: 'longPress'`, AstryxSystemMenu revision 2 (`systemMenu.preview`): the context menu shows this as
   * its preview card instead of lifting the area (as SwiftUI's `.contextMenu { } preview: { }`). Laid out off screen
   * as wide as the window less 32 pt and as tall as its content (at most 0.6 of the window's height); a tap on the
   * card dismisses the menu. Ignored on an older binary (the area lifts) and wherever the native menu is unavailable.
   */
  readonly preview?: React.ReactNode;
  /** The preview card's appearance (the theme's mode); omitted: the system's. */
  readonly previewColorScheme?: 'light' | 'dark';
}

/**
 * A system menu implementation: an `AstryxCapability` (`isAvailable()`: the menu view is linked and runs here;
 * `version()`: the view's revision, null for a view without one or a drawn host) and the component that wraps a trigger.
 */
export interface SystemMenuHost extends AstryxCapability {
  readonly component: React.ComponentType<SystemMenuProps>;
}
