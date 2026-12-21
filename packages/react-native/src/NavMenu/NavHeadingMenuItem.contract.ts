// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/NavMenu/NavHeadingMenuItem.tsx by A §1.2
// Core exports `NavHeadingMenuItem(props: NavHeadingMenuItemProps)` with `icon?: ReactNode | IconType` (a shared icon
// name here, the typed icon slot), `label: ReactNode` (required; core draws a string through Text and other content as
// given — the portable form is the words), `description?: ReactNode` (supporting words), `href?: string`,
// `onClick?: () => void` and `isDisabled?: boolean` (default false), plus BaseProps (`xstyle`, `className`, `style`,
// `ref`, `data-testid`, DOM handlers) (vendored at the pinned commit).
// The row reads its size and the close callback from NavHeadingMenu's context; a selection closes the heading's menu.
// web-only, not offered here: xstyle (web styling input), className (web styling input), style (web styling input),
//   ref (web element reference)
// diverges from upstream: onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none (label/description content narrowed to words: no portable content-or-words union)
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** NavHeadingMenuItem core contract: shared by iOS and Android. */
export interface NavHeadingMenuItemCoreProps extends AstryxSharedBaseProps {
  /** Icon to display before the label. */
  icon?: IconName;
  /** Primary label text. */
  label: string;
  /** Secondary description text displayed below the label. */
  description?: string;
  /** URL to navigate to. The row then opens it through the app's link opener. */
  href?: string;
  /** Callback when the item is selected. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Whether the item is disabled. */
  isDisabled?: boolean;
}

export const NAV_HEADING_MENU_ITEM_CONTRACT: ContractData = {
  name: 'NavHeadingMenuItem',
  baseTarget: 'root',
  core: {
    icon: {kind: 'icon', required: false},
    label: {kind: 'string', required: true},
    description: {kind: 'string', required: false},
    href: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
