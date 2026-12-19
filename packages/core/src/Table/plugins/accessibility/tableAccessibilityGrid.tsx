// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tableAccessibilityGrid.tsx
 * @input React, Table plugin types, shared focus and input-modality helpers,
 *   Core's shared MutationObserver, focus tokens
 * @output Exports tableAccessibilityGrid, the grid accessibility module: the
 *   grid role, aria-multiselectable with a multiple-selection plugin, and the
 *   row-focus key model for a flat data table
 * @position Accessibility module; Table calls its runtime through the
 *   `accessibility` prop, and the runtime admits only flat, unwindowed data
 *   rows with unique keys (tableAccessibility).
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/tableAccessibilityGrid.doc.mjs
 * - /packages/core/src/Table/index.ts (exports)
 */

import {useMemo, useRef, type FocusEvent, type KeyboardEvent} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {
  BodyCellRenderProps,
  BodyRowRenderProps,
  TableAccessibilityModule,
  TablePlugin,
  TableRenderProps,
  TableRowContext,
} from '../../types';
import {mergeRefs} from '../../../utils/mergeRefs';
import {
  flushMutations,
  observeMutations,
} from '../../../utils/sharedMutationObserver';
import {focusVars} from '../../../theme/tokens.stylex';
import {
  FOCUSABLE_SELECTOR,
  isInsideHiddenWrapper,
  isTabStopValue,
  isVisiblyFocusable,
} from '../../../hooks/focusableSelector';
import {isRtlElement} from '../../../hooks/isRtlElement';
import {
  containsAlongFlatTree,
  parentAcrossShadow,
} from '../../../utils/flatTree';
import {
  moveFocusLeftBehind,
  noteFocusWithin,
  type FocusWithin,
} from '../../../utils/focusReturn';
import {
  isTabNavigation,
  trackInteractionModalityIn,
} from '../../../utils/interactionModality';
import {isElement} from '../../../utils/nodeType';
import {registerCountIndependentPlugin} from '../../tableRowContextUsage';
import {
  hasUniqueTableKeys,
  type TableAccessibilityRuntimePlugin,
} from '../../tableAccessibility';
import {gridRowMarker} from './gridRow.markers.stylex';
import {useIsomorphicLayoutEffect} from '../../../hooks/useIsomorphicLayoutEffect';

type RowKey = string | number | undefined;

const RING_WIDTH = focusVars['--focus-outline-width'];
const RING_COLOR = focusVars['--focus-outline-color'];
// The inline-start edge's inset offset: positive draws on the left.
const RING_START = '--_table-grid-ring-start';
const RING_BLOCK = `inset 0 ${RING_WIDTH} 0 0 ${RING_COLOR}, inset 0 calc(-1 * ${RING_WIDTH}) 0 0 ${RING_COLOR}`;
const RING_START_EDGE = `inset var(${RING_START}) 0 0 0 ${RING_COLOR}`;
const RING_END_EDGE = `inset calc(-1 * var(${RING_START})) 0 0 0 ${RING_COLOR}`;

// The row's cells draw its focus ring, inset. A pinned cell, the next row and
// the Scroll region's edge cannot cover it. Forced colors drop box shadows, so
// there the row draws an outline.
const styles = stylex.create({
  row: {
    outlineStyle: {
      default: null,
      ':focus-visible': 'none',
      '@media (forced-colors: active)': {
        default: null,
        ':focus-visible': focusVars['--focus-outline-style'],
      },
    },
    outlineWidth: {
      default: null,
      '@media (forced-colors: active)': {
        default: null,
        ':focus-visible': RING_WIDTH,
      },
    },
    outlineOffset: {
      default: null,
      ':focus-visible': `calc(-1 * ${RING_WIDTH})`,
    },
    [RING_START]: {
      default: RING_WIDTH,
      ':is([dir="rtl"] *)': `calc(-1 * ${RING_WIDTH})`,
    },
  },
  cell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]: RING_BLOCK,
    },
  },
  firstCell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]:
        `${RING_BLOCK}, ${RING_START_EDGE}`,
    },
  },
  lastCell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]:
        `${RING_BLOCK}, ${RING_END_EDGE}`,
    },
  },
  onlyCell: {
    boxShadow: {
      default: null,
      [stylex.when.ancestor(':focus-visible', gridRowMarker)]:
        `${RING_BLOCK}, ${RING_START_EDGE}, ${RING_END_EDGE}`,
    },
  },
});

function cellRingStyle(columnIndex: number, columnCount: number) {
  const isFirst = columnIndex === 0;
  const isLast = columnIndex === columnCount - 1;
  if (isFirst && isLast) {
    return styles.onlyCell;
  }
  return isFirst ? styles.firstCell : isLast ? styles.lastCell : styles.cell;
}

const TEXT_ENTRY_TYPES = new Set([
  'text',
  'search',
  'url',
  'tel',
  'email',
  'password',
  'number',
  'date',
  'datetime-local',
  'month',
  'time',
  'week',
  'range',
]);
const EDITABLE_ROLES = new Set([
  'textbox',
  'searchbox',
  'combobox',
  'slider',
  'spinbutton',
]);

/** A control whose arrow, Home, End and printable keys belong to itself. */
function isEditableControl(element: HTMLElement): boolean {
  const role = element.getAttribute('role');
  if (role != null && EDITABLE_ROLES.has(role)) {
    return true;
  }
  if (element.isContentEditable || element.tagName === 'TEXTAREA') {
    return true;
  }
  if (element.tagName === 'SELECT') {
    return true;
  }
  if (element.tagName === 'INPUT') {
    return TEXT_ENTRY_TYPES.has((element as HTMLInputElement).type);
  }
  return false;
}

/**
 * The row's elements that match the selector, in tree order. Open shadow
 * roots count: their controls take Tab stops too. A closed shadow root hides
 * its controls from the grid.
 */
function queryRow(
  row: HTMLTableRowElement,
  selector: string,
  shadowRoots?: ShadowRoot[],
): HTMLElement[] {
  const found: HTMLElement[] = [];
  const visit = (parent: ParentNode) => {
    for (const child of parent.children) {
      if (child.matches(selector)) {
        found.push(child as HTMLElement);
      }
      if (child.shadowRoot != null) {
        shadowRoots?.push(child.shadowRoot);
        visit(child.shadowRoot);
      }
      visit(child);
    }
  };
  visit(row);
  return found;
}

const OBSERVED: MutationObserverInit = {
  childList: true,
  subtree: true,
  attributes: true,
  attributeOldValue: true,
  attributeFilter: ['tabindex', 'disabled', 'hidden', 'inert'],
};

interface RowRecord {
  key: RowKey;
  /**
   * Each managed control's own `tabindex` value, or null when it had none:
   * the latest value its own component wrote.
   */
  controls: Map<HTMLElement, string | null>;
  releaseModality: () => void;
}

/**
 * One grid's rows, Tab stop, controls and keys. It writes `tabindex` to the
 * DOM itself, so a moved stop re-renders no row.
 */
function createGridController() {
  const rows = new Map<HTMLTableRowElement, RowRecord>();
  let stopKey: RowKey;
  let stopPosition = 0;
  let pendingRepair: {note: FocusWithin; position: number} | null = null;
  let isSyncQueued = false;
  // Registrations with Core's shared observer: the body and each shadow root.
  let unobserve: (() => void)[] = [];
  let observedBody: Element | null = null;
  let observedShadowRoots = new WeakSet<ShadowRoot>();
  // The grid's own `tabindex` writes that the observer has not read yet, as
  // [old value, new value] pairs. Any other change is the control's own.
  let ownWrites = new WeakMap<Element, [string | null, string | null][]>();
  let viewport: React.RefObject<HTMLDivElement | null> | null = null;
  // One ref callback per row key, so a render does not detach every row.
  const rowRefs = new Map<RowKey, React.RefCallback<HTMLTableRowElement>>();
  // Rows whose ref React detached in this commit. React can attach a row
  // again in the same commit, as a merged ref does on each render: that row
  // keeps its record. The others go when the commit is done.
  const detaching = new Map<
    HTMLTableRowElement,
    {note: FocusWithin | null; position: number}
  >();

  function rowOrder(): HTMLTableRowElement[] {
    for (const row of rows.keys()) {
      const body = row.parentElement;
      if (body != null) {
        return Array.from(body.children).filter(
          (child): child is HTMLTableRowElement =>
            rows.has(child as HTMLTableRowElement),
        );
      }
    }
    return [];
  }

  /** The attached row that holds the node, across shadow roots. */
  function rowOf(node: Node | null): HTMLTableRowElement | null {
    for (
      let current = node;
      current != null;
      current = parentAcrossShadow(current)
    ) {
      if (rows.has(current as HTMLTableRowElement)) {
        return current as HTMLTableRowElement;
      }
    }
    return null;
  }

  /**
   * Whether a row's element can take focus now: not disabled, and not under a
   * hidden or inert element up to the row, across shadow roots too.
   */
  function isCandidate(row: HTMLTableRowElement, element: HTMLElement) {
    if (element === row || element.matches(':disabled')) {
      return false;
    }
    for (
      let node: Node | null = element;
      node != null;
      node = parentAcrossShadow(node)
    ) {
      if (
        isElement(node) &&
        (node.hasAttribute('hidden') || node.hasAttribute('inert'))
      ) {
        return false;
      }
      if (node === row) {
        break;
      }
    }
    return true;
  }

  /** The control's own value when the grid manages it. */
  function managedValue(node: EventTarget | null): string | null | undefined {
    if (!isElement(node)) {
      return undefined;
    }
    const controls = rows.get(rowOf(node) as HTMLTableRowElement)?.controls;
    return controls?.has(node as HTMLElement)
      ? controls.get(node as HTMLElement)
      : undefined;
  }

  /**
   * The row's cell controls that can take focus now, in DOM order, the ones
   * this grid manages included. Read at key time, so a control CSS hides is
   * skipped without a style observer.
   */
  function rowControls(row: HTMLTableRowElement): HTMLElement[] {
    const managed = rows.get(row)?.controls;
    return queryRow(row, `${FOCUSABLE_SELECTOR}, [tabindex]`).filter(
      element => {
        if (
          !isCandidate(row, element) ||
          !isVisiblyFocusable(element) ||
          isInsideHiddenWrapper(element, row, parentAcrossShadow) ||
          // A closed <details> or a content-visibility: hidden wrapper.
          ('checkVisibility' in element && !element.checkVisibility())
        ) {
          return false;
        }
        if (managed?.has(element)) {
          return isTabStopValue(managed.get(element) ?? null);
        }
        return element.matches(FOCUSABLE_SELECTOR);
      },
    );
  }

  function writeTabIndex(element: HTMLElement, value: string | null) {
    const current = element.getAttribute('tabindex');
    if (current === value) {
      return;
    }
    if (unobserve.length > 0) {
      const writes = ownWrites.get(element) ?? [];
      writes.push([current, value]);
      ownWrites.set(element, writes);
    }
    if (value == null) {
      element.removeAttribute('tabindex');
    } else {
      element.setAttribute('tabindex', value);
    }
  }

  /**
   * Stores the latest `tabindex` a control's own component wrote, such as a
   * segmented control that moves its stop to the chosen item. A change is the
   * grid's own when it matches the grid's next unread write.
   */
  function noteOwnValue(element: HTMLElement, changes: MutationRecord[]) {
    const writes = ownWrites.get(element) ?? [];
    let ownValue: string | null | undefined;
    changes.forEach((change, index) => {
      const value =
        index + 1 < changes.length
          ? changes[index + 1].oldValue
          : element.getAttribute('tabindex');
      const write = writes[0];
      if (write != null && write[0] === change.oldValue && write[1] === value) {
        writes.shift();
      } else {
        ownValue = value;
      }
    });
    const controls = rows.get(rowOf(element) as HTMLTableRowElement)?.controls;
    if (ownValue !== undefined && controls?.has(element)) {
      controls.set(element, ownValue);
    }
  }

  function releaseDepartedControls(row: HTMLTableRowElement) {
    const controls = rows.get(row)?.controls;
    if (controls == null) {
      return;
    }
    for (const [element, original] of controls) {
      if (!containsAlongFlatTree(row, element)) {
        // The caller can give a moved control a new value outside this row.
        if (element.getAttribute('tabindex') === '-1') {
          writeTabIndex(element, original);
        }
        controls.delete(element);
      }
    }
  }

  /** Takes the row's cell controls out of the Tab order and keeps them out. */
  function manageControls(
    row: HTMLTableRowElement,
    shouldReleaseDeparted = true,
  ) {
    const record = rows.get(row);
    if (record == null) {
      return;
    }
    if (shouldReleaseDeparted) {
      releaseDepartedControls(row);
    }
    const shadowRoots: ShadowRoot[] = [];
    for (const element of queryRow(row, FOCUSABLE_SELECTOR, shadowRoots)) {
      if (!isCandidate(row, element)) {
        continue;
      }
      if (!record.controls.has(element)) {
        record.controls.set(element, element.getAttribute('tabindex'));
      }
    }
    for (const root of shadowRoots) {
      observeShadowRoot(root);
    }
    for (const [element, original] of record.controls) {
      if (!isCandidate(row, element)) {
        // A control that is disabled or hidden now gets its own value back,
        // and is managed again when it can take focus.
        writeTabIndex(element, original);
        record.controls.delete(element);
      } else if (original !== '-1') {
        writeTabIndex(element, '-1');
      }
    }
  }

  function manageAllControls() {
    for (const row of rows.keys()) {
      manageControls(row);
    }
  }

  function restoreControls(record: RowRecord) {
    for (const [element, original] of record.controls) {
      writeTabIndex(element, original);
    }
    record.controls.clear();
  }

  /** Watches a shadow root in a row, which the body's observer cannot see. */
  function observeShadowRoot(root: ShadowRoot) {
    if (unobserve.length > 0 && !observedShadowRoots.has(root)) {
      observedShadowRoots.add(root);
      unobserve.push(observeMutations(root, OBSERVED, handleRecords));
    }
  }

  function handleRecords(records: ReadonlyArray<MutationRecord>) {
    const changed = new Set<HTMLTableRowElement>();
    const tabIndexChanges = new Map<HTMLElement, MutationRecord[]>();
    for (const record of records) {
      const row = rowOf(record.target);
      // A stop move writes the rows' own tabindex, which changes no control.
      if (
        row == null ||
        (record.target === row && record.attributeName === 'tabindex')
      ) {
        continue;
      }
      changed.add(row);
      if (record.attributeName === 'tabindex') {
        const target = record.target as HTMLElement;
        const changes = tabIndexChanges.get(target) ?? [];
        changes.push(record);
        tabIndexChanges.set(target, changes);
      }
    }
    for (const [element, changes] of tabIndexChanges) {
      noteOwnValue(element, changes);
    }
    // Release the old row before a destination row saves the control's value.
    for (const row of changed) {
      releaseDepartedControls(row);
    }
    for (const row of changed) {
      manageControls(row, false);
    }
  }

  /** Reads the observer's unread records now, before a row's values go back. */
  function flushRecords() {
    if (unobserve.length > 0) {
      flushMutations(OBSERVED);
    }
  }

  function observe(body: Element | null) {
    if (body === observedBody) {
      return;
    }
    flushRecords();
    unobserve.forEach(stop => stop());
    unobserve = [];
    observedBody = body;
    observedShadowRoots = new WeakSet();
    ownWrites = new WeakMap();
    if (body == null || typeof MutationObserver === 'undefined') {
      return;
    }
    unobserve.push(observeMutations(body, OBSERVED, handleRecords));
  }

  function setStop(row: HTMLTableRowElement, order = rowOrder()) {
    for (const other of order) {
      if (other !== row && other.getAttribute('tabindex') !== '-1') {
        other.setAttribute('tabindex', '-1');
      }
    }
    if (row.getAttribute('tabindex') !== '0') {
      row.setAttribute('tabindex', '0');
    }
    stopKey = rows.get(row)?.key;
    stopPosition = Math.max(0, order.indexOf(row));
  }

  function finishDetaching() {
    if (detaching.size === 0) {
      return;
    }
    flushRecords();
    for (const [row, {note, position}] of detaching) {
      const record = rows.get(row);
      if (record == null) {
        continue;
      }
      if (note != null) {
        pendingRepair = {note, position};
      }
      if (record.key === stopKey) {
        stopPosition = position;
      }
      restoreControls(record);
      record.releaseModality();
      rows.delete(row);
      rowRefs.delete(record.key);
    }
    detaching.clear();
    if (rows.size === 0) {
      observe(null);
    }
  }

  function sync() {
    isSyncQueued = false;
    finishDetaching();
    const order = rowOrder();
    const repair = pendingRepair;
    pendingRepair = null;
    if (order.length === 0) {
      if (repair != null) {
        moveFocusLeftBehind(repair.note, viewport?.current, null, {
          preventScroll: true,
        });
      }
      return;
    }
    const keyed =
      stopKey === undefined
        ? undefined
        : order.find(row => rows.get(row)?.key === stopKey);
    const stop =
      keyed ?? order[Math.min(stopPosition, order.length - 1)] ?? order[0];
    setStop(stop, order);
    if (repair != null) {
      const target = order[Math.min(repair.position, order.length - 1)] ?? stop;
      if (moveFocusLeftBehind(repair.note, target)) {
        setStop(target, order);
      }
    }
  }

  // Rows attach one by one during a commit, so the stop waits for all of them.
  // The layout effect flushes after a caller render. A microtask covers a
  // commit inside Table alone.
  function queueSync() {
    if (!isSyncQueued) {
      isSyncQueued = true;
      queueMicrotask(flush);
    }
  }

  function flush() {
    if (isSyncQueued) {
      sync();
    }
  }

  function attachRow(
    row: HTMLTableRowElement,
    key: RowKey,
    rowViewport: React.RefObject<HTMLDivElement | null>,
  ): () => void {
    viewport = rowViewport;
    const kept = rows.get(row);
    if (kept != null && detaching.delete(row)) {
      kept.key = key;
      return () => detachRow(row);
    }
    // A focus repair shows the ring only after keyboard input. Only an
    // admitted grid attaches rows, so an inert one tracks no input.
    const record: RowRecord = {
      key,
      controls: new Map(),
      releaseModality: trackInteractionModalityIn(row.ownerDocument),
    };
    rows.set(row, record);
    observe(row.parentElement);
    manageControls(row);
    queueSync();
    return () => detachRow(row);
  }

  function detachRow(row: HTMLTableRowElement) {
    if (!rows.has(row) || detaching.has(row)) {
      return;
    }
    // React detaches the ref before it removes the row, so focus is still
    // inside. A row that only moved keeps its focus: React restores it
    // before the repair runs.
    detaching.set(row, {
      note: noteFocusWithin(row),
      position: Math.max(0, rowOrder().indexOf(row)),
    });
    queueSync();
  }

  function rowRef(
    key: RowKey,
    rowViewport: React.RefObject<HTMLDivElement | null>,
  ): React.RefCallback<HTMLTableRowElement> {
    let ref = rowRefs.get(key);
    if (ref == null) {
      ref = row => (row == null ? undefined : attachRow(row, key, rowViewport));
      rowRefs.set(key, ref);
    }
    return ref;
  }

  function focusRow(row: HTMLTableRowElement, order: HTMLTableRowElement[]) {
    setStop(row, order);
    row.focus();
  }

  /** How many rows a Page key moves: the rows that fit on screen, at least one. */
  function pageSize(
    order: HTMLTableRowElement[],
    from: number,
    step: 1 | -1,
  ): number {
    const row = order[from];
    const view = row.ownerDocument.defaultView;
    let top = 0;
    let bottom = view?.innerHeight ?? 0;
    for (
      let ancestor = row.parentElement;
      ancestor != null && view != null;
      ancestor = ancestor.parentElement
    ) {
      const overflow = view.getComputedStyle(ancestor).overflowY;
      if (overflow === 'auto' || overflow === 'scroll') {
        const rect = ancestor.getBoundingClientRect();
        top = Math.max(top, rect.top);
        bottom = Math.min(bottom, rect.bottom);
      }
    }
    const visible = Math.max(0, bottom - top);
    let used = 0;
    let count = 0;
    for (let i = from + step; i >= 0 && i < order.length; i += step) {
      const height = order[i].getBoundingClientRect().height;
      if (count > 0 && used + height > visible) {
        break;
      }
      used += height;
      count++;
    }
    return Math.max(1, count);
  }

  function handleRowKey(
    event: KeyboardEvent<HTMLTableRowElement>,
    row: HTMLTableRowElement,
    inlineEnd: string,
  ): boolean {
    const {key, ctrlKey, shiftKey} = event;
    if (shiftKey || (ctrlKey && key !== 'Home' && key !== 'End')) {
      return false;
    }
    const order = rowOrder();
    const index = order.indexOf(row);
    const moveTo = (target: number) => {
      const next = order[Math.max(0, Math.min(order.length - 1, target))];
      if (next != null && next !== row) {
        focusRow(next, order);
      }
    };
    switch (key) {
      case 'ArrowDown':
        moveTo(index + 1);
        return true;
      case 'ArrowUp':
        moveTo(index - 1);
        return true;
      case 'Home':
        moveTo(0);
        return true;
      case 'End':
        moveTo(order.length - 1);
        return true;
      case 'PageDown':
        moveTo(index + pageSize(order, index, 1));
        return true;
      case 'PageUp':
        moveTo(index - pageSize(order, index, -1));
        return true;
      case inlineEnd: {
        const first = rowControls(row)[0];
        if (first == null) {
          return false;
        }
        first.focus();
        return true;
      }
      default:
        return false;
    }
  }

  function handleControlKey(
    event: KeyboardEvent<HTMLTableRowElement>,
    row: HTMLTableRowElement,
    control: HTMLElement,
    inlineEnd: string,
    inlineStart: string,
  ): boolean {
    const {key, ctrlKey, shiftKey} = event;
    const controls = rowControls(row);
    const index = controls.indexOf(control);
    if (index === -1) {
      return false;
    }
    if (key === 'Tab' && !ctrlKey) {
      if (!controls.some(isEditableControl)) {
        return false;
      }
      if (shiftKey) {
        const previous = controls[index - 1];
        if (previous != null) {
          previous.focus();
        } else {
          row.focus();
        }
        return true;
      }
      const next = controls[index + 1];
      if (next == null) {
        return false;
      }
      next.focus();
      return true;
    }
    if (shiftKey || (ctrlKey && key !== 'Home' && key !== 'End')) {
      return false;
    }
    if (isEditableControl(control)) {
      if (key === 'Escape') {
        row.focus();
        return true;
      }
      return false;
    }
    const order = rowOrder();
    const rowIndex = order.indexOf(row);
    const toRow = (target: number) => {
      const next = order[Math.max(0, Math.min(order.length - 1, target))];
      if (next != null) {
        focusRow(next, order);
      }
    };
    switch (key) {
      case 'ArrowDown':
        toRow(rowIndex + 1);
        return true;
      case 'ArrowUp':
        toRow(rowIndex - 1);
        return true;
      case 'Home':
        if (ctrlKey) {
          toRow(0);
        } else {
          controls[0]?.focus();
        }
        return true;
      case 'End':
        if (ctrlKey) {
          toRow(order.length - 1);
        } else {
          controls[controls.length - 1]?.focus();
        }
        return true;
      case inlineEnd:
        controls[index + 1]?.focus();
        return true;
      case inlineStart: {
        const previous = controls[index - 1];
        if (previous != null) {
          previous.focus();
        } else {
          row.focus();
        }
        return true;
      }
      case 'Escape':
        row.focus();
        return true;
      default:
        return false;
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    const row = event.currentTarget;
    // The innermost target: a control in an open shadow root, not its host.
    const target = event.nativeEvent.composedPath?.()[0] ?? event.target;
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.metaKey ||
      !rows.has(row) ||
      !(target instanceof Element) ||
      !containsAlongFlatTree(row, target)
    ) {
      return;
    }
    if (event.key === 'Tab') {
      // Before the browser moves focus: a cell widget can attach a shadow
      // root after mount, and no observer reports that.
      manageAllControls();
    }
    const isRtl = isRtlElement(row.closest('table') ?? row);
    const inlineEnd = isRtl ? 'ArrowLeft' : 'ArrowRight';
    const inlineStart = isRtl ? 'ArrowRight' : 'ArrowLeft';
    const isHandled =
      target === row
        ? handleRowKey(event, row, inlineEnd)
        : handleControlKey(
            event,
            row,
            target as HTMLElement,
            inlineEnd,
            inlineStart,
          );
    if (isHandled) {
      event.preventDefault();
    }
  }

  function handleFocus(event: FocusEvent<HTMLTableRowElement>) {
    const row = event.currentTarget;
    if (!rows.has(row)) {
      return;
    }
    const from = event.relatedTarget;
    if (from == null || rowOf(from) == null) {
      // Focus enters the grid: find shadow roots attached since the last scan.
      const target = event.nativeEvent.composedPath?.()[0] ?? event.target;
      // A control a commit has just mounted is not unseen.
      flushRecords();
      const wasManaged = managedValue(target) !== undefined;
      manageAllControls();
      const value = managedValue(target);
      // Tab or Shift+Tab landed on a stop the grid had not seen. The stop row
      // takes that focus; any other key or a pointer press keeps it.
      if (
        !wasManaged &&
        value !== undefined &&
        isTabStopValue(value) &&
        isTabNavigation(row)
      ) {
        const order = rowOrder();
        const stop =
          order.find(other => rows.get(other)?.key === stopKey) ?? row;
        focusRow(stop, order);
        return;
      }
    }
    if (row.getAttribute('tabindex') !== '0') {
      setStop(row);
    }
  }

  let isMultiselectable = false;
  let keyCheck: {data: unknown; idKey: unknown; isUnique: boolean} | null =
    null;
  let withGrid: {plugins: unknown; result: unknown} | null = null;

  /**
   * Whether the grid is active on this Table: data mode, a flat row model, no
   * row windowing, no caller role, and unique keys from an explicit idKey.
   * When it is active, it returns the plugins with the grid's own plugin
   * appended, as one array while the plugins stay the same. It also notes
   * whether a plugin's rows allow multiple selection.
   */
  function admit<P extends Pick<TablePlugin, 'accessibility'>>(
    mode: 'data' | 'children',
    rowModel: string,
    isRowWindowed: boolean,
    role: unknown,
    data: ReadonlyArray<Record<string, unknown>> | undefined,
    idKey: unknown,
    plugins: P[],
    grid: P,
  ): P[] | undefined {
    if (
      mode !== 'data' ||
      rowModel !== 'flat' ||
      isRowWindowed ||
      role != null
    ) {
      return undefined;
    }
    if (
      keyCheck == null ||
      keyCheck.data !== data ||
      keyCheck.idKey !== idKey
    ) {
      keyCheck = {data, idKey, isUnique: hasUniqueTableKeys(data ?? [], idKey)};
    }
    if (!keyCheck.isUnique) {
      return undefined;
    }
    isMultiselectable = plugins.some(
      plugin => plugin.accessibility?.multiselectable === true,
    );
    if (withGrid?.plugins !== plugins) {
      withGrid = {plugins, result: [...plugins, grid]};
    }
    return withGrid.result as P[];
  }

  function tableProps(): React.TableHTMLAttributes<HTMLTableElement> {
    return isMultiselectable
      ? {role: 'grid', 'aria-multiselectable': true}
      : {role: 'grid'};
  }

  return {rowRef, handleKeyDown, handleFocus, flush, admit, tableProps};
}

type GridController = ReturnType<typeof createGridController>;

/** The grid module's runtime: one controller per Table. */
function useTableAccessibilityGrid<
  T extends Record<string, unknown>,
>(): TablePlugin<T> {
  const controllerRef = useRef<GridController | null>(null);
  if (controllerRef.current == null) {
    controllerRef.current = createGridController();
  }
  const controller = controllerRef.current;
  // Effect: synchronizes the rows' tabindex and focus in the DOM after each
  // commit, before the browser paints. Not a callback, ref callback or CSS
  // because the Tab stop and a focus repair need every row of the commit: row
  // ref callbacks run one row at a time, and a commit that only removes rows
  // runs none.
  useIsomorphicLayoutEffect(() => {
    controller.flush();
  });

  const plugin = useMemo((): TableAccessibilityRuntimePlugin<T> => {
    const grid: TableAccessibilityRuntimePlugin<T> = {
      rowModel: 'flat',
      admit: (...facts) => controller.admit(...facts, grid),
      transformTable(props: TableRenderProps): TableRenderProps {
        return {
          ...props,
          htmlProps: {...props.htmlProps, ...controller.tableProps()},
        };
      },
      transformBodyCell(
        props: BodyCellRenderProps,
        _column,
        _item: T,
        columnIndex: number,
        columns,
        context?: TableRowContext,
      ): BodyCellRenderProps {
        if (context == null || context.kind !== 'product') {
          return props;
        }
        return {
          ...props,
          xstyle: [...props.xstyle, cellRingStyle(columnIndex, columns.length)],
        };
      },
      transformBodyRow(
        props: BodyRowRenderProps,
        _item: T,
        _index: number,
        context?: TableRowContext,
      ): BodyRowRenderProps {
        if (context == null || context.kind !== 'product') {
          return props;
        }
        const rowRef = controller.rowRef(context.key, context.render.viewport);
        const {onKeyDown, onFocus} = props.htmlProps;
        return {
          ...props,
          htmlProps: {
            ...props.htmlProps,
            tabIndex: -1,
            onKeyDown: event => {
              onKeyDown?.(event);
              controller.handleKeyDown(event);
            },
            onFocus: event => {
              onFocus?.(event);
              controller.handleFocus(event);
            },
          },
          xstyle: [...props.xstyle, gridRowMarker, styles.row],
          ref: props.ref ? mergeRefs(props.ref, rowRef) : rowRef,
        };
      },
    };
    return grid;
  }, [controller]);
  return registerCountIndependentPlugin(plugin);
}

/**
 * The grid accessibility module. It makes a flat data table one grid with row
 * focus: one Tab stop for the body rows, Up and Down between rows, Home, End
 * and the Page keys, and the inline-end and inline-start arrows into and out
 * of a row's cell controls. Enter and Space on a row reach the row's other
 * handlers, with no default prevented.
 *
 * @example
 * ```
 * <Table aria-label="People" data={people} columns={columns} idKey="id" accessibility={tableAccessibilityGrid} />
 * ```
 */
export const tableAccessibilityGrid: TableAccessibilityModule =
  /* @__PURE__ */ Object.freeze({
    mode: 'grid',
    plugin: useTableAccessibilityGrid,
  });
