// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/IconButton/IconButton.doc.mjs by A §1.2
// Core has no bar button. A button in a header or a toolbar, drawn
// on the chrome glass as iOS 26's bar button items are (a 44 pt glass circle, or a capsule with words; a menu opens the
// system menu where the platform has one). Its props are the bar item data the system bars take (`headerLeftItems` /
// `headerRightItems`: type, id, icon, label, accessibilityLabel, menu, prominent, sharesBackground, badge), so one item
// array draws either way (`chromeToSystemBars`). The press is `onClick` or `onPress` (the same press;
// `onPress` runs when both are given; the system data's `onPress` is resolved from either).
// Android: Material 3's top app bar icon button (48 dp target, no glass). Core IconButton's vocabulary names the parts.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the press target.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {OneOfPress} from '../internal/pressProps';
import type {DropdownMenuOption} from '../DropdownMenu/DropdownMenu.contract';
import type {IconName} from '../icons/registry';

/** What a button item and a menu item share (the bar item data's fields). */
export interface BarButtonItemBase {
  /** The item's stable id (the button's testID; React's key in a group). */
  id: string;
  /** The glyph. Without one the button draws its `label` in a capsule. */
  icon?: IconName;
  /** Its words: drawn when there is no icon, else its name for screen readers and the large content viewer. */
  label: string;
  /** The spoken name in place of `label` (keep the label's words in it). */
  accessibilityLabel?: string;
  /** The emphasized action (Done, Send): the glass tinted with the accent, the glyph on it. Never shares a background. */
  prominent?: boolean;
  /** False: this item keeps its own glass instead of sharing its neighbours' capsule. Default true. */
  sharesBackground?: boolean;
  /** True: no glass at all behind this item (a bare glyph in the bar). */
  hidesSharedBackground?: boolean;
  /** A badge on the glyph: `"dot"` or a count. */
  badge?: 'dot' | number;
  /** The badge's words for screen readers, read as the button's value (a dot defaults to the catalog word for new). */
  badgeLabel?: string;
  /** On (a filter in use): the accent's tint instead of glass, said as selected. Drawn only (a system bar item has no such state). */
  isSelected?: boolean;
  /** Drawn only. */
  isDisabled?: boolean;
  /** Left out of the bar (a group draws nothing for it; a system bar removes the item). */
  hidden?: boolean;
  /** AppHeader's floating variant: false leaves the collapsed row (its action then goes in `collapsedTitleMenu`). Drawn only. Default true. */
  staysWhenCollapsed?: boolean;
  /** AppHeader's floating variant: a count drawn as a capsule (`capsule`) or the glyph's badge (`icon`, default). Drawn only. */
  badgeLook?: 'icon' | 'capsule';
  /** AppHeader's floating variant: the capsule count inside (default) or over the target's corner. Drawn only. */
  badgePlacement?: 'inside' | 'outside';
  /** AppHeader's floating variant: the glyph's test id (an app's `glyph-<name>`). Drawn only. */
  glyphId?: string;
  /** AppHeader's floating variant: the badge's test id. Drawn only. */
  badgeId?: string;
}

/**
 * The press, by either name: `onClick` (core's) or `onPress` (React Native's), the same press; at
 * least one. When both are given, `onPress` runs and `onClick` does not.
 */
export type BarButtonPress = OneOfPress;

/** A button that does one thing when pressed. */
export type BarButtonPressItem = BarButtonItemBase & {
  type?: 'button';
  menu?: never;
  menuTitle?: never;
} & BarButtonPress;

/** A button that opens a menu (DropdownMenu's items): the system menu where the platform has one. */
export interface BarButtonMenuItem extends BarButtonItemBase {
  type: 'menu';
  menu: DropdownMenuOption[];
  /** The menu's visible title. */
  menuTitle?: string;
  onClick?: never;
  onPress?: never;
}

/** Space between items in a group: a fixed gap (pt, default `space.s2`) or `flexible` (takes the free room). */
export interface BarButtonSpacerItem {
  type: 'spacer';
  id: string;
  width?: 'flexible' | number;
}

/**
 * One entry of a bar's item array (BarButtonGroup, AppHeader's leading/trailing, the system bar data).
 * @deprecated AppHeader takes elements (`startContent` / `endContent`: IconButton, Button, ButtonGroup, DropdownMenu).
 * Removed in 0.2.0.
 */
export type BarButtonItem =
  BarButtonPressItem | BarButtonMenuItem | BarButtonSpacerItem;

/** A bar button's drawing inside its 44 pt target: `regular` (44 pt, iOS 26's bar circle) or `compact` (36 pt). */
export type BarButtonDrawnSize = 'regular' | 'compact';

/** BarButton core contract (iOS and Android): one press or menu item, as the bar item data (`BarButtonKind` keeps a press and a menu apart). */
export interface BarButtonCoreProps
  extends Omit<BarButtonItemBase, 'id'>, AstryxSharedBaseProps {
  /** `button` (default: `onClick`) or `menu` (`menu`, `menuTitle`). */
  type?: 'button' | 'menu';
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  menu?: DropdownMenuOption[];
  menuTitle?: string;
  /**
   * The drawing inside the target: `regular` (default; 44 pt) or `compact` (a 36 pt circle centred in the whole 44 pt
   * target, which still takes the touch and anchors a system menu).
   */
  drawnSize?: BarButtonDrawnSize;
}

/** A press or a menu, never both (BarButton's props add it to the core contract). */
export type BarButtonKind =
  | ({type?: 'button'; menu?: never; menuTitle?: never} & BarButtonPress)
  | {
      type: 'menu';
      menu: DropdownMenuOption[];
      menuTitle?: string;
      onClick?: never;
      onPress?: never;
    };

export const BAR_BUTTON_CONTRACT: ContractData = {
  name: 'BarButton',
  baseTarget: 'root',
  core: {
    type: {
      kind: 'enum',
      required: false,
      values: ['button', 'menu'],
      default: 'button',
    },
    icon: {kind: 'named', required: false},
    label: {kind: 'string', required: true},
    accessibilityLabel: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
    menu: {kind: 'array', required: false},
    menuTitle: {kind: 'string', required: false},
    prominent: {kind: 'boolean', required: false, default: false},
    sharesBackground: {kind: 'boolean', required: false, default: true},
    hidesSharedBackground: {kind: 'boolean', required: false, default: false},
    badge: {kind: 'named', required: false},
    badgeLabel: {kind: 'string', required: false},
    isSelected: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    hidden: {kind: 'boolean', required: false, default: false},
    staysWhenCollapsed: {kind: 'boolean', required: false, default: true},
    badgeLook: {
      kind: 'enum',
      required: false,
      values: ['icon', 'capsule'],
      default: 'icon',
    },
    badgePlacement: {
      kind: 'enum',
      required: false,
      values: ['inside', 'outside'],
      default: 'inside',
    },
    glyphId: {kind: 'string', required: false},
    badgeId: {kind: 'string', required: false},
    drawnSize: {
      kind: 'enum',
      required: false,
      values: ['regular', 'compact'],
      default: 'regular',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
