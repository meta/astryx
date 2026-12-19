// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file columnReorder.ts
 * @input Each ordered column's handle in its header cell, the latest
 *   render's options and strings, and the announcer inside the table
 * @output `createColumnReorder`: the reorder of a Table's columns along the
 *   inline axis. Reorder mode moves a column one place per arrow key or hint
 *   button, and a drag of its handle (columnDrag.ts) drops it once, at the
 *   release. An insertion line marks the new place, and every move reports
 *   once and announces once, after it lands
 * @position Internal to useTableDragAndDropColumns.tsx. It lives outside
 *   React, and a commit of the table lands its moves
 */

import type {KeyboardEvent, RefObject} from 'react';
import {isRtlElement as isRtl} from '@astryxdesign/core/internal/touch';
import {
  movableRange,
  type ReorderMessages,
} from '@astryxdesign/core/internal/reorder-mode';
import type {AnnounceFn} from '@astryxdesign/core/hooks';
import {createColumnDrag} from './columnDrag';

/** The latest render's options and strings. */
export interface ColumnReorderConfiguration {
  readonly onReorder: (move: {key: string; to: number}) => void;
  readonly isReorderable?: (key: string) => boolean;
  readonly columnKeys: ReadonlyArray<string>;
  readonly messages: ReorderMessages;
}

/** The reorder of a Table's columns, as the plugin and its parts use it. */
export interface ColumnReorder {
  readonly hintId: string;
  subscribe(listener: () => void): () => void;
  getModeKey(): string | null;
  /**
   * The ends of the order the column in reorder mode sits at: no move goes
   * past them. Null outside the mode or between the ends.
   */
  getModeEnds(): ColumnModeEnds;
  handleOf(key: string): HTMLElement | null;
  /**
   * Registers a column's handle, and the labels of all the table's columns.
   * It returns the release.
   */
  attachHandle(
    key: string,
    labels: ReadonlyMap<string, string>,
    element: HTMLElement | null,
  ): (() => void) | undefined;
  toggle(key: string): void;
  /** Starts reorder mode for a column from the app's own UI. */
  startByKey(key: string): boolean;
  endMode(): void;
  keyDown(key: string, event: KeyboardEvent): void;
  stepVisually(key: string, side: 'left' | 'right'): void;
  setHintElement(element: HTMLElement | null): void;
  /**
   * The announcer of the table's host, inside the table, so a table in a
   * modal announces in the modal. The host writes it after each commit.
   */
  readonly announcer: {current: AnnounceFn | null};
  setScrollArea(area: RefObject<HTMLDivElement | null>): void;
  setLine(line: HTMLDivElement | null): void;
  /**
   * Attaches the drags to the scroll area `area` for the primary pointer's
   * kind, or detaches them at null. The same area and kind keep the drags.
   */
  setDragArea(area: HTMLElement | null, isCoarsePointer: boolean): void;
  /** Runs after each commit of the table: a reported move lands. */
  commit(): void;
  dispose(): void;
}

/** Which ends of the order a column sits at: the first place, the last, or both. */
export type ColumnModeEnds = 'first' | 'last' | 'only' | null;

interface PendingMove {
  readonly key: string;
  readonly to: number;
  readonly landed: () => string;
  readonly kept: string;
}

export function createColumnReorder(
  hintId: string,
  configuration: {readonly current: ColumnReorderConfiguration},
): ColumnReorder {
  const handles = new Map<string, HTMLElement>();
  let labels: ReadonlyMap<string, string> = new Map();
  const releases = new Map<string, () => void>();
  const listeners = new Set<() => void>();
  let modeKey: string | null = null;
  let modeEnds: ColumnModeEnds = null;
  let hintElement: HTMLElement | null = null;
  let scrollArea: RefObject<HTMLDivElement | null> | null = null;
  // The drags' pointer input, with the scroll area and pointer kind it was
  // attached for.
  let drags: {
    readonly area: HTMLElement;
    readonly isCoarsePointer: boolean;
    readonly detach: () => void;
  } | null = null;
  const detachDrags = () => {
    drags?.detach();
    drags = null;
  };
  let line: HTMLDivElement | null = null;
  let pending: PendingMove | null = null;
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;
  // Reorder mode's line marks the edge a moved column came in through.
  let modeStep: -1 | 1 | null = null;

  const announcer: {current: AnnounceFn | null} = {current: null};
  const announce = (message: string) => announcer.current?.(message);
  const messages = () => configuration.current.messages;
  const keys = () => configuration.current.columnKeys;

  const readModeEnds = (): ColumnModeEnds => {
    const order = keys();
    const index = modeKey == null ? -1 : order.indexOf(modeKey);
    if (index < 0) {
      return null;
    }
    const isFirst = index === 0;
    const isLast = index === order.length - 1;
    if (isFirst && isLast) {
      return 'only';
    }
    return isFirst ? 'first' : isLast ? 'last' : null;
  };
  const notify = () => {
    modeEnds = readModeEnds();
    for (const listener of [...listeners]) {
      listener();
    }
  };
  const isMovable = (key: string) =>
    configuration.current.isReorderable?.(key) !== false;
  const nameAt = (order: ReadonlyArray<string>, index: number) =>
    labels.get(order[index]) || messages().itemAt(index + 1);
  const placeIn = (order: ReadonlyArray<string>, at: number) =>
    messages().place(
      nameAt(order, at),
      at + 1,
      order.length,
      at > 0 ? nameAt(order, at - 1) : null,
      at < order.length - 1 ? nameAt(order, at + 1) : null,
    );

  // Table names each header cell by its column's key.
  const headerOf = (key: string) =>
    Array.from(
      scrollArea?.current?.querySelectorAll<HTMLElement>('thead th') ?? [],
    ).find(header => header.getAttribute('data-column-key') === key) ?? null;

  /** Shows the line at `x`, in viewport pixels, beside the table's cells. */
  const showLineAt = (x: number) => {
    const area = scrollArea?.current;
    const table = area?.querySelector('table');
    if (line == null || area == null || table == null) {
      return;
    }
    const areaBox = area.getBoundingClientRect();
    const tableBox = table.getBoundingClientRect();
    const left = x - areaBox.left + area.scrollLeft - area.clientLeft;
    const top = tableBox.top - areaBox.top + area.scrollTop - area.clientTop;
    line.style.translate = `${left - 1}px ${top}px`;
    line.style.blockSize = `${tableBox.height}px`;
    line.hidden = false;
  };
  const hideLine = () => {
    if (line != null) {
      line.hidden = true;
    }
  };

  /** Reorder mode's line, at the edge the column in the mode came in through. */
  const placeModeLine = () => {
    const header = modeKey == null ? null : headerOf(modeKey);
    if (header == null || modeStep == null) {
      hideLine();
      return;
    }
    const box = header.getBoundingClientRect();
    const isAtStart = modeStep === 1;
    showLineAt(isAtStart !== isRtl(header) ? box.left : box.right);
  };

  const settle = (message: string) => {
    if (pendingTimer != null) {
      clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    pending = null;
    announce(message);
  };

  /** Reports a move; it announces once the columns show it, or that it was kept. */
  const report = (move: PendingMove) => {
    pending = move;
    if (pendingTimer != null) {
      clearTimeout(pendingTimer);
    }
    // A move the caller does not apply by the end of the task keeps its place.
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      if (pending != null) {
        settle(pending.kept);
        reorder.commit();
      }
    }, 0);
    configuration.current.onReorder({key: move.key, to: move.to});
  };

  const step = (key: string, delta: -1 | 1) => {
    const order = keys();
    const from = order.indexOf(key);
    const to = from + delta;
    if (from < 0 || modeKey !== key || to < 0 || to >= order.length) {
      return;
    }
    const {start, end} = rangeFrom(from);
    if (to < start || to > end) {
      announce(messages().refused(nameAt(order, to)));
      return;
    }
    modeStep = delta;
    report({
      key,
      to,
      landed: () => placeIn(keys(), to),
      kept: placeIn(order, from),
    });
  };

  // React cleans up the handle ref before removing the focused button.
  let detachedModeFocus = false;
  const startMode = (key: string) => {
    detachedModeFocus = false;
    modeKey = key;
    modeStep = null;
    hideLine();
    notify();
  };

  const rangeFrom = (from: number) =>
    movableRange(
      keys().map(key => ({top: 0, height: 0, isFixed: !isMovable(key)})),
      from,
    );

  const drag = createColumnDrag({
    keys,
    headerOf,
    handleAt: target => {
      for (const [key, handle] of handles) {
        if (target instanceof Node && handle.contains(target)) {
          return {key, handle};
        }
      }
      return null;
    },
    scrollArea: () => scrollArea?.current ?? null,
    rangeFrom,
    showLine: (x, top, height) => {
      if (line != null) {
        line.style.translate = `${x - 1}px ${top}px`;
        line.style.blockSize = `${height}px`;
        line.hidden = false;
      }
    },
    hideLine,
    endMode: () => reorder.endMode(),
    announce,
    messages,
    report: move => report(move),
  });

  const reorder: ColumnReorder = {
    hintId,
    announcer,
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getModeKey: () => modeKey,
    getModeEnds: () => modeEnds,
    handleOf: key => handles.get(key) ?? null,
    attachHandle: (key, columnLabels, element) => {
      if (element == null) {
        return undefined;
      }
      releases.get(key)?.();
      handles.set(key, element);
      labels = columnLabels;
      const release = () => {
        if (handles.get(key) === element) {
          if (
            modeKey === key &&
            element.ownerDocument.activeElement === element
          ) {
            detachedModeFocus = true;
          }
          handles.delete(key);
          releases.delete(key);
        }
        // A handle that leaves the page mid-drag cancels the drag, as a
        // List's does. A handle whose ref React only re-attaches stays on the
        // page.
        queueMicrotask(() => {
          if (!element.isConnected) {
            drag.release(element);
          }
        });
      };
      releases.set(key, release);
      return release;
    },
    toggle: key => {
      const handle = handles.get(key);
      // The click that ends a drag from the handle is not a toggle, and no
      // handle toggles while a drag runs.
      if (drag.isActive() || (handle != null && drag.takeDrag(handle))) {
        return;
      }
      if (modeKey === key) {
        reorder.endMode();
      } else if (isMovable(key)) {
        startMode(key);
      }
    },
    startByKey: key => {
      const handle = handles.get(key);
      if (handle == null || !keys().includes(key) || !isMovable(key)) {
        return false;
      }
      handle.focus();
      if (modeKey !== key) {
        startMode(key);
      }
      return true;
    },
    endMode: () => {
      const key = modeKey;
      if (key == null) {
        return;
      }
      const handle = handles.get(key);
      if (
        handle != null &&
        hintElement?.contains(handle.ownerDocument.activeElement) === true
      ) {
        handle.focus({preventScroll: true});
      }
      modeKey = null;
      modeStep = null;
      detachedModeFocus = false;
      hideLine();
      notify();
      const order = keys();
      const at = order.indexOf(key);
      if (at >= 0) {
        announce(messages().modeDone(nameAt(order, at), at + 1, order.length));
      }
    },
    keyDown: (key, event) => {
      if (modeKey !== key || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      switch (event.key) {
        case 'Escape':
          event.preventDefault();
          event.stopPropagation();
          reorder.endMode();
          return;
        case 'ArrowLeft':
        case 'ArrowRight':
          event.preventDefault();
          reorder.stepVisually(
            key,
            event.key === 'ArrowLeft' ? 'left' : 'right',
          );
          return;
        default:
          return;
      }
    },
    stepVisually: (key, side) => {
      const handle = handles.get(key);
      const rtl = handle != null && isRtl(handle);
      step(key, (side === 'right') !== rtl ? 1 : -1);
    },
    setHintElement: element => {
      hintElement = element;
    },
    setScrollArea: area => {
      scrollArea = area;
    },
    setLine: element => {
      line = element;
    },
    setDragArea: (area, isCoarsePointer) => {
      if (drags?.area === area && drags.isCoarsePointer === isCoarsePointer) {
        return;
      }
      detachDrags();
      if (area != null) {
        drags = {
          area,
          isCoarsePointer,
          detach: drag.attach(area, isCoarsePointer),
        };
      }
    },
    commit: () => {
      const order = keys();
      if (pending != null && order[pending.to] === pending.key) {
        const moved = pending.key;
        settle(pending.landed());
        const handle = handles.get(moved);
        // A screen reader can put the focus on a hint button; the next key
        // press belongs to the handle again.
        if (
          modeKey === moved &&
          handle != null &&
          hintElement?.contains(handle.ownerDocument.activeElement) === true
        ) {
          handle.focus({preventScroll: true});
        }
        // A column in reorder mode stays in view as it moves.
        if (modeKey === moved) {
          headerOf(moved)?.scrollIntoView?.({
            block: 'nearest',
            inline: 'nearest',
          });
        }
      }
      if (
        modeKey != null &&
        (!order.includes(modeKey) || !handles.has(modeKey))
      ) {
        const header = headerOf(modeKey);
        const fallback =
          header ??
          Array.from(handles.values()).find(handle => handle.isConnected) ??
          scrollArea?.current?.querySelector('table');
        if (fallback != null) {
          const {activeElement, body} = fallback.ownerDocument;
          if (
            hintElement?.contains(activeElement) === true ||
            (detachedModeFocus && activeElement === body)
          ) {
            if (fallback.tabIndex < 0 && !fallback.hasAttribute('tabindex')) {
              fallback.tabIndex = -1;
            }
            fallback.focus({preventScroll: true});
          }
        }
        reorder.endMode();
      } else if (readModeEnds() !== modeEnds) {
        // A landed move changes which end the column in the mode sits at.
        notify();
      }
      detachedModeFocus = false;
      if (!drag.isActive()) {
        placeModeLine();
      }
    },
    dispose: () => {
      detachDrags();
      drag.dispose();
      if (pendingTimer != null) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
      pending = null;
      hideLine();
    },
  };
  return reorder;
}
