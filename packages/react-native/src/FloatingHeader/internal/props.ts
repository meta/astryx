// Copyright (c) Meta Platforms, Inc. and affiliates.

// FloatingHeader's props, which the library's own components draw with.
import type * as React from 'react';
import type {Animated} from 'react-native';
import type {AstryxSharedBaseProps} from '../../contract/base';
import type {OneOfPress} from '../../internal/pressProps';
import type {DropdownMenuOption} from '../../DropdownMenu/DropdownMenu.contract';
import type {IconName} from '../../icons/registry';

/** What every header button has: where it rests, whether it stays in the collapsed row, its look and words. */
interface FloatingHeaderActionBase {
  /** A stable key (the button's testID is `<id>-action-<key>`). */
  key: string;
  /** Its name for screen readers. */
  label: string;
  icon: IconName;
  /** Where it rests: `bar` (the top row, glass throughout) or `controls` (the controls row, a muted circle that turns to glass as it rises). Default `bar`. */
  rest?: 'bar' | 'controls';
  /** False: it leaves as the header collapses (a Settings button whose place is then the title menu). Default true. */
  staysWhenCollapsed?: boolean;
  /** On (a filter in use): the blue text colour's glyph on the blue background instead of glass. */
  isSelected?: boolean;
  /** A badge on the glyph: `"dot"` or a count. */
  badge?: 'dot' | number;
  /** The badge's words for screen readers, read as the button's value (a dot defaults to the catalog word for new, a count to the number). */
  badgeLabel?: string;
  /**
   * How a count draws: `icon` (default: the glyph's IconBadge) or `capsule` (a filter count: a 16 pt
   * blue capsule of bold surface-coloured digits at the circle's top trailing corner).
   */
  badgeLook?: 'icon' | 'capsule';
  /** Where a capsule count sits: `inside` (default: 2 pt within the 44 pt target's corner) or `outside` (2 pt over it). */
  badgePlacement?: 'inside' | 'outside';
  isDisabled?: boolean;
  /** The button's test id (default `<header id>-action-<key>`). */
  id?: string;
  /** Its glyph's test id (an app's `glyph-<name>`). */
  glyphId?: string;
  /** Its badge's test id (the capsule count, or the glyph's badge). */
  badgeId?: string;
}

/** A button that does one thing when pressed. */
/** Its press is `onClick` or `onPress`, the same press (`onPress` runs when both are given). */
export type FloatingHeaderPressAction = FloatingHeaderActionBase & {
  menuItems?: never;
  menuTitle?: never;
} & OneOfPress;

/** A button that opens a menu (DropdownMenu's items); `menuTitle` is the menu's visible title. */
export interface FloatingHeaderMenuAction extends FloatingHeaderActionBase {
  menuItems: DropdownMenuOption[];
  menuTitle?: string;
  onClick?: never;
  onPress?: never;
}

/** A button in the header: a press or a menu, never both. */
export type FloatingHeaderAction =
  FloatingHeaderPressAction | FloatingHeaderMenuAction;

/** The search starter: a field at rest that narrows into the collapsed row's Search circle. */
export interface FloatingHeaderSearch {
  /** The field's placeholder, and its name for screen readers unless `accessibilityLabel` is given ("Search files"). */
  placeholder: string;
  /** The spoken name when it differs from the placeholder ("Search" shown at large text sizes, "Search files" said). */
  accessibilityLabel?: string;
  /** Starts the search (the app shows its search UI; the header does not edit text). */
  onPress: () => void;
}

/** FloatingHeader core contract: shared by iOS and Android. */
export interface FloatingHeaderCoreProps extends AstryxSharedBaseProps {
  /** The screen's large title (its heading). */
  title: string;
  /** A menu on the title (places or modes): DropdownMenu's items; the title then opens it. */
  titleMenuItems?: DropdownMenuOption[];
  /** The title menu's visible title. */
  titleMenuTitle?: string;
  /** The title's spoken name when it opens a menu ("Library, places"; it should contain the title's words). */
  titleAccessibilityLabel?: string;
  /** Items the title menu gains once the header has collapsed, after a divider (the place a leaving button's action goes: Settings). */
  collapsedTitleMenuItems?: DropdownMenuOption[];
  /** Content at the leading end of the top row (an app's mark); it fades as the header collapses. Decorative: hidden from screen readers. */
  leading?: React.ReactNode;
  /** The search field of the controls row (with it the header has a controls row). */
  search?: FloatingHeaderSearch;
  /** The buttons, in reading order within each row; the collapsed row lists the search circle then the collapsing buttons in this order. */
  actions?: FloatingHeaderAction[];
  /**
   * The list's vertical scroll offset (`useFloatingHeaderScroll`'s `scrollY`, fed by the list's `onScroll` on the native
   * driver). Optional: without it the header follows the screen's chrome scroll source (`useChromeScroll()`, fed by the
   * scroll view inside the same ChromeScrollProvider).
   */
  scrollY?: Animated.Value;
  /** `screen` (default): laid over the top of its parent under the safe area (the list scrolls under it). `inline`: in the layout flow, no safe area. */
  placement?: 'screen' | 'inline';
  /**
   * Holds every part's glass in one glass container, so neighbours blend as they come together (their 4 pt gap equals the
   * container's spacing: separate at rest, one shape when closer). Default false.
   */
  groupsGlass?: boolean;
  /** Called with the height the list should leave clear at its top (the safe area's top plus the header at rest). */
  onHeightChange?: (height: number) => void;
}
