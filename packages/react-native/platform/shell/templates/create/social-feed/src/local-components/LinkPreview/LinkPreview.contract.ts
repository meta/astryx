// Copyright (c) Meta Platforms, Inc. and affiliates.

// Core has no link card. It is a
// ClickableCard with an `href` (core's link card: one press target that opens the address through the app's link
// handling) laid out as a shared link's preview. `href`, `onClick`, `isDisabled` and `variant` are core ClickableCard's;
// `title`, `domain`, `description` and the `media` slot are the ledger's.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** LinkPreview core contract: shared by iOS and Android. */
export interface LinkPreviewCoreProps extends AstryxSharedBaseProps {
  /** The address. Opened through the app's link handling (LinkProvider) after onClick, as core ClickableCard's `href`. */
  href: string;
  /** The page's title, up to two lines (four at large text sizes). */
  title: string;
  /** The site shown above the title. Defaults to the address's host without `www.`. */
  domain?: string;
  /** One or two lines from the page, under the title (up to four at large text sizes). */
  description?: string;
  /** The preview art across the top (an Image or PlaceholderArt, full width; it sets its own ratio, 1.91:1 is common). */
  media?: React.ReactNode;
  /** core ClickableCard's surfaces; `muted` sits a link on a post's surface. */
  variant?: 'default' | 'transparent' | 'muted';
  /** Called on a press, before the address opens (core ClickableCard). */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Not pressable; drawn as is and announced as disabled. */
  isDisabled?: boolean;
}

export const LINK_PREVIEW_CONTRACT: ContractData = {
  name: 'LinkPreview',
  baseTarget: 'root',
  core: {
    href: {kind: 'string', required: true},
    title: {kind: 'string', required: true},
    domain: {kind: 'string', required: false},
    description: {kind: 'string', required: false},
    media: {kind: 'content', required: false},
    variant: {
      kind: 'enum',
      required: false,
      values: ['default', 'transparent', 'muted'],
      default: 'default',
    },
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
