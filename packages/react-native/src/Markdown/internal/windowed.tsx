// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/windowed.tsx
 * @input The document's top-level blocks cut into groups (internal/groups.ts), the screen's chrome scroll source
 *   (platform/chromeScroll: the viewport), a renderer for a slice of blocks (the same composition the whole document
 *   gets), and the typography the height estimate reads
 * @output The groups near the viewport composed; the others held as empty views of their measured height (or an
 *   estimate until they have been measured once), so a long document costs what is on screen, not what it holds
 * @position Private to Markdown (`isWindowed`, default on, effective only with a provided scroll source and more than
 *   one group). Nothing is refused or trimmed: every block is in a group, every group mounts as it nears the viewport.
 *
 * Rules:
 * - Mounted = the groups intersecting the viewport grown by WINDOW_OVERSCAN_VIEWPORTS each side, in content
 *   coordinates (the document's own top from the source's `measureInContent`). At most WINDOW_MOUNTS_PER_UPDATE
 *   groups join per update, the nearest to the viewport first; the rest follow on the next frames. A group leaves
 *   only once it is past the window by half a viewport more (hysteresis), and never while it holds a selection.
 * - Heights: a measured group keeps its height (per layout width) when it leaves, so content never shifts for a
 *   group that has been on screen. A never-mounted group's height is estimated from its text (lines at the body
 *   face, plus the gaps), corrected by the running ratio of measured to estimated heights.
 * - Anchor: when a group wholly above the visible rows changes height (it mounts and measures after a jump into
 *   unvisited content; a width change re-measures it), what is on screen must not move. The change is first absorbed
 *   by the unmeasured placeholders above it — their heights are guesses, so the nearest ones give or take the
 *   difference and the content above the viewport keeps its total height, with no scroll command (a fling through
 *   them carries on). Only when nothing above is left to absorb does the scroll offset move by the remainder, at once
 *   for the group's own change (it is already drawn) and after the commit for a placeholder change. The learned ratio
 *   re-estimates rows below the visible rows at once; the unmeasured rows above take it once the scroll view is at
 *   rest (no scroll event for WINDOW_IDLE_MS), with one scroll command for the difference — never during a fling — so
 *   estimates above that absorption squeezed, or that were far off, are put right between gestures. A growth above is
 *   staged: the content first grows by the difference at its end (a slack row; nothing on screen moves), and once the
 *   root's layout confirms the new size the growth moves above and the command goes, so a scroll view deep in the
 *   document never clamps the command against a content size that has not caught up. A group that mounts wholly above
 *   the visible rows draws inside a box held at its row's height until its measure lands, so its true height and the
 *   absorption commit together (no frame with the content below pushed by the difference). A group tells
 *   content inside it (CodeBlock's line windowing) through ChromeScrollAnchorContext whether it is the one anchoring,
 *   so one change is never compensated twice. A width change rescales the estimates and re-measures what is mounted
 *   under the same rule.
 * - Offset: the Animated value's JavaScript reading lags a native-driven scroll until a listener is attached, so a
 *   document mounting into an already-scrolled screen seeds the viewport from window positions once its root has
 *   measured (`measureOffsetFrom`); the scroll events take over from there.
 */
import React from 'react';
import {View} from 'react-native';
import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';
import type {BaseTargetProps} from '../../internal/base';
import {withInspectRef} from '../../platform/inspect/registry';
import {
  ChromeScrollAnchorContext,
  type ChromeScroll,
  type ChromeScrollAnchor,
  type ChromeScrollMeasurable,
  type ChromeScrollViewport,
} from '../../platform/chromeScroll';
import type {BlockNode} from './parse';
import {blockWeight, type BlockGroup} from './groups';

/** Viewports composed ahead of the visible one, on each side. */
export const WINDOW_OVERSCAN_VIEWPORTS = 2;
/** Groups that may join the mounted set in one update (the rest follow on the next frames). */
export const WINDOW_MOUNTS_PER_UPDATE = 2;
/**
 * The viewport height assumed before the scroll view has reported one (a phone screen). A fed source reports its size
 * at its scroll view's first layout, so this covers the first frame only.
 */
export const WINDOW_DEFAULT_VIEWPORT = 800;
/** Average glyph advance as a fraction of the font size, for the lines-per-block estimate. */
const AVERAGE_GLYPH_EM = 0.5;
/** A placeholder that absorbed a neighbour's growth keeps at least this height (dp), so a row never vanishes. */
const MIN_PLACEHOLDER_HEIGHT = 1;
/** No scroll event for this long means the scroll view is at rest (a fling reports every frame until it ends). */
export const WINDOW_IDLE_MS = 150;

/** What a group's native selectable runs tell the window: whether one of them holds a selection (the group then stays). */
export interface WindowGroupControl {
  readonly holdSelection: (held: boolean) => void;
}
export const WindowGroupContext =
  React.createContext<WindowGroupControl | null>(null);
WindowGroupContext.displayName = 'AstryxMarkdownWindowGroup';

/** Markdown's handle reaches the window through this: a group is mounted on request (an anchor jump). */
export interface WindowedBlocksHandle {
  /**
   * Mounts group `index` (whatever the viewport) and calls `done` once it is laid out, or at once when it already is;
   * the group stays until the next viewport update after that.
   */
  reveal(index: number, done: () => void): void;
}

export interface WindowedBlocksProps {
  readonly ref?: React.Ref<WindowedBlocksHandle>;
  readonly blocks: readonly BlockNode[];
  readonly groups: readonly BlockGroup[];
  readonly source: ChromeScroll;
  /** The gap between top-level blocks (dp), for the estimate and between the groups. */
  readonly gap: number;
  /** The body face: lines are estimated at this size and height. */
  readonly fontSize: number;
  readonly lineHeight: number;
  /** The widest prose line (Markdown's `contentWidth`); the estimate uses the smaller of it and the laid-out width. */
  readonly contentWidth: number;
  /** Draws blocks `[start, end)` exactly as the whole document would (BlockFrame list, or SelectableBlocks). */
  readonly renderGroup: (start: number, end: number) => React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly baseProps?: BaseTargetProps;
}

type Rows = {
  /** Each group's height as the window knows it (measured, or the current estimate). */
  heights: number[];
  /** Whether `heights[i]` was measured at the current width. */
  measured: boolean[];
};

/** A host instance as something `measureInContent` takes (React Native's host views carry `measureLayout`), or null. */
function hostMeasurable(node: unknown): ChromeScrollMeasurable | null {
  if (node === null || typeof node !== 'object') {
    return null;
  }
  return typeof (node as {measureLayout?: unknown}).measureLayout === 'function'
    ? (node as ChromeScrollMeasurable)
    : null;
}

/** The estimated height of a group at a width, before the learned ratio. */
export function estimateGroupHeight(
  blocks: readonly BlockNode[],
  group: BlockGroup,
  width: number,
  fontSize: number,
  lineHeight: number,
  gap: number,
): number {
  const charsPerLine = Math.max(
    8,
    Math.floor(width / (fontSize * AVERAGE_GLYPH_EM)),
  );
  let height = 0;
  for (let index = group.start; index < group.end; index++) {
    const weight = blockWeight(blocks[index]!);
    const lines = Math.max(1, Math.ceil(weight / charsPerLine));
    height += lines * lineHeight;
  }
  return height + Math.max(0, group.end - group.start - 1) * gap;
}

/** The mounted set for a viewport: the groups whose rows intersect the window `[from, to]` (content coordinates relative to the document's top). */
export function groupsInWindow(
  heights: readonly number[],
  gap: number,
  from: number,
  to: number,
): {first: number; last: number} | null {
  let y = 0;
  let first = -1;
  let last = -1;
  for (let index = 0; index < heights.length; index++) {
    const bottom = y + heights[index]!;
    if (bottom >= from && y <= to) {
      if (first === -1) {
        first = index;
      }
      last = index;
    } else if (first !== -1) {
      break;
    }
    y = bottom + gap;
  }
  return first === -1 ? null : {first, last};
}

export function WindowedBlocks({
  ref,
  blocks,
  groups,
  source,
  gap,
  fontSize,
  lineHeight,
  contentWidth,
  renderGroup,
  style,
  testID,
  baseProps,
}: WindowedBlocksProps): React.JSX.Element {
  // The root's host view (measured in the scroll view's content; React Native's host instance has measureLayout).
  const rootRef = React.useRef<React.ComponentRef<typeof View> | null>(null);
  const [width, setWidth] = React.useState(0);
  const rows = React.useRef<Rows>({heights: [], measured: []});
  const ratio = React.useRef(1);
  const top = React.useRef(0);
  const viewport = React.useRef<ChromeScrollViewport>(source.getViewport());
  const held = React.useRef(new Set<number>());
  // Whether the offset has been read from window positions once (or a scroll event arrived).
  const seeded = React.useRef(false);
  // Groups asked for by `reveal`, with what to call once they are laid out; mounted whatever the viewport until then,
  // and (`revealed`) until the offset next changes: the scroll the caller sends lands after this update, and the group
  // must not leave and come back in between.
  const revealing = React.useRef(new Map<number, Array<() => void>>());
  const revealed = React.useRef(new Set<number>());
  const frame = React.useRef<number | null>(null);
  // Bumped when estimates change (the learned ratio, a new width), so placeholders take their new heights.
  const [version, setVersion] = React.useState(0);
  // The offset change owed to re-estimated placeholders above the visible rows, applied once their heights commit.
  const pendingScroll = React.useRef(0);
  // Unmeasured rows above the visible rows wait for the scroll view to rest before taking the learned ratio.
  const aboveDirty = React.useRef(false);
  // A growth above staged behind a slack row at the end (content size first), with the new heights to apply; `armed`
  // once the slack commit's own layout report has passed, so the next root report releases it whatever the height
  // (a group shrinking in the same commit must not keep the stage, and its slack row, for good).
  const staged = React.useRef<{
    delta: number;
    heights: Map<number, number>;
    rootHeight: number;
    armed: boolean;
  } | null>(null);
  const [slack, setSlack] = React.useState(0);
  const rootHeight = React.useRef(0);
  const idleTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleIdleRef = React.useRef<() => void>(() => undefined);

  // The raw estimate of each group at a width (before the learned ratio), computed once per group and width: a layout
  // report (streaming's last group fires them continuously) must not walk every block again.
  const rawEstimates = React.useRef<{
    key: string;
    byGroup: Map<BlockGroup, number>;
  }>({key: '', byGroup: new Map()});
  const rawEstimate = React.useCallback(
    (group: BlockGroup, w: number): number => {
      const at = Math.min(w > 0 ? w : contentWidth, contentWidth);
      const key = `${at}|${fontSize}|${lineHeight}|${gap}`;
      if (rawEstimates.current.key !== key) {
        rawEstimates.current = {key, byGroup: new Map()};
      }
      const cached = rawEstimates.current.byGroup.get(group);
      if (cached !== undefined) {
        return cached;
      }
      const estimate = estimateGroupHeight(
        blocks,
        group,
        at,
        fontSize,
        lineHeight,
        gap,
      );
      rawEstimates.current.byGroup.set(group, estimate);
      return estimate;
    },
    [blocks, contentWidth, fontSize, lineHeight, gap],
  );
  // The estimates at the current width, for every group (measured heights kept where the width did not change).
  const estimateAt = React.useCallback(
    (group: BlockGroup, w: number) => rawEstimate(group, w) * ratio.current,
    [rawEstimate],
  );
  // New groups (a new document, or a stream that grew): a group with the same bounds keeps its measured height.
  const previousGroups = React.useRef<readonly BlockGroup[]>([]);
  if (previousGroups.current !== groups) {
    const heights: number[] = [];
    const measured: boolean[] = [];
    for (let index = 0; index < groups.length; index++) {
      const before = previousGroups.current[index];
      const same =
        before !== undefined &&
        before.start === groups[index]!.start &&
        before.end === groups[index]!.end &&
        rows.current.measured[index] === true;
      heights.push(
        same ? rows.current.heights[index]! : estimateAt(groups[index]!, width),
      );
      measured.push(same);
    }
    rows.current = {heights, measured};
    previousGroups.current = groups;
  }
  // The first render mounts the whole first window at once (no budget): what is on screen appears in one frame.
  const [mounted, setMounted] = React.useState<readonly number[]>(() => {
    const {offset, height} = viewport.current;
    const vh = height > 0 ? height : WINDOW_DEFAULT_VIEWPORT;
    const wanted = groupsInWindow(
      rows.current.heights,
      gap,
      offset - WINDOW_OVERSCAN_VIEWPORTS * vh,
      offset + vh + WINDOW_OVERSCAN_VIEWPORTS * vh,
    );
    if (wanted === null) {
      return [];
    }
    const out: number[] = [];
    for (let index = wanted.first; index <= wanted.last; index++) {
      out.push(index);
    }
    return out;
  });
  const mountedRef = React.useRef<readonly number[]>(mounted);
  mountedRef.current = mounted;

  /** Recomputes the mounted set from the viewport and the rows; schedules another pass while groups still wait. */
  const updateRef = React.useRef<() => void>(() => undefined);
  const update = React.useCallback(() => {
    frame.current = null;
    const {offset, height: viewportHeight} = viewport.current;
    const vh = viewportHeight > 0 ? viewportHeight : WINDOW_DEFAULT_VIEWPORT;
    const visibleFrom = offset - top.current;
    const wanted = groupsInWindow(
      rows.current.heights,
      gap,
      visibleFrom - WINDOW_OVERSCAN_VIEWPORTS * vh,
      visibleFrom + vh + WINDOW_OVERSCAN_VIEWPORTS * vh,
    );
    const keep = groupsInWindow(
      rows.current.heights,
      gap,
      visibleFrom - (WINDOW_OVERSCAN_VIEWPORTS + 0.5) * vh,
      visibleFrom + vh + (WINDOW_OVERSCAN_VIEWPORTS + 0.5) * vh,
    );
    const current = mountedRef.current;
    const next = new Set<number>();
    for (const index of current) {
      if (
        held.current.has(index) ||
        (keep !== null && index >= keep.first && index <= keep.last)
      ) {
        next.add(index);
      }
    }
    revealing.current.forEach((_done, index) => next.add(index));
    revealed.current.forEach(index => next.add(index));
    let pending = 0;
    if (wanted !== null) {
      // The missing groups, nearest to the visible rows first, up to the budget.
      const centre = visibleFrom + vh / 2;
      const missing: Array<{index: number; distance: number}> = [];
      let y = 0;
      for (let index = 0; index < rows.current.heights.length; index++) {
        const h = rows.current.heights[index]!;
        if (index >= wanted.first && index <= wanted.last && !next.has(index)) {
          missing.push({index, distance: Math.abs(y + h / 2 - centre)});
        }
        y += h + gap;
      }
      missing.sort((a, b) => a.distance - b.distance);
      missing
        .slice(0, WINDOW_MOUNTS_PER_UPDATE)
        .forEach(entry => next.add(entry.index));
      pending = Math.max(0, missing.length - WINDOW_MOUNTS_PER_UPDATE);
    }
    const sorted = [...next].sort((a, b) => a - b);
    const same =
      sorted.length === current.length &&
      sorted.every((index, k) => index === current[k]);
    if (!same) {
      setMounted(sorted);
    }
    if (pending > 0 && frame.current === null) {
      frame.current = requestAnimationFrame(() => updateRef.current());
    }
  }, [gap]);
  updateRef.current = update;

  // The viewport: the source's offset and sizes, while mounted.
  React.useEffect(() => {
    viewport.current = source.getViewport();
    const unsubscribe = source.subscribeViewport(next => {
      const contentChanged =
        next.contentHeight !== viewport.current.contentHeight;
      if (next.offset !== viewport.current.offset) {
        seeded.current = true;
        revealed.current.clear();
        if (aboveDirty.current) {
          scheduleIdleRef.current();
        }
      }
      viewport.current = next;
      const root = hostMeasurable(rootRef.current);
      if (contentChanged && root !== null) {
        source.measureInContent(root, f => {
          top.current = f.y;
          update();
        });
      }
      update();
    });
    update();
    return () => {
      unsubscribe();
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
      }
      frame.current = null;
      if (idleTimer.current !== null) {
        clearTimeout(idleTimer.current);
      }
      idleTimer.current = null;
    };
  }, [source, update]);

  /**
   * At rest: the unmeasured rows above the visible rows take the learned ratio (absorption may have squeezed them, or
   * they were far off), and one scroll command keeps what is on screen in place. Scheduled after each scroll event
   * while rows wait, so it runs only once the events stop.
   */
  const applyAbove = React.useCallback(() => {
    idleTimer.current = null;
    aboveDirty.current = false;
    if (viewport.current.offset <= 0 || staged.current !== null) {
      return;
    }
    const visibleFrom = viewport.current.offset - top.current;
    let y = 0;
    let delta = 0;
    const heights = new Map<number, number>();
    for (let k = 0; k < groups.length; k++) {
      const old = rows.current.heights[k]!;
      if (y + old > visibleFrom + 0.5) {
        break;
      }
      if (!rows.current.measured[k]) {
        const estimate = estimateAt(groups[k]!, width);
        if (Math.abs(estimate - old) >= 0.5) {
          heights.set(k, estimate);
          delta += estimate - old;
        }
      }
      y += old + gap;
    }
    if (Math.abs(delta) < 0.5) {
      return;
    }
    if (delta < 0) {
      // Rows above shrink: the offset only decreases, which no content size can clamp. The command goes after the
      // commit that mounts the new heights (the layout effect below).
      heights.forEach((height, k) => {
        rows.current.heights[k] = height;
      });
      pendingScroll.current += delta;
      setVersion(v => v + 1);
      return;
    }
    // Rows above grow: a scroll view deep in the document could clamp the command against a content size that has not
    // grown yet, so the content first grows by the difference at its end (nothing on screen moves); the root's next
    // layout report applies the growth above and sends the command (onRootLayout).
    staged.current = {
      delta,
      heights,
      rootHeight: rootHeight.current,
      armed: false,
    };
    setSlack(delta);
  }, [groups, width, gap, estimateAt]);
  scheduleIdleRef.current = () => {
    if (idleTimer.current !== null) {
      clearTimeout(idleTimer.current);
    }
    idleTimer.current = setTimeout(applyAbove, WINDOW_IDLE_MS);
  };

  const onRootLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      rootHeight.current = event.nativeEvent.layout.height;
      const stagedNow = staged.current;
      if (
        stagedNow !== null &&
        (stagedNow.armed ||
          rootHeight.current >= stagedNow.rootHeight + stagedNow.delta - 0.5)
      ) {
        // The content size includes the slack (the root grew by it, or this is already the report after the slack
        // commit): move the growth above the visible rows and let the command go after this commit (the layout effect
        // below), which also drops the slack.
        staged.current = null;
        stagedNow.heights.forEach((height, k) => {
          rows.current.heights[k] = height;
        });
        pendingScroll.current += stagedNow.delta;
        setSlack(0);
        setVersion(v => v + 1);
      } else if (stagedNow !== null) {
        stagedNow.armed = true;
      }
      const w = event.nativeEvent.layout.width;
      if (w > 0 && Math.abs(w - width) > 0.5) {
        // A new width: measured heights become estimates again (text reflows: more lines at a narrower width).
        const before = rows.current.heights;
        if (width > 0) {
          const scale = width / w;
          rows.current = {
            heights: before.map((h, index) =>
              rows.current.measured[index]
                ? h * scale
                : estimateAt(groups[index]!, w),
            ),
            measured: rows.current.measured.map(() => false),
          };
        } else {
          rows.current = {
            heights: groups.map(group => estimateAt(group, w)),
            measured: groups.map(() => false),
          };
        }
        // The rows above the visible rows changed height together: the offset follows once they are committed.
        if (
          viewport.current.offset > 0 &&
          before.length === rows.current.heights.length
        ) {
          const visibleFrom = viewport.current.offset - top.current;
          let y = 0;
          let delta = 0;
          for (let k = 0; k < before.length; k++) {
            const old = before[k]!;
            if (y + old > visibleFrom + 0.5) {
              break;
            }
            delta += rows.current.heights[k]! - old;
            y += old + gap;
          }
          if (Math.abs(delta) >= 0.5) {
            pendingScroll.current += delta;
          }
        }
        setWidth(w); // re-renders the placeholders at their new heights
        update(); // the rows moved: the mounted set follows the new estimates
      }
      const root = hostMeasurable(rootRef.current);
      if (root !== null) {
        source.measureInContent(root, f => {
          if (Math.abs(f.y - top.current) > 0.5) {
            top.current = f.y;
            update();
          }
          // Where the scroll view actually is (a document mounting into an already-scrolled screen): the source tells
          // the viewport listeners, which recomputes the window.
          if (!seeded.current) {
            seeded.current = true;
            source.measureOffsetFrom(root, f.y);
          }
        });
      }
    },
    [width, groups, gap, estimateAt, source, update],
  );

  const onGroupLayout = React.useCallback(
    (index: number, event: LayoutChangeEvent) => {
      const h = event.nativeEvent.layout.height;
      if (h <= 0) {
        return;
      }
      const waiting = revealing.current.get(index);
      if (waiting !== undefined) {
        revealing.current.delete(index);
        revealed.current.add(index);
        waiting.forEach(done => done());
      }
      const previous = rows.current.heights[index] ?? 0;
      const wasMeasured = rows.current.measured[index] === true;
      if (wasMeasured && Math.abs(h - previous) < 0.5) {
        return;
      }
      // The rows as they were laid out before this report: the anchor rule judges by them.
      const before = rows.current.heights.slice();
      rows.current.heights[index] = h;
      rows.current.measured[index] = true;
      // A group that drew inside a box (mounted above the visible rows) leaves it with this commit, at its height.
      let changed = !wasMeasured;
      // The learned ratio: measured over estimated, over every measured group (clamped: a document of code boxes or
      // of one-word lines must not drag the others' estimates to extremes).
      let measuredSum = 0;
      let estimatedSum = 0;
      for (let k = 0; k < groups.length; k++) {
        if (!rows.current.measured[k]) {
          continue;
        }
        measuredSum += rows.current.heights[k]!;
        estimatedSum += rawEstimate(groups[k]!, width);
      }
      // The rows wholly above the visible rows (by the rows as they were): the anchor rule's territory.
      const visibleFrom = viewport.current.offset - top.current;
      let aboveCount = 0;
      {
        let y = 0;
        for (let k = 0; k < before.length; k++) {
          const old = before[k]!;
          if (y + old > visibleFrom + 0.5) {
            break;
          }
          aboveCount = k + 1;
          y += old + gap;
        }
      }
      if (estimatedSum > 0) {
        ratio.current = Math.min(3, Math.max(0.3, measuredSum / estimatedSum));
        // Rows at or below the visible rows take the new estimate; rows above keep their height for now (moving them
        // would move what is on screen) and take it once the scroll view rests (applyAbove).
        for (let k = aboveCount; k < groups.length; k++) {
          if (rows.current.measured[k]) {
            continue;
          }
          const estimate = estimateAt(groups[k]!, width);
          if (Math.abs(estimate - rows.current.heights[k]!) >= 0.5) {
            changed = true;
          }
          rows.current.heights[k] = estimate;
        }
        for (let k = 0; k < aboveCount; k++) {
          if (rows.current.measured[k]) {
            continue;
          }
          if (
            Math.abs(
              estimateAt(groups[k]!, width) - rows.current.heights[k]!,
            ) >= 0.5
          ) {
            aboveDirty.current = true;
            scheduleIdleRef.current();
            break;
          }
        }
      }
      // Anchor: this group lay wholly above the visible rows and changed height. The unmeasured placeholders above it
      // absorb the difference first (nearest first; their heights are guesses), so the content above the viewport keeps
      // its total height and no scroll command is needed; what they cannot absorb moves the offset, at once (the group
      // is already drawn at its new height).
      if (index < aboveCount && viewport.current.offset > 0) {
        let remainder = h - previous;
        for (let k = index - 1; k >= 0 && Math.abs(remainder) >= 0.5; k--) {
          if (rows.current.measured[k]) {
            continue;
          }
          const current = rows.current.heights[k]!;
          if (remainder > 0) {
            const give = Math.min(
              remainder,
              Math.max(0, current - MIN_PLACEHOLDER_HEIGHT),
            );
            rows.current.heights[k] = current - give;
            remainder -= give;
          } else {
            rows.current.heights[k] = current - remainder;
            remainder = 0;
          }
          changed = true;
        }
        if (Math.abs(remainder) >= 0.5) {
          const to = Math.max(0, viewport.current.offset + remainder);
          if (source.scrollTo(to, false)) {
            viewport.current = {...viewport.current, offset: to};
          }
        }
      }
      if (changed || pendingScroll.current !== 0) {
        setVersion(v => v + 1);
      }
      update();
    },
    [groups, width, gap, rawEstimate, estimateAt, source, update],
  );

  // The placeholders' share of an anchor correction (a width change moved the rows above; the at-rest correction took
  // the learned ratio above), once their new heights are committed: the commit's mount items are enqueued before this
  // runs, so the heights land first and the scroll right after.
  React.useLayoutEffect(() => {
    const owed = pendingScroll.current;
    if (owed === 0) {
      return;
    }
    pendingScroll.current = 0;
    const to = Math.max(0, viewport.current.offset + owed);
    if (source.scrollTo(to, false)) {
      viewport.current = {...viewport.current, offset: to};
    }
    // The rows moved and the offset with them: the mounted set follows from the offset that now holds.
    update();
  }, [version, width, source, update]);

  // Whether group `index` lies wholly above the visible rows now (by the rows as they stand): the group then owns the
  // anchor for any height change inside it (ChromeScrollAnchorContext), and an inner windower must not compensate too.
  // Ordering: an inner part asks during its own layout report, before this group's report lands, so the rows it reads
  // are the ones onGroupLayout will judge by (its pre-report heights); the two agree.
  const isGroupAnchoring = React.useCallback(
    (index: number): boolean => {
      if (viewport.current.offset <= 0) {
        return false;
      }
      const visibleFrom = viewport.current.offset - top.current;
      let y = 0;
      for (let k = 0; k < index; k++) {
        y += rows.current.heights[k]! + gap;
      }
      return y + (rows.current.heights[index] ?? 0) <= visibleFrom + 0.5;
    },
    [gap],
  );
  const anchors = React.useMemo(
    () =>
      groups.map((_group, index): ChromeScrollAnchor => ({
        isAnchoring: () => isGroupAnchoring(index),
      })),
    [groups, isGroupAnchoring],
  );

  React.useImperativeHandle(
    ref,
    (): WindowedBlocksHandle => ({
      reveal: (index, done) => {
        if (index < 0 || index >= groups.length) {
          return;
        }
        if (
          mountedRef.current.includes(index) &&
          rows.current.measured[index] === true
        ) {
          done();
          return;
        }
        const waiting = revealing.current.get(index) ?? [];
        waiting.push(done);
        revealing.current.set(index, waiting);
        updateRef.current();
      },
    }),
    [groups],
  );

  const controls = React.useMemo(
    () =>
      groups.map((_group, index): WindowGroupControl => ({
        holdSelection: (isHeld: boolean) => {
          if (isHeld) {
            held.current.add(index);
          } else {
            held.current.delete(index);
          }
        },
      })),
    [groups],
  );

  const mountedSet = React.useMemo(() => new Set(mounted), [mounted]);
  // A group mounting wholly above the visible rows, not yet measured, draws inside a box held at its row's height
  // (overflow hidden; the box is off screen) until its content reports its height: the box takes the measured height
  // in the same commit as the placeholders above absorb the difference, so nothing on screen moves in between. A group
  // at or below the visible rows, or one measured before, draws at its own height.
  const visibleFrom = viewport.current.offset - top.current;
  let yAt = 0;
  return (
    <View
      {...baseProps}
      ref={withInspectRef(baseProps ?? {}, rootRef)}
      style={style}
      {...(testID !== undefined ? {testID} : null)}
      onLayout={onRootLayout}>
      {groups.map((group, index) => {
        const height = rows.current.heights[index]!;
        const rowTop = yAt;
        yAt += height + gap;
        if (!mountedSet.has(index)) {
          return (
            <View
              key={index}
              style={{height}}
              {...(testID !== undefined
                ? {testID: `${testID}-placeholder-${index}`}
                : null)}
            />
          );
        }
        const boxed =
          rows.current.measured[index] !== true &&
          viewport.current.offset > 0 &&
          rowTop + height <= visibleFrom + 0.5;
        const content = (
          <View
            style={{gap}}
            onLayout={event => onGroupLayout(index, event)}
            {...(testID !== undefined
              ? {testID: `${testID}-group-${index}`}
              : null)}>
            {renderGroup(group.start, group.end)}
          </View>
        );
        return (
          <WindowGroupContext.Provider key={index} value={controls[index]!}>
            <ChromeScrollAnchorContext.Provider value={anchors[index]!}>
              {boxed ? (
                <View
                  style={{height, overflow: 'hidden'}}
                  {...(testID !== undefined
                    ? {testID: `${testID}-box-${index}`}
                    : null)}>
                  {content}
                </View>
              ) : (
                content
              )}
            </ChromeScrollAnchorContext.Provider>
          </WindowGroupContext.Provider>
        );
      })}
      {slack > 0 ? (
        <View
          style={{height: slack}}
          {...(testID !== undefined ? {testID: `${testID}-slack`} : null)}
        />
      ) : null}
    </View>
  );
}
