// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Carousel/internal/paging.ts
 * @input The scroll offset, viewport and content widths, and each item's measured start and width
 * @output Whether the row overflows and can scroll each way, and the offset the previous/next controls scroll to
 * @position Private to Carousel (B11). Pure functions, so the paging rule is tested without a device.
 */
import {
  horizontalScrollRange,
  reportedScrollOffset,
} from '../../internal/horizontalScrollOffset';

export interface ItemBox {
  readonly start: number;
  readonly width: number;
}

export interface ScrollState {
  readonly offset: number;
  readonly viewport: number;
  readonly content: number;
}

/** Below a pixel of difference the row is treated as fitting (fractional layout). */
const SLACK = 1;

export function maxOffset(state: ScrollState): number {
  return horizontalScrollRange(state);
}

export function overflows(state: ScrollState): boolean {
  return state.viewport > 0 && state.content - state.viewport > SLACK;
}

export function canScrollPrev(state: ScrollState): boolean {
  return overflows(state) && state.offset > SLACK;
}

export function canScrollNext(state: ScrollState): boolean {
  return overflows(state) && state.offset < maxOffset(state) - SLACK;
}

/**
 * Next page: the first item not fully visible at the end edge moves to the start edge (the whole viewport when no
 * item is measured). With `loop`, next at the end returns to the start.
 */
export function nextOffset(
  state: ScrollState,
  items: ReadonlyArray<ItemBox>,
  padding: number,
  loop: boolean,
): number {
  const end = maxOffset(state);
  if (state.offset >= end - SLACK) {
    return loop ? 0 : end;
  }
  const edge = state.offset + state.viewport;
  const cut = items.find(
    item =>
      item.start + item.width > edge + SLACK &&
      item.start - padding > state.offset + SLACK,
  );
  const target = cut ? cut.start - padding : state.offset + state.viewport;
  return Math.min(end, Math.max(0, target));
}

/** Previous page: back by a viewport, aligned to the first item that starts at or after that point. With `loop`, previous at the start goes to the end. */
export function prevOffset(
  state: ScrollState,
  items: ReadonlyArray<ItemBox>,
  padding: number,
  loop: boolean,
): number {
  if (state.offset <= SLACK) {
    return loop ? maxOffset(state) : 0;
  }
  const back = state.offset - state.viewport;
  const aligned = items.find(
    item =>
      item.start - padding >= back - SLACK &&
      item.start - padding < state.offset - SLACK,
  );
  const target = aligned ? aligned.start - padding : back;
  return Math.min(maxOffset(state), Math.max(0, target));
}

/** How wide each item is drawn (Carousel `itemWidth`): its own width, or a share of the viewport. */
export type ItemWidth = 'auto' | 'peek' | 'shelf' | 'page';

/** The narrowest a `shelf` item is drawn before the shelf shows one fewer per view (a phone shows two, a tablet more). */
export const SHELF_MIN_ITEM = 140;

/**
 * The width an item is given, or undefined for its own (`auto`, or no viewport measured yet). With an item at the
 * leading padding: `page` fills the viewport inside the padding (one page per view); `peek` leaves `peek` of the next
 * item showing past the gap at the trailing edge; `shelf` fits as many items of at least SHELF_MIN_ITEM (two or more)
 * and still leaves `peek` of the next one showing. The trailing padding is not reserved for `peek` and `shelf`: the
 * next item runs under it, which is what shows that the row continues.
 */
export function itemWidthFor(
  mode: ItemWidth,
  viewport: number,
  padding: number,
  gap: number,
  peek: number,
): number | undefined {
  if (mode === 'auto' || viewport <= 0) {
    return undefined;
  }
  if (mode === 'page') {
    return Math.max(0, viewport - padding * 2);
  }
  // An item at the leading padding, then `count` items and gaps, then `peek` of the next one: viewport = padding +
  // count × (width + gap) + peek.
  const room = viewport - padding - peek;
  const count =
    mode === 'peek'
      ? 1
      : Math.max(2, Math.floor(room / (SHELF_MIN_ITEM + gap)));
  return Math.max(0, room / count - gap);
}

/**
 * The offsets the row rests at, one per page: each item's start less the padding, clamped to the scroll range, with
 * the items that cannot reach the leading edge folded into the end. These are the snap offsets and the page dots.
 */
export function pageOffsets(
  state: ScrollState,
  items: ReadonlyArray<ItemBox>,
  padding: number,
): number[] {
  const end = maxOffset(state);
  const offsets: number[] = [];
  for (const item of items) {
    const at = Math.min(end, Math.max(0, item.start - padding));
    if (offsets.length === 0 || at - offsets[offsets.length - 1]! > SLACK) {
      offsets.push(at);
    }
  }
  return offsets;
}

/**
 * The resting offsets of a paged row (itemWidth="page", pagingEnabled): one per view width, read from the content and
 * view widths rather than the items' frames. react-native-web wraps every child of a paging scroll view in a snap
 * View of its own, so an item's frame is measured from that wrapper (x = 0 for every item) and pageOffsets saw one
 * page (the web preview drew no dots for a row four pages wide); on iOS and Android the frames were right.
 */
export function pagedOffsets(state: ScrollState): number[] {
  if (state.viewport <= 0) {
    return [];
  }
  const end = maxOffset(state);
  const count = Math.max(1, Math.round(state.content / state.viewport));
  const offsets: number[] = [];
  for (let index = 0; index < count; index++) {
    const at = Math.min(end, index * state.viewport);
    if (offsets.length === 0 || at - offsets[offsets.length - 1]! > SLACK) {
      offsets.push(at);
    }
  }
  return offsets;
}

/** The page (from 0) whose offset is nearest the scroll offset; 0 when there are no pages. */
export function currentPage(
  offsets: ReadonlyArray<number>,
  offset: number,
): number {
  let best = 0;
  offsets.forEach((at, index) => {
    if (Math.abs(at - offset) < Math.abs(offsets[best]! - offset)) {
      best = index;
    }
  });
  return best;
}

/**
 * Right to left, React Native reports a horizontal scroll view's offset and its items' frames from the physical left
 * (iOS flips the scroll view and converts the offset it emits and takes back; Android's scrollX is physical; the
 * per-platform sources are in internal/horizontalScrollOffset), while `snapToOffsets` are measured from the start edge
 * on both. The paging rule works in start-edge (logical) terms:
 * these convert an item's frame and an offset between the two. Left to right they are the identity.
 */
export function logicalBox(
  box: ItemBox,
  content: number,
  isRTL: boolean,
): ItemBox {
  return isRTL
    ? {start: content - box.start - box.width, width: box.width}
    : box;
}

/** The physical offset `scrollTo` takes for a logical one (and back: the conversion is its own inverse). */
export function physicalOffset(
  state: ScrollState,
  logical: number,
  isRTL: boolean,
): number {
  return reportedScrollOffset(logical, state, isRTL);
}
