// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FloatingHeader/internal/layout.ts
 * @input The header's width, its buttons' slots, whether it has a controls row, the text size's row growth
 * @output Where each part of the floating header sits at rest and collapsed (frames by their centres, in the header's
 *   own space: the top of the safe area is 0), the scroll travel of the collapse and the resting height
 * @position FloatingHeader's layout model (library addition, nav chrome). Pure, so it is tested without a renderer.
 *
 * At rest: the leading mark and the bar's buttons on one row (centre 26), the large title under it (centre 78), then the
 * controls row (centre 126: the search field and its buttons). Collapsed: one row at the bar's centre: the title's pill
 * at the leading edge, then the search circle and the collapsing buttons from the trailing edge. 44 pt targets, 4 pt
 * apart (close enough for their glass to read as one group), 16 pt leading gutter, 8 pt trailing inset. The scroll
 * travel is how far the lowest row moves, so it keeps pace with the list under it. Larger text grows the title row (and
 * the field), pushing the lower rows down by the same amount.
 */

export interface Frame {
  readonly midX: number;
  readonly midY: number;
  readonly width: number;
  readonly height: number;
}

/** A button's place: in the top row or the controls row, counted from the trailing edge (0 is the last). */
export type Slot = {readonly row: 'bar' | 'controls'; readonly index: number};

export const TARGET = 44;
export const SPACING = 4;
export const GUTTER = 16;
export const TRAILING = 8;
export const BAR_Y = 26;
export const TITLE_Y = 78;
export const CONTROLS_Y = 126;
/** The muted circle a controls-row button rests on, and the search field's height. */
export const REST_CIRCLE = 36;
/** Padding inside the collapsed title's pill. */
export const PILL_PADDING = 12;
/** The title pill's height at rest (the reference app lerps it to 44 pt collapsed). */
export const REST_PILL = 34;

/** Row centres, grown for larger text: `titleGrowth` is how much taller than 44 pt the title's line is, `fieldGrowth` the field's past 36 pt. */
export interface Rows {
  readonly barY: number;
  readonly titleY: number;
  readonly controlsY: number;
  readonly field: number;
}

export function rows(titleGrowth = 0, fieldGrowth = 0): Rows {
  const t = Math.max(0, titleGrowth);
  const f = Math.max(0, fieldGrowth);
  return {
    barY: BAR_Y,
    titleY: TITLE_Y + t / 2,
    controlsY: CONTROLS_Y + t + f / 2,
    field: REST_CIRCLE + f,
  };
}

/** How far the header's content runs down from the top of the safe area at rest (the list's first row starts under it). */
export function restingHeight(r: Rows, hasControls: boolean): number {
  return hasControls
    ? r.controlsY + Math.max(TARGET, r.field) / 2 + SPACING
    : r.titleY + TARGET / 2 + SPACING;
}

/** How far the list scrolls while the header collapses: as far as its lowest row travels. */
export function travel(r: Rows, hasControls: boolean): number {
  return (hasControls ? r.controlsY : r.titleY) - r.barY;
}

/** A button's 44 pt frame in its slot, in a header `width` wide (left-to-right; mirror for right-to-left). */
export function slotFrame(slot: Slot, width: number, r: Rows): Frame {
  const y = slot.row === 'bar' ? r.barY : r.controlsY;
  return {
    midX: width - TRAILING - TARGET / 2 - slot.index * (TARGET + SPACING),
    midY: y,
    width: TARGET,
    height: TARGET,
  };
}

/** The search field at rest: from the gutter to just before the controls row's `buttons`. */
export function searchField(width: number, buttons: number, r: Rows): Frame {
  const maxX = width - TRAILING - buttons * (TARGET + SPACING);
  return {
    midX: (GUTTER + maxX) / 2,
    midY: r.controlsY,
    width: Math.max(TARGET, maxX - GUTTER),
    height: r.field,
  };
}

/** The title's leading edge and centre line, at rest and collapsed (inside its pill). */
export function titleOrigin(r: Rows): {
  rest: {x: number; y: number};
  collapsed: {x: number; y: number};
} {
  return {
    rest: {x: GUTTER, y: r.titleY},
    collapsed: {x: TRAILING + PILL_PADDING, y: r.barY},
  };
}

/** The widest the title draws at rest: its row has nothing beside it (gutter to trailing inset). */
export function titleLimit(width: number): number {
  return Math.max(0, width - GUTTER - TRAILING);
}

/** The room the collapsed title's pill has before the collapsed row's `buttons` (its text, inside the pill's padding). */
export function collapsedTitleRoom(width: number, buttons: number): number {
  return Math.max(
    0,
    width -
      2 * TRAILING -
      buttons * (TARGET + SPACING) -
      2 * PILL_PADDING -
      SPACING,
  );
}

/**
 * The collapsed title's scale: the bar's title size (`barScale`), smaller when the title drawn `titleWidth` wide at rest
 * would not clear the collapsed row's `buttons` at that size, so a long title (or one at a large text size) shrinks
 * further into its pill instead of truncating at rest.
 */
export function collapsedTitleScale(
  width: number,
  buttons: number,
  titleWidth: number,
  barScale: number,
): number {
  if (titleWidth <= 0) {
    return barScale;
  }
  return Math.max(
    0.05,
    Math.min(barScale, collapsedTitleRoom(width, buttons) / titleWidth),
  );
}

/** The collapsed title's scale for a pill with `room` for its text (as `collapsedTitleScale`, the room given). */
export function collapsedTitleScaleForRoom(
  room: number,
  titleWidth: number,
  barScale: number,
): number {
  if (titleWidth <= 0) {
    return barScale;
  }
  return Math.max(0.05, Math.min(barScale, Math.max(0, room) / titleWidth));
}

/** A frame mirrored in a header `width` wide (right-to-left). */
export function mirror(frame: Frame, width: number): Frame {
  return {...frame, midX: width - frame.midX};
}
