// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/Badge/Badge.doc.mjs by A §1.2
// Added here: core and lab have no anchored notification badge; core Badge is an inline label
// chip and Avatar has only its status dot. `variant` keeps core Badge's semantic variants (neutral, info, success,
// warning, error) and `glyph` its icon slot. `count`, `max`, `isDot`, `placement`, `label`, `badgeLabel` and `onClick`
// are this library's own. `max` is a display convention ("99+"), not a content cap: the spoken words keep the count.
// web-only, not offered here: none (no web counterpart)
// diverges from upstream: onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/**
 * IconBadge core contract: shared by iOS and Android.
 * @deprecated Use BadgeAnchoredCoreProps (Badge with children). Removed in 0.2.0.
 */
export interface IconBadgeCoreProps extends AstryxSharedBaseProps {
  /** The anchor the badge sits on: an Icon, an Avatar or a tab glyph. With `onClick`, pass a non-interactive anchor. */
  children: React.ReactNode;
  /** A count to show. Zero or less draws no badge (unless `isDot` or `glyph`). */
  count?: number;
  /** Above this the badge shows "{max}+". A display convention only: screen readers hear the exact count. */
  max?: number;
  /** A small dot instead of a count. */
  isDot?: boolean;
  /** A small icon instead of a count (core Badge's icon slot). Name its meaning with `badgeLabel`. */
  glyph?: IconName;
  /** The badge colour: core Badge's semantic variants. */
  variant?: 'neutral' | 'info' | 'success' | 'warning' | 'error';
  /** Which corner of the anchor the badge sits on (start/end follow the reading direction). */
  placement?: 'top-end' | 'top-start' | 'bottom-end' | 'bottom-start';
  /** The anchor's accessible name. Set: anchor and badge are one element, read as "{label}, {badge words}". */
  label?: string;
  /** The badge's words for a dot or glyph (a dot defaults to the catalog word for new). */
  badgeLabel?: string;
  /** Makes the anchor and badge one button named by `label` and the badge words (give it a `label`). */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
}

/** @deprecated IconBadge is Badge's anchored mode. Removed in 0.2.0. */
export const ICON_BADGE_CONTRACT: ContractData = {
  name: 'IconBadge',
  baseTarget: 'root',
  core: {
    children: {kind: 'content', required: true},
    count: {kind: 'number', required: false},
    max: {kind: 'number', required: false, default: 99},
    isDot: {kind: 'boolean', required: false, default: false},
    glyph: {kind: 'icon', required: false},
    variant: {
      kind: 'enum',
      required: false,
      values: ['neutral', 'info', 'success', 'warning', 'error'],
      default: 'error',
    },
    placement: {
      kind: 'enum',
      required: false,
      values: ['top-end', 'top-start', 'bottom-end', 'bottom-start'],
      default: 'top-end',
    },
    label: {kind: 'string', required: false},
    badgeLabel: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
