// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/pressProps.ts
 * @input A pressable's `onPress` and `onClick`
 * @output The one handler the press runs (`pressHandler`), and the library prop every pressable's additions declare
 * @position Library pressables take React Native's `onPress` as a full equivalent of core's
 *   `onClick` (rn-library.md section 8.2). Both are first-class, neither is deprecated, neither warns. When both are given,
 *   `onPress` runs and `onClick` does not (one press, one handler).
 */
import type {LibraryPropSpec} from '../contract/additions';

/** Every library component whose contract has a press callback (`onClick`, and so `onPress`); a test keeps it equal to the contracts. */
export const PRESSABLE_COMPONENTS = [
  'Avatar',
  'AvatarGroupOverflow',
  'BarButton',
  'BarTitleCapsule',
  'BottomAccessory',
  'BreadcrumbItem',
  'Button',
  'ChatLayoutScrollButton',
  'Chip',
  'ClickableCard',
  'DropdownMenu',
  'DropdownMenuItem',
  'IconBadge',
  'IconButton',
  'InputClearButton',
  'Item',
  'Link',
  'ListItem',
  'NavHeadingMenuItem',
  'PowerSearchToken',
  'SearchBar',
  'SideNavItem',
  'TableRow',
  'Thumbnail',
  'Token',
  'TopNavMegaMenuItem',
] as const;
export type PressableComponent = (typeof PRESSABLE_COMPONENTS)[number];

/** The `onPress` library prop each pressable's additions declare (contracts, docs data). */
export const ON_PRESS_PROP: LibraryPropSpec = {
  type: {kind: 'fn', args: []},
  optional: true,
  doc: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
};
/** Why the contract carries `onPress` beside core's `onClick` (`divergesFromUpstream`). */
export const ON_PRESS_REASON =
  "React Native's name for core's onClick, a full equivalent; when both are given onPress runs";
/** `onPress`'s `sameMeaning` entry, beside `onClick`'s own. */
export const ON_PRESS_SAME_MEANING =
  "a press, as onClick (React Native's name)";

/**
 * A press the type requires, by either name (`onClick` or `onPress`, at least one): for a press core requires
 * (InputClearButton, ChatLayoutScrollButton) and the data forms whose press is required (bar items, floating-header
 * actions, the tab bar's accessory, action sheet choices).
 */
export type OneOfPress =
  | {onClick: () => void; onPress?: () => void}
  | {onPress: () => void; onClick?: () => void};

/** The handler of a press the type requires (`OneOfPress`): `onPress` when given, else `onClick`. */
export function requiredPress(press: OneOfPress): () => void {
  return press.onPress ?? (press.onClick as () => void);
}

/** The handler a press runs: `onPress` when given, else `onClick`. */
export function pressHandler<H extends (...args: never[]) => unknown>(
  onPress: H | undefined,
  onClick: H | undefined,
): H | undefined {
  return onPress ?? onClick;
}
