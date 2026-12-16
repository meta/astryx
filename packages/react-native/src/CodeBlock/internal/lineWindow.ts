// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CodeBlock/internal/lineWindow.ts
 * @input A block's rows (how many, each raw line's length), whether it wraps, its code line height and character
 *   width, and the chrome scroll source its lines scroll in (platform/chromeScroll): the block's own (its maxHeight or
 *   `scrollable` scroller) or the provided one (`useProvidedChromeScroll`: the screen's, which the router's screen
 *   hosts provide, or an app scroller's through `useChromeScrollSource`), or none
 * @output Which chunks of `CHUNK_LINES` rows mount, and the heights of the two spacers standing in for the rest
 * @position Private to CodeBlock. The same for every block, whatever its length: a block of 3 lines is one chunk and
 *   mounts whole, a block of 20,000 mounts the chunks within one viewport above and below what is in view. There is
 *   no line count past which anything changes.
 *   - The window: the source's viewport (`getViewport`, `subscribeViewport`: its offset on every scroll frame and its
 *     height), and where the lines start in its content (`measureInContent`, measured against the scroll view, which
 *     the offset does not move). The block measures again when its own layout changes and whenever the mounted chunks
 *     would change (something above it may have grown).
 *   - No source: every chunk mounts, the rendering a block had before windowing. A running screen reader changes
 *     nothing here: Markdown mounts every block under a screen reader because its blocks are
 *     accessibility elements of their own, but CodeBlock's code is one element whose value pages through the lines
 *     (CodeBlock.tsx), so mounting every line would give a screen-reader user nothing and cost a view per line.
 *   - Anchor (Markdown's rule): when chunks wholly above the visible lines change height (a chunk that mounts and
 *     measures, or estimates the learned ratio moves), the scroll offset follows by the sum of the differences in the
 *     frame it draws (`scrollTo(offset + Δ, false)`), judged by the heights before the report, so what is on screen
 *     stays put: the reporting chunk's own change (already drawn) at once, the re-estimated spacers' part in a layout
 *     effect after they commit. One owner per change: inside an enclosing windowed part that lies wholly above the
 *     viewport (Markdown's group, `ChromeScrollAnchorContext`) the part anchors and the lines do not. Anchor scrolls the
 *     source has not reported yet queue: the lines are judged at the reported offset plus their differences, so the
 *     window follows a drag or fling meanwhile; a report at a target, or any new report a frame after a scroll, clears
 *     it (size reports do not); 500 ms is the fallback for a clamped scroll that never reports.
 *   - Heights: a mounted chunk reports its own height (onLayout) and keeps it while unmounted. A chunk never mounted
 *     is estimated: each row one line (unwrapped, exact; wrapped before the body's first layout), or its characters
 *     over the characters a line holds (wrapped), times the line height, corrected by how far the measured chunks were
 *     from their estimates. A new width (wrapped) or font scale clears the measured heights.
 * Render-model facts; what a device draws and how fast is measured on the device.
 */
import React from 'react';
import {Dimensions} from 'react-native';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {
  ChromeScroll,
  ChromeScrollMeasurable,
} from '../../platform/chromeScroll';

/** Rows per chunk: the unit that mounts, unmounts and is measured. */
export const CHUNK_LINES = 32;
/** The least distance (dp) mounted beyond each edge of the viewport. */
export const MIN_OVERSCAN = 320;

/** A run of chunks, `first` to `last` inclusive; empty when `last < first`. */
export interface ChunkRange {
  readonly first: number;
  readonly last: number;
}

export function chunkCount(rows: number): number {
  return Math.ceil(rows / CHUNK_LINES);
}

/** The lines a row is expected to take: its characters over the characters a line holds (always at least one). */
export function expectedLines(length: number, perLine: number): number {
  if (!Number.isFinite(perLine) || perLine <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(length / perLine));
}

/**
 * The chunks whose extent meets [from, to), the first chunk starting at `start` (all in the lines' own coordinates).
 * None meets it: an empty range at the start (the window is above) or at the end (below).
 */
export function chunksInView(
  heights: readonly number[],
  start: number,
  from: number,
  to: number,
): ChunkRange {
  let y = start;
  let first = -1;
  let last = -1;
  for (let index = 0; index < heights.length; index++) {
    const top = y;
    const bottom = top + heights[index]!;
    if (top >= to) {
      break;
    }
    if (bottom > from) {
      if (first < 0) {
        first = index;
      }
      last = index;
    }
    y = bottom;
  }
  if (first >= 0) {
    return {first, last};
  }
  return to <= start
    ? {first: 0, last: -1}
    : {first: heights.length, last: heights.length - 1};
}

/** The sum of `heights` from `from` (inclusive) to `to` (exclusive). */
export function sumHeights(
  heights: readonly number[],
  from: number,
  to: number,
): number {
  let total = 0;
  for (
    let index = Math.max(0, from);
    index < Math.min(heights.length, to);
    index++
  ) {
    total += heights[index]!;
  }
  return total;
}

/** The enclosing windowed part (Markdown's group, `ChromeScrollAnchorContext`): whether it anchors height changes now. */
export interface LineWindowAnchorOwner {
  isAnchoring(): boolean;
}

export interface LineWindowInput {
  /** Each row's raw length (characters), for wrapped estimates. */
  readonly rowLengths: readonly number[];
  readonly isWrapped: boolean;
  /** The code style's line height (dp, before Dynamic Type). */
  readonly lineHeight: number;
  /** One code character's expected advance (dp, before Dynamic Type). */
  readonly charWidth: number;
  /** The width (dp) of a row that is not its text: paddings, the gutter, the diff glyph. */
  readonly textInset: number;
  /** The lines' top padding (dp) before the first row. */
  readonly padTop: number;
  /** The system font scale (Dynamic Type): a change makes every measured height stale. */
  readonly fontScale: number;
  /** Drawn chrome over the scroll view's top (dp; a translucent header): lines under it do not count as in view. */
  readonly topInset: number;
  /** The scroll source the lines scroll in, or null (every chunk mounts). */
  readonly source: ChromeScroll | null;
  /** An enclosing part that anchors height changes inside it while it lies above the viewport, or null. */
  readonly anchor: LineWindowAnchorOwner | null;
}

export interface LineWindow {
  /** The chunks to mount. */
  readonly range: ChunkRange;
  readonly count: number;
  /** The first line in view (0-based; 0 before anything is known): where a screen reader's reading starts. */
  readonly visibleLine: number;
  /** A reader's page scroll (`scrollToLine`) still holds: the screen sits where the reader put it, near enough. */
  readonly readerHeld: boolean;
  /** Spacer heights (dp) before the first and after the last mounted chunk. */
  readonly before: number;
  readonly after: number;
  /** On the view holding the lines (its top is where row 1's padding starts). */
  readonly bodyRef: React.RefObject<HostInstance | null>;
  readonly onBodyLayout: (event: LayoutChangeEvent) => void;
  /** A mounted chunk's height. */
  readonly onChunkLayout: (index: number, height: number) => void;
  /**
   * Scrolls the source so line `line` (0-based) starts at the viewport's top, below `topInset` dp of drawn chrome (a
   * screen reader paging), and holds the reader's page until the screen scrolls away from there.
   */
  readonly scrollToLine: (line: number, topInset: number) => void;
}

/** How long an anchor scroll the source has not reported yet still counts at most (ms): a clamped scrollTo reports nothing. */
const SHIFT_TTL_MS = 500;
/**
 * One frame (ms): a new offset report that arrives this long after an anchor scroll was sent includes it (a report
 * generated before the scroll can still arrive within the frame it was sent in).
 */
const FRAME_MS = 16;
/** How long a reader's page scroll that has not moved the reported offset yet keeps the page (ms). */
const READER_SETTLE_MS = 1000;
/** Slack (dp) for a reported offset rounded to device pixels: a line this close below the viewport top counts as in view. */
const ROUNDING_DP = 1;

function screenHeight(): number {
  const height = Dimensions.get('window')?.height;
  return typeof height === 'number' && height > 0 ? height : 800;
}

const sameRange = (a: ChunkRange, b: ChunkRange) =>
  a.first === b.first && a.last === b.last;

/**
 * The first line (0-based) in view at `from` (the viewport's top in the lines' coordinates): its chunk, then the line
 * inside it by the chunk's average row height. A line ending within ROUNDING_DP below `from` is not counted, so an offset
 * reported a fraction short (device pixels) does not move to the line before.
 */
export function lineAt(
  heights: readonly number[],
  start: number,
  from: number,
  rows: number,
): number {
  const at = from + ROUNDING_DP;
  let y = start;
  for (let index = 0; index < heights.length; index++) {
    const height = heights[index]!;
    if (y + height > at) {
      const inChunk = Math.min(CHUNK_LINES, rows - index * CHUNK_LINES);
      const row = height > 0 ? Math.floor(((at - y) / height) * inChunk) : 0;
      return index * CHUNK_LINES + Math.max(0, Math.min(inChunk - 1, row));
    }
    y += height;
  }
  return Math.max(0, rows - 1);
}

/** Where line `line` (0-based) starts in the lines' coordinates: its chunk's top plus its share of the chunk's height. */
export function lineTop(
  heights: readonly number[],
  start: number,
  line: number,
  rows: number,
): number {
  const chunk = Math.max(
    0,
    Math.min(Math.floor(line / CHUNK_LINES), heights.length - 1),
  );
  const inChunk = Math.max(
    1,
    Math.min(CHUNK_LINES, rows - chunk * CHUNK_LINES),
  );
  return (
    start +
    sumHeights(heights, 0, chunk) +
    ((line - chunk * CHUNK_LINES) / inChunk) * (heights[chunk] ?? 0)
  );
}

export function useLineWindow(input: LineWindowInput): LineWindow {
  const {
    rowLengths,
    isWrapped,
    lineHeight,
    charWidth,
    textInset,
    padTop,
    fontScale,
    source,
    anchor,
  } = input;
  const count = chunkCount(rowLengths.length);
  const page = source;
  const windowed = page !== null;

  const bodyRef = React.useRef<HostInstance | null>(null);
  const bodyWidth = React.useRef(0);
  // Where the lines start in the source's scroll content: unknown until measured.
  const bodyTop = React.useRef<number | null>(null);
  const measured = React.useRef<number[]>([]);
  // The anchor rule's scrollTo calls the source has not reported yet, oldest first: each one's target, the difference
  // it added, and when it was sent. The lines are judged at the reported offset plus the differences still pending, so
  // the window follows the person's scrolling while an anchor scroll is in flight (it is never frozen at a target).
  // A report at a target clears that scroll and the ones before it (not the later ones); any other new report clears
  // the scrolls sent a frame or more before it; SHIFT_TTL_MS is only the fallback for a clamped scroll that never reports. Size reports
  // (same offset) clear nothing.
  const pending = React.useRef<{target: number; delta: number; at: number}[]>(
    [],
  );
  const lastReported = React.useRef<number | null>(null);
  // A reader's page scroll: where it asked to go (null when it could not scroll), the offset it left, and when.
  const reader = React.useRef<{
    to: number | null;
    fromOffset: number;
    at: number;
  } | null>(null);
  // The part of an anchor's difference that comes from re-estimated, not yet drawn spacers: scrolled once they commit.
  const pendingAnchor = React.useRef(0);

  // A new text, wrap, size or font scale starts the measurements again.
  const shape = React.useRef({rowLengths, isWrapped, lineHeight, fontScale});
  const s0 = shape.current;
  if (
    s0.rowLengths !== rowLengths ||
    s0.isWrapped !== isWrapped ||
    s0.lineHeight !== lineHeight ||
    s0.fontScale !== fontScale
  ) {
    shape.current = {rowLengths, isWrapped, lineHeight, fontScale};
    measured.current = [];
  }

  // Each chunk's expected lines, kept until the text or the characters a line holds change (not walked per scroll).
  const totals = React.useRef<{
    rowLengths: readonly number[];
    perLine: number;
    lines: number[];
  } | null>(null);
  const heights = (): number[] => {
    // Before the body's first layout no width is known: one line per row (the unwrapped estimate), never a guess of
    // one character per line.
    const width = bodyWidth.current - textInset;
    const perLine =
      isWrapped && charWidth > 0 && width > 0
        ? Math.max(1, Math.floor(width / charWidth))
        : Infinity;
    if (
      totals.current === null ||
      totals.current.rowLengths !== rowLengths ||
      totals.current.perLine !== perLine
    ) {
      const counted: number[] = [];
      for (let chunk = 0; chunk < count; chunk++) {
        let total = 0;
        const end = Math.min(rowLengths.length, (chunk + 1) * CHUNK_LINES);
        for (let row = chunk * CHUNK_LINES; row < end; row++) {
          total += expectedLines(rowLengths[row]!, perLine);
        }
        counted.push(total);
      }
      totals.current = {rowLengths, perLine, lines: counted};
    }
    const lines = totals.current.lines.map(total => total * lineHeight);
    // How far the measured chunks were from their estimates: line height under Dynamic Type, wrapping's real breaks.
    let seen = 0;
    let guessed = 0;
    measured.current.forEach((height, chunk) => {
      if (height === undefined || chunk >= count) {
        return;
      }
      seen += height;
      guessed += lines[chunk]!;
    });
    const scale = seen > 0 && guessed > 0 ? seen / guessed : 1;
    return lines.map(
      (estimate, chunk) => measured.current[chunk] ?? estimate * scale,
    );
  };

  const initialRange = (): ChunkRange => {
    if (!windowed || count === 0) {
      return {first: 0, last: count - 1};
    }
    // Before anything is measured: what one screen and its overscan below would hold from the block's top.
    const range = chunksInView(
      heights(),
      padTop,
      0,
      screenHeight() + Math.max(screenHeight(), MIN_OVERSCAN),
    );
    return range.last < range.first
      ? {first: 0, last: Math.min(count, 1) - 1}
      : range;
  };
  const [state, setState] = React.useState<{
    range: ChunkRange;
    visibleLine: number;
    readerHeld: boolean;
    version: number;
  }>(() => ({
    range: initialRange(),
    visibleLine: 0,
    readerHeld: false,
    version: 0,
  }));
  const rangeRef = React.useRef({
    range: state.range,
    visibleLine: state.visibleLine,
    readerHeld: state.readerHeld,
  });
  /** Sets the mounted chunks, the line in view and the reader's hold; true when the mounted chunks changed. */
  const setRange = React.useCallback(
    (next: ChunkRange, visibleLine: number, readerHeld: boolean): boolean => {
      const current = rangeRef.current;
      const changed = !sameRange(current.range, next);
      if (
        !changed &&
        current.visibleLine === visibleLine &&
        current.readerHeld === readerHeld
      ) {
        return false;
      }
      rangeRef.current = {range: next, visibleLine, readerHeld};
      setState(value => ({...value, range: next, visibleLine, readerHeld}));
      return changed;
    },
    [],
  );

  const latest = React.useRef({
    page,
    count,
    padTop,
    anchor,
    rows: rowLengths.length,
    topInset: input.topInset,
  });
  latest.current = {
    page,
    count,
    padTop,
    anchor,
    rows: rowLengths.length,
    topInset: input.topInset,
  };
  const heightsRef = React.useRef(heights);
  heightsRef.current = heights;

  const recompute = React.useRef<() => void>(() => undefined);
  const measure = React.useRef<() => void>(() => undefined);

  /** The offset the lines should be judged at: the source's report plus the anchor scrolls it has not reported yet. */
  const offsetNow = (from: ChromeScroll): number => {
    const reported = from.getViewport().offset;
    const previous = lastReported.current;
    lastReported.current = reported;
    if (pending.current.length === 0) {
      return reported;
    }
    const now = Date.now();
    if (previous === null || Math.abs(reported - previous) >= 0.01) {
      let through = -1;
      for (let k = pending.current.length - 1; k >= 0; k--) {
        if (Math.abs(reported - pending.current[k]!.target) < 0.5) {
          through = k;
          break;
        }
      }
      // At a target: that scroll and the ones before it landed, the later ones not yet. Elsewhere (the person scrolls):
      // the report includes every scroll sent a frame or more before it.
      pending.current =
        through >= 0
          ? pending.current.slice(through + 1)
          : pending.current.filter(scroll => now - scroll.at < FRAME_MS);
    }
    pending.current = pending.current.filter(
      scroll => now - scroll.at <= SHIFT_TTL_MS,
    );
    let sum = 0;
    for (const scroll of pending.current) {
      sum += scroll.delta;
    }
    return reported + sum;
  };
  /** Sends an anchor scroll by `delta` from `offset` (never above the content's top) and queues it until reported. */
  const anchorTo = (from: ChromeScroll, offset: number, delta: number) => {
    const to = Math.max(Math.min(0, offset), offset + delta);
    // Queued before the call: a source that reports the new offset synchronously finds its target and clears it.
    const scroll = {target: to, delta: to - offset, at: Date.now()};
    pending.current.push(scroll);
    if (!from.scrollTo(to, false)) {
      pending.current = pending.current.filter(entry => entry !== scroll);
    }
  };
  /** Whether a reader's page scroll still holds at `offset` (the source's report) for a viewport `height` tall. */
  const readerHolds = (offset: number, height: number): boolean => {
    const hold = reader.current;
    if (hold === null) {
      return false;
    }
    // Not landed yet: the offset has not moved since the reader's scroll.
    if (
      offset === hold.fromOffset &&
      (hold.to === null || Date.now() - hold.at < READER_SETTLE_MS)
    ) {
      return true;
    }
    // Landed near where the reader asked (rounded to device pixels, or clamped at the content's end).
    if (hold.to !== null && Math.abs(offset - hold.to) < height) {
      return true;
    }
    reader.current = null;
    return false;
  };

  recompute.current = () => {
    const {page: from} = latest.current;
    const top = bodyTop.current;
    if (from === null || top === null) {
      return;
    }
    const window = from.getViewport();
    const viewport = window.height > 0 ? window.height : screenHeight();
    const overscan = Math.max(viewport, MIN_OVERSCAN);
    // The visible lines start below drawn chrome over the top (a translucent header covers offset..offset + inset).
    const start = offsetNow(from) + latest.current.topInset - top;
    const all = heightsRef.current();
    const next = chunksInView(
      all,
      latest.current.padTop,
      start - overscan,
      start + viewport + overscan,
    );
    const visible = lineAt(
      all,
      latest.current.padTop,
      start,
      latest.current.rows,
    );
    const held = readerHolds(window.offset, viewport);
    // The mounted chunks change: something above the block may have moved it, so measure where it starts again.
    if (setRange(next, visible, held)) {
      measure.current();
    }
  };

  measure.current = () => {
    const from = latest.current.page;
    const view = bodyRef.current;
    if (from === null || view === null) {
      return;
    }
    // The callback is skipped when the source has no scroll view or the measure fails: the block keeps what it had.
    from.measureInContent(view as unknown as ChromeScrollMeasurable, frame => {
      bodyTop.current = frame.y;
      recompute.current();
    });
  };

  // Follow the page's scroll.
  React.useEffect(() => {
    if (page === null) {
      return undefined;
    }
    bodyTop.current = null;
    measure.current();
    return page.subscribeViewport(() => recompute.current());
  }, [page]);

  // A new text, wrap or size, or a change of scroller: decide again what is in view.
  React.useEffect(() => {
    if (!windowed) {
      setRange({first: 0, last: count - 1}, 0, rangeRef.current.readerHeld);
      return;
    }
    recompute.current();
  }, [windowed, count, rowLengths, isWrapped, lineHeight, fontScale, setRange]);

  // The anchor's spacer part: scrolled after the re-estimated spacers commit, so the content and the offset move in the
  // same frame (not a frame early).
  React.useLayoutEffect(() => {
    const delta = pendingAnchor.current;
    if (delta === 0) {
      return;
    }
    pendingAnchor.current = 0;
    const from = latest.current.page;
    if (from === null) {
      return;
    }
    anchorTo(from, offsetNow(from), delta);
  });

  const isWrappedRef = React.useRef(isWrapped);
  isWrappedRef.current = isWrapped;
  const onBodyLayout = React.useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (Math.abs(width - bodyWidth.current) > 0.5) {
      const hadWidth = bodyWidth.current > 0;
      bodyWidth.current = width;
      // A new width rewraps every row: wrapped heights measured at the old width no longer hold.
      if (isWrappedRef.current && hadWidth) {
        measured.current = [];
      }
      setState(current => ({...current, version: current.version + 1}));
    }
    measure.current();
    recompute.current();
  }, []);

  const onChunkLayout = React.useCallback((index: number, height: number) => {
    if (height <= 0) {
      return;
    }
    const known = measured.current[index];
    if (known !== undefined && Math.abs(known - height) <= 0.5) {
      return;
    }
    // The chunks as they were laid out before this report: the anchor rule judges by them.
    const before = heightsRef.current();
    measured.current[index] = height;
    // After it: this chunk's measure, and the estimates the new measured/estimated ratio moved.
    const after = heightsRef.current();
    // Anchor (Markdown's rule): every chunk that lay wholly above the visible lines and changed height shifts what is
    // on screen; the offset follows by the sum of the differences. One owner per change: while an enclosing windowed
    // part (Markdown's group) lies wholly above the viewport it moves the offset for this change, so the lines do not.
    const from = latest.current.page;
    const top = bodyTop.current;
    if (
      from !== null &&
      top !== null &&
      latest.current.anchor?.isAnchoring() !== true
    ) {
      const offset = offsetNow(from);
      const visibleFrom = offset - top - latest.current.padTop;
      let y = 0;
      let drawn = 0;
      let spacer = 0;
      for (let k = 0; k < before.length; k++) {
        const old = before[k]!;
        if (y + old > visibleFrom + 0.5) {
          break;
        }
        if (k === index) {
          drawn += after[k]! - old;
        } else {
          spacer += after[k]! - old;
        }
        y += old;
      }
      // The reporting chunk has drawn at its new height already: its part scrolls now.
      if (Math.abs(drawn) >= 0.5) {
        anchorTo(from, offset, drawn);
      }
      // The re-estimated spacers draw on the next commit: their part scrolls in the layout effect after it.
      if (Math.abs(spacer) >= 0.5) {
        pendingAnchor.current += spacer;
      }
    }
    // The spacers' estimates follow the new measurement; then what is in view is decided again.
    setState(current => ({...current, version: current.version + 1}));
    recompute.current();
  }, []);

  const scrollToLine = React.useCallback((line: number, topInset: number) => {
    const from = latest.current.page;
    const top = bodyTop.current;
    const fromOffset = from?.getViewport().offset ?? 0;
    let to: number | null = null;
    if (from !== null && top !== null) {
      const target =
        top +
        lineTop(
          heightsRef.current(),
          latest.current.padTop,
          line,
          latest.current.rows,
        ) -
        topInset;
      if (from.scrollTo(target, false)) {
        to = target;
      }
    }
    // Without a scroll (no source, or not measured yet) the page holds until the screen moves.
    reader.current = {to, fromOffset, at: Date.now()};
    rangeRef.current = {...rangeRef.current, readerHeld: true};
    setState(value => ({...value, readerHeld: true}));
  }, []);

  const first = Math.max(0, Math.min(state.range.first, count));
  const last = Math.min(state.range.last, count - 1);
  const all = heights();
  return {
    range: {first, last},
    count,
    visibleLine: Math.min(
      state.visibleLine,
      Math.max(0, rowLengths.length - 1),
    ),
    readerHeld: state.readerHeld,
    before: sumHeights(all, 0, first),
    after: sumHeights(all, Math.max(first, last + 1), count),
    bodyRef,
    onBodyLayout,
    onChunkLayout,
    scrollToLine,
  };
}
