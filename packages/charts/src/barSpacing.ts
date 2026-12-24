// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file barSpacing.ts
 * @input None
 * @output The spacing constants that category bars and time bars share
 * @position Package-internal; Chart's layout, the bar mark, ChartTooltip and
 *   the time-bar geometry read it, so both bar paths keep one definition
 */

/** The padding an ordinary category band takes on each side, as a share of its step. */
export const CATEGORY_PADDING = 0.2;
/** The gutter between bars of one group, as a share of the group width. */
export const GROUP_GUTTER = 0.05;
/** How far the hover tint reaches past a bar band or group on each side, in CSS pixels. */
export const TINT_PAD = 8;
