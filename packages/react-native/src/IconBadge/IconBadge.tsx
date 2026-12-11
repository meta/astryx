// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconBadge — deprecated: Badge's anchored mode (`<Badge count={3}>{icon}</Badge>`) draws the same badge.
 * @input children (the anchor), count, max, isDot, glyph, variant, placement, label, badgeLabel, onClick; id/isHidden
 * @output exactly what Badge draws with children: the anchor with a ringed badge on one corner
 * @position tab and navigation icons, IconButton-like anchors, avatars, library download states
 * RN/system control: none fits — React Native has no badge; the anchored Badge's Views.
 * Composition: the props pass through unchanged; the inspector lists it as IconBadge.
 */
import React from 'react';
import {useInspectable} from '../platform/inspect/InspectProvider';
import type {RNBaseProps} from '../contract/base';
import {AnchoredBadge, anchoredBadgeTypes} from '../Badge/internal/anchored';
import type {IconBadgeCoreProps} from './IconBadge.contract';

/** @deprecated Use BadgeProps (Badge with children: its anchored mode). Removed in 0.8.0. */
export type IconBadgeProps = IconBadgeCoreProps & RNBaseProps;

/**
 * @deprecated Use Badge with children (its anchored mode): `<Badge count={3} label="Inbox"><Icon icon="mail" /></Badge>`.
 * The same props, the same look. Removed in 0.8.0.
 */
export function IconBadge(props: IconBadgeProps): React.JSX.Element {
  const {...base} = props;
  useInspectable('IconBadge', base, base.variant);
  return <AnchoredBadge inspectName="IconBadge" {...base} />;
}
anchoredBadgeTypes.add(IconBadge);
