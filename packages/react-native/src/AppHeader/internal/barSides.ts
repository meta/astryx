// Copyright (c) Meta Platforms, Inc. and affiliates.

/** What the iOS bar's side layout needs, all laid-out widths in dp. */
export interface BarSidesInput {
  /** The bar's width. */
  readonly bar: number;
  /** The bar's horizontal padding (each end). */
  readonly padding: number;
  /** The gap between a side and the title (the bar's row gap). */
  readonly gap: number;
  /** The title's own width, unconstrained (its words, and a title menu's chevron). */
  readonly title: number;
  /** The leading and trailing sides' content widths. */
  readonly leading: number;
  readonly trailing: number;
}

/**
 * Where the iOS bar's title goes when it can't sit centred (pure: tested without a renderer), as UINavigationBar lays
 * its title out: null when the title fits centred with the gap on both sides (the base layout, untouched); otherwise
 * the title moves off centre only as far as the wider side needs (`offset`, a logical relative shift, negative toward the leading side: the sides keep their flex
 * shares, so every item stays exactly where it was) and is narrowed (`maxWidth`, truncating) only when no room is left.
 * It never touches or covers an item; items alone wider than the bar overflow it, as before.
 */
export function barTitlePlacement({
  bar,
  padding,
  gap,
  title,
  leading,
  trailing,
}: BarSidesInput): {offset: number; maxWidth?: number} | null {
  const free = bar - padding * 2 - gap * 2;
  if ((free - title) / 2 >= Math.max(leading, trailing)) return null;
  const room = Math.max(0, Math.min(title, free - leading - trailing));
  // Where the title would start centred (the sides' equal shares around it) and where it may start: at least clear of
  // the leading items, at most as far as leaves the trailing items clear.
  const centred = (free - room) / 2;
  const start = Math.max(leading, Math.min(centred, free - room - trailing));
  return {offset: start - centred, ...(room < title ? {maxWidth: room} : null)};
}
