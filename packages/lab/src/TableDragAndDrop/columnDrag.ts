// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file columnDrag.ts
 * @input The column handles in a Table's scroll area, List's pointer input
 *   and edge autoscroll (`@astryxdesign/core/internal/reorder-mode`), and the
 *   column reorder it moves the columns through (columnReorder.ts)
 * @output `createColumnDrag`: a column's drag along the inline axis. A mouse
 *   drags at once and a finger after a hold. The column dims and its preview
 *   follows the pointer (columnReorderPreview.ts). A line marks the drop
 *   place nearest the dragged column, the scroll area scrolls near its
 *   inline edges, and the drop reports the move once, at the release
 * @position Internal to columnReorder.ts. It reads the header cells' boxes
 *   and the scroll offset as a drag begins, the boxes again only once column
 *   windowing mounts other cells, and the offset again only after a scroll
 *   it did not cause, through List's scroll watch; a move reads no layout
 */

import {
  attachReorderHold,
  attachReorderMouse,
  autoscrollStep,
  clearReordering,
  markReordering,
  reorderAutoscroll,
  type EdgeAutoscroll,
  type ReorderMessages,
  type ReorderPointerEvent,
  type ReorderScrollWatch,
  watchReorderScroll,
} from '@astryxdesign/core/internal/reorder-mode';
import {isRtlElement as isRtl} from '@astryxdesign/core/internal/touch';
import {createColumnPreview, type ColumnPreview} from './columnReorderPreview';

/** What a column drag reads from, and reports through, its reorder. */
export interface ColumnDragHost {
  keys(): ReadonlyArray<string>;
  headerOf(key: string): HTMLElement | null;
  /** The column whose handle holds `target`, or null. */
  handleAt(
    target: EventTarget | null,
  ): {key: string; handle: HTMLElement} | null;
  scrollArea(): HTMLElement | null;
  /** The places, in the order, that the column at `from` can drop at. */
  rangeFrom(from: number): {start: number; end: number};
  /** Shows the insertion line at `x`, from `top` for `height`, in content px. */
  showLine(x: number, top: number, height: number): void;
  hideLine(): void;
  /** Ends reorder mode, if a column is in it. */
  endMode(): void;
  announce(message: string): void;
  messages(): ReorderMessages;
  /** Reports a move, which announces `landed` once it lands, else `kept`. */
  report(move: {
    readonly key: string;
    readonly to: number;
    readonly landed: () => string;
    readonly kept: string;
  }): void;
}

/** The drags of a Table's column handles. */
export interface ColumnDrag {
  /** Attaches the pointer input to the scroll area `area`. Returns the detach. */
  attach(area: HTMLElement, isCoarsePointer: boolean): () => void;
  isActive(): boolean;
  /** Whether `handle`'s last press dragged, so its click is not a toggle. */
  takeDrag(handle: HTMLElement): boolean;
  /** `handle` left the page: a drag from it can no longer end, so it ends. */
  release(handle: HTMLElement): void;
  dispose(): void;
}

/** A column's place for a drag: its box in the scroll area's content. */
interface Slot {
  readonly key: string;
  readonly left: number;
  readonly right: number;
  /**
   * A pinned header cell sticks where it shows, so its box is kept from the
   * scroll area's visible start, not from the content's.
   */
  readonly isPinned: boolean;
}

/** Half the drop line's 2 px. */
const LINE_HALF_WIDTH = 1;

/**
 * A pinned header cell's box from the scroll area's visible start. A cell
 * stuck at the left has its inner edge on the right.
 */
interface PinnedCell {
  readonly left: number;
  readonly right: number;
  readonly isAtLeft: boolean;
}

interface PinnedColumns {
  readonly cells: ReadonlyArray<PinnedCell>;
  readonly fromLeft: ReadonlyArray<PinnedCell>;
  readonly fromRight: ReadonlyArray<PinnedCell>;
}

interface Drag {
  readonly key: string;
  readonly area: HTMLElement;
  readonly table: HTMLTableElement;
  /** The drop places: the header cells mounted when they were read. */
  slots: ReadonlyArray<Slot>;
  /**
   * Every pinned header cell, such as the selection column's, from the
   * scroll area's visible start: they cover the edges that scroll under
   * them.
   */
  pinned: PinnedColumns;
  /** The keys of those cells, in order, to tell when others mount. */
  mounted: string;
  /** The dragged column's box, in the scroll area's content. */
  readonly source: {readonly left: number; readonly right: number};
  /** The column's box and the scroll area's, in the viewport, at pickup. */
  readonly sourceBox: {readonly left: number; readonly right: number};
  readonly areaBox: {readonly left: number; readonly right: number};
  /**
   * The line's top and height, and the table's left and right edges, in the
   * scroll area's content.
   */
  readonly line: {
    readonly top: number;
    readonly height: number;
    readonly left: number;
    readonly right: number;
  };
  readonly isRtl: boolean;
  readonly scrollAtBegin: number;
  /** The scroll offset the drag knows of, and the range it can take. */
  scroll: number;
  readonly scrollRange: {readonly min: number; readonly max: number};
  /** The watch of the area for a scroll the drag did not cause. */
  readonly watch: ReorderScrollWatch;
  readonly pointerAtBegin: number;
  pointer: number;
  /** The key of the column whose place the drop takes. */
  target: string;
  readonly autoscroll: EdgeAutoscroll;
  readonly preview: ColumnPreview | null;
}

// Table renders the individually keyed column headers after any group rows.
export function leafHeaderCells(table: HTMLTableElement | null | undefined) {
  const rows = table?.tHead?.rows;
  return rows == null ? [] : Array.from(rows[rows.length - 1]?.cells ?? []);
}

export function createColumnDrag(host: ColumnDragHost): ColumnDrag {
  let drag: Drag | null = null;
  // The handle whose press became a drag, until its click, its next press,
  // or a task after a release that raises no click.
  let draggedHandle: HTMLElement | null = null;
  /** Drops a mouse drag's mark a task after its release. */
  let markTimer: ReturnType<typeof setTimeout> | undefined;

  /** The keys of the table's mounted header cells: a DOM read, no layout. */
  const mountedIn = (table: HTMLTableElement) =>
    leafHeaderCells(table)
      .map(header => header.getAttribute('data-column-key'))
      .join('\n');

  /**
   * Where the scroll area's content starts in the viewport: inside its
   * border, and inside a scrollbar on its left, as in right-to-left.
   */
  const contentStart = (area: HTMLElement) =>
    area.getBoundingClientRect().left + area.clientLeft;

  /** Reads the mounted header cells' boxes, in the scroll area's content. */
  const measure = (area: HTMLElement, scroll: number): Slot[] => {
    const start = contentStart(area);
    const view = area.ownerDocument.defaultView;
    const headers = new Map<string, HTMLTableCellElement>();
    for (const cell of leafHeaderCells(area.querySelector('table'))) {
      const key = cell.getAttribute('data-column-key');
      if (key != null && !headers.has(key)) {
        headers.set(key, cell);
      }
    }
    return host.keys().flatMap(key => {
      const header = headers.get(key);
      if (header == null) {
        return [];
      }
      const box = header.getBoundingClientRect();
      const isPinned = view?.getComputedStyle(header).position === 'sticky';
      const offset = (isPinned ? 0 : scroll) - start;
      return [
        {key, left: box.left + offset, right: box.right + offset, isPinned},
      ];
    });
  };

  /**
   * Every pinned header cell, from the scroll area's visible start. Its
   * side is its sticky inset's: a cell stuck at the left has a left inset.
   */
  const measurePinned = (area: HTMLElement): PinnedColumns => {
    const start = contentStart(area);
    const view = area.ownerDocument.defaultView;
    const cells = leafHeaderCells(area.querySelector('table')).flatMap(cell => {
      const style = view?.getComputedStyle(cell);
      if (style?.position !== 'sticky') {
        return [];
      }
      const box = cell.getBoundingClientRect();
      return [
        {
          left: box.left - start,
          right: box.right - start,
          isAtLeft: style.left !== 'auto',
        },
      ];
    });
    return {
      cells,
      fromLeft: cells
        .filter(cell => cell.isAtLeft)
        .sort((a, b) => a.left - b.left),
      fromRight: cells
        .filter(cell => !cell.isAtLeft)
        .sort((a, b) => b.right - a.right),
    };
  };

  /** A drop place's box in the content, at the scroll offset `scroll`. */
  const boxAt = (slot: Slot, scroll: number) =>
    slot.isPinned
      ? {left: slot.left + scroll, right: slot.right + scroll}
      : slot;

  /** The distance the dragged column has travelled in the content. */
  const travelOf = (current: Drag, scroll: number) =>
    current.pointer - current.pointerAtBegin + scroll - current.scrollAtBegin;

  /**
   * Places the line at the drop place nearest the dragged column's centre,
   * among the places it can drop at.
   */
  const place = (current: Drag) => {
    // A scroll the drag did not cause: its one read of the offset, before
    // the drag writes.
    if (current.watch.takeStale()) {
      current.scroll = current.area.scrollLeft;
    }
    current.watch.noteWrite();
    const mounted = mountedIn(current.table);
    if (mounted !== current.mounted) {
      current.mounted = mounted;
      current.slots = measure(current.area, current.scroll);
      current.pinned = measurePinned(current.area);
    }
    const order = host.keys();
    const indexByKey = new Map(order.map((key, index) => [key, index]));
    const from = indexByKey.get(current.key);
    if (from == null) {
      current.target = current.key;
      host.hideLine();
      return;
    }
    const {start, end} = host.rangeFrom(from);
    const {scroll} = current;
    const travel = travelOf(current, scroll);
    current.preview?.move(travel);
    const center = (current.source.left + current.source.right) / 2;
    const at = center + travel;
    const places = current.slots.filter(slot => {
      const index = indexByKey.get(slot.key);
      return index != null && index >= start && index <= end;
    });
    // A pinned header cell covers the columns that scroll under it, so it
    // takes the drop wherever the dragged column's centre is over it.
    let target = places.find(slot => {
      const box = boxAt(slot, scroll);
      return slot.isPinned && at >= box.left && at <= box.right;
    });
    let distance = Infinity;
    for (const slot of target == null ? places : []) {
      const box = boxAt(slot, scroll);
      const gap = Math.abs((box.left + box.right) / 2 - at);
      if (gap < distance) {
        target = slot;
        distance = gap;
      }
    }
    current.target = target?.key ?? current.key;
    if (target == null || target.key === current.key) {
      host.hideLine();
      return;
    }
    // Before the target toward the order's start, after it toward its end.
    const isTowardStart = (indexByKey.get(target.key) ?? from) < from;
    const box = boxAt(target, scroll);
    const x = isTowardStart !== current.isRtl ? box.left : box.right;
    // The line stays inside the table: at its end edge, half of it would
    // widen the scroll area.
    const {left: tableLeft, right: tableRight} = current.line;
    host.showLine(
      Math.min(
        tableRight - LINE_HALF_WIDTH,
        Math.max(
          tableLeft + LINE_HALF_WIDTH,
          clearOfPinned(current, x, scroll),
        ),
      ),
      current.line.top,
      current.line.height,
    );
  };

  /**
   * Where the line at `x` shows. Pinned header cells cover the edges that
   * scroll under them. So the line stands at the inner edge of the pinned
   * run it falls in, where the dropped column comes into view.
   */
  const clearOfPinned = (current: Drag, x: number, scroll: number) => {
    const inline = x - scroll;
    const cover = current.pinned.cells.find(
      cell => inline > cell.left && inline < cell.right,
    );
    if (cover == null) {
      return x;
    }
    // Once inside a pinned run, walk its cells toward the unpinned area.
    // An insertion line already at a cell edge does not enter the run.
    if (cover.isAtLeft) {
      let edge = cover.right;
      for (const {left, right} of current.pinned.fromLeft) {
        if (edge > left - 1 && edge < right) {
          edge = right;
        }
      }
      return edge + scroll;
    }
    let edge = cover.left;
    for (const {left, right} of current.pinned.fromRight) {
      if (edge > left && edge < right + 1) {
        edge = left;
      }
    }
    return edge + scroll;
  };

  /**
   * The signed distance the next autoscroll tick scrolls: toward the inline
   * edge the dragged column passes, as a List row's drag scrolls toward a
   * block edge.
   */
  const stepOf = (current: Drag) => {
    const moved = current.pointer - current.pointerAtBegin;
    const forward = autoscrollStep(
      current.sourceBox.right + moved - current.areaBox.right,
    );
    return forward !== 0
      ? forward
      : -autoscrollStep(
          current.areaBox.left - (current.sourceBox.left + moved),
        );
  };

  const begin = (key: string, handle: HTMLElement, pointer: number) => {
    // One drag at a time: no handle takes a press while it runs.
    if (drag != null) {
      return;
    }
    // A drag ends reorder mode, keeping its moves, and says so.
    host.endMode();
    const area = host.scrollArea();
    const header = host.headerOf(key);
    const table = area?.querySelector('table');
    if (area == null || header == null || table == null) {
      return;
    }
    const areaBox = area.getBoundingClientRect();
    const sourceBox = header.getBoundingClientRect();
    const tableBox = table.getBoundingClientRect();
    const scroll = area.scrollLeft;
    const scrollMax = area.scrollWidth - area.clientWidth;
    const isRtlHeader = isRtl(header);
    const offset = scroll - areaBox.left - area.clientLeft;
    const slots = measure(area, scroll);
    const pinned = measurePinned(area);
    const mounted = mountedIn(table);
    const lineTop =
      tableBox.top - areaBox.top + area.scrollTop - area.clientTop;
    // Read before the preview writes the page.
    const preview =
      header instanceof HTMLTableCellElement
        ? createColumnPreview(header, area)
        : null;
    const current: Drag = {
      key,
      area,
      table,
      slots,
      pinned,
      mounted,
      source: {
        left: sourceBox.left + offset,
        right: sourceBox.right + offset,
      },
      sourceBox: {left: sourceBox.left, right: sourceBox.right},
      areaBox: {left: areaBox.left, right: areaBox.right},
      line: {
        top: lineTop,
        height: tableBox.height,
        left: tableBox.left + offset,
        right: tableBox.right + offset,
      },
      isRtl: isRtlHeader,
      scrollAtBegin: scroll,
      scroll,
      // A right-to-left scroll offset runs from 0 down to minus its range.
      scrollRange: isRtlHeader
        ? {min: -scrollMax, max: 0}
        : {min: 0, max: scrollMax},
      watch: watchReorderScroll(area, () => {
        if (drag === current) {
          place(current);
        }
      }),
      pointerAtBegin: pointer,
      pointer,
      target: key,
      autoscroll: reorderAutoscroll({
        step: () => (drag === current ? stepOf(current) : 0),
        apply: delta => {
          // A scroll the drag did not cause, read before the drag writes,
          // so that the tick goes on from it rather than undoing it.
          const isStale = current.watch.takeStale();
          if (isStale) {
            current.scroll = area.scrollLeft;
          }
          const before = current.scroll;
          const {min, max} = current.scrollRange;
          const next = Math.min(max, Math.max(min, before + delta));
          if (next === before) {
            // At the scroll end, a scroll read here still moves the line.
            if (isStale) {
              place(current);
            }
            return 0;
          }
          current.watch.noteOwnScroll();
          current.scroll = next;
          area.scrollLeft = next;
          place(current);
          return next - before;
        },
      }),
      preview,
    };
    drag = current;
    draggedHandle = handle;
    // List's reordering mark: under it the handles show the grabbing cursor.
    // The handle holds the pointer, so the cursor shows over the whole table.
    markReordering(area);
    // Column windowing keeps a focused column mounted while a drag scrolls
    // it away. A press does not focus a button in every browser.
    handle.focus({preventScroll: true});
    const order = host.keys();
    host.announce(
      host.messages().pickedUp(order.indexOf(key) + 1, order.length),
    );
  };

  const end = (isCancelled: boolean, releaseX?: number) => {
    const current = drag;
    if (current == null) {
      return;
    }
    // Pointerup can arrive without a final pointermove. Placement also reads
    // any scroll the watch has not folded in yet.
    if (!isCancelled && releaseX != null) {
      current.pointer = releaseX;
      place(current);
    }
    drag = null;
    clearReordering(current.area);
    current.autoscroll.stop();
    current.watch.stop();
    current.preview?.remove();
    host.hideLine();
    const order = host.keys();
    const from = order.indexOf(current.key);
    const messages = host.messages();
    if (isCancelled) {
      host.announce(messages.cancelled(from + 1, order.length));
      return;
    }
    const to = order.indexOf(current.target);
    if (from < 0) {
      return;
    }
    if (current.target === current.key || to < 0) {
      host.announce(messages.dropped(from + 1, order.length));
      return;
    }
    host.report({
      key: current.key,
      to,
      landed: () => messages.dropped(to + 1, order.length),
      kept: messages.cancelled(from + 1, order.length),
    });
  };

  const onGesture = (handle: HTMLElement, event: ReorderPointerEvent) => {
    const column = host.handleAt(handle);
    if (column == null) {
      return;
    }
    switch (event.state) {
      case 'began':
        begin(column.key, handle, event.x);
        return;
      case 'changed':
        if (drag?.key === column.key) {
          drag.pointer = event.x;
          place(drag);
          drag.autoscroll.update();
        }
        return;
      case 'ended':
      case 'cancelled':
        if (drag?.key === column.key) {
          end(event.state === 'cancelled', event.x);
        }
        return;
    }
  };

  // While a drag runs, no handle takes a press: a second pointer's press
  // would end the drag's own press without an end.
  const handleOf = (target: EventTarget | null) =>
    drag == null ? (host.handleAt(target)?.handle ?? null) : null;

  return {
    attach: (area, isCoarsePointer) => {
      const mouse = attachReorderMouse(area, () => isCoarsePointer, {
        handleOf,
        onPress: () => {
          draggedHandle = null;
        },
        onGesture: (handle, event) => {
          onGesture(handle, event);
          // A release on the handle raises a click in this task, which takes
          // the mark. A release away from the handle raises no click. Then
          // the mark goes a task later, so the next tap starts reorder mode.
          if (event.state === 'ended' || event.state === 'cancelled') {
            clearTimeout(markTimer);
            markTimer = setTimeout(() => {
              if (drag == null && draggedHandle === handle) {
                draggedHandle = null;
              }
            }, 0);
          }
        },
      });
      const head = area.querySelector<HTMLElement>('thead') ?? area;
      const detachHold = attachReorderHold(head, isCoarsePointer, {
        handleOf,
        onGesture: (handle, event) => {
          onGesture(handle, event);
          // A hold's lift raises no click to take the mark, so the next tap
          // or key on the handle starts reorder mode.
          if (
            (event.state === 'ended' || event.state === 'cancelled') &&
            draggedHandle === handle
          ) {
            draggedHandle = null;
          }
        },
      });
      // A key's click can come before the timer drops the mark. Any key in
      // the table drops it first, so Enter or Space starts reorder mode.
      const dropMarkOnKey = () => {
        if (drag == null) {
          draggedHandle = null;
        }
      };
      area.addEventListener('keydown', dropMarkOnKey, true);
      return () => {
        area.removeEventListener('keydown', dropMarkOnKey, true);
        mouse.detach();
        detachHold();
        // A drag that the detached input ran can no longer end, so it is
        // cancelled. Then the handles take presses and toggles again.
        end(true);
      };
    },
    isActive: () => drag != null,
    takeDrag: handle => {
      const dragged = draggedHandle === handle;
      draggedHandle = null;
      return dragged;
    },
    release: handle => {
      if (drag != null && draggedHandle === handle) {
        end(true);
      }
    },
    dispose: () => {
      clearTimeout(markTimer);
      if (drag != null) {
        clearReordering(drag.area);
      }
      drag?.autoscroll.stop();
      drag?.watch.stop();
      drag?.preview?.remove();
      drag = null;
    },
  };
}
