// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTablePrefetch.tsx
 * @input The app's prefetch callback and the Table plugin protocol
 * @output useTablePrefetch, a Table plugin that reports when a person shows
 *   intent to open a row or a cell, and its types
 * @position Lab Table plugin. It listens on the table element only and holds
 *   no network, router or cache code
 */

import {useMemo, useState, type FocusEvent, type PointerEvent} from 'react';
import type {TablePlugin, TableRenderProps} from '@astryxdesign/core/Table';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {composeEventHandlers, mergeRefs} from '@astryxdesign/core/utils';

/** What showed the intent: a resting pointer, resting focus, or a press. */
export type TablePrefetchTrigger = 'hover' | 'focus' | 'press';

/** One report of intent to open a row or a cell. */
export interface TablePrefetchRequest<T> {
  /** The row's data item. */
  readonly item: T;
  /** The row's key: its `idKey` value, or its index without `idKey`. */
  readonly rowKey: string | number;
  /**
   * The key of the cell's column, read from the `data-column-key` of the
   * header cell above it. Present when `scope` is `'cell'`.
   */
  readonly columnKey?: string;
  /** What showed the intent. */
  readonly trigger: TablePrefetchTrigger;
}

/** What `useTablePrefetch` takes. */
export interface UseTablePrefetchOptions<T> {
  /**
   * Called when a person shows intent to open a row, or a cell when `scope`
   * is `'cell'`. Start the app's prefetch here. Return its promise: a
   * rejected promise, like a thrown error, stays silent and lets the next
   * intent report the same row again. The latest function is the one called.
   */
  onPrefetch: (request: TablePrefetchRequest<T>) => unknown;
  /**
   * `'row'` reports a row once for any of its cells. `'cell'` reports each
   * cell with its column key.
   * @default 'row'
   */
  scope?: 'row' | 'cell';
  /**
   * How long, in milliseconds, a mouse or pen pointer or keyboard focus rests
   * on a row before it reports. A press reports at once.
   * @default 150
   */
  delay?: number;
  /** Whether the plugin reports intent. @default true */
  isEnabled?: boolean;
}

interface RowEntry<T> {
  readonly item: T;
  readonly rowKey: string | number;
  /** The plugin instance that registered the row. */
  readonly token: object;
}

interface Target<T> {
  readonly id: string;
  readonly item: T;
  readonly unit: string;
  readonly row: Element;
  readonly token: object;
  readonly request: Omit<TablePrefetchRequest<T>, 'trigger'>;
}

interface Wait {
  readonly id: string;
  readonly row: Element;
  readonly token: object;
  readonly timer: ReturnType<typeof setTimeout>;
}

const DEFAULT_DELAY = 150;

function isElement(value: unknown): value is Element {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Node).nodeType === 1
  );
}

function prefersReducedData(element: Element): boolean {
  const view = element.ownerDocument.defaultView;
  if (view == null) {
    return false;
  }
  const connection = (
    view.navigator as Navigator & {connection?: {saveData?: boolean}}
  ).connection;
  if (connection?.saveData === true) {
    return true;
  }
  return view.matchMedia?.('(prefers-reduced-data: reduce)').matches === true;
}

// A leave or a cancel clears a wait even when an earlier handler prevents the
// default. It runs after that handler, whatever that handler did. Core's
// chainEventHandlers does the same, but no Core entry that Lab imports exports
// it.
function runAfter<E>(
  earlier: ((event: E) => void) | undefined,
  own: (event: E) => void,
): (event: E) => void {
  return event => {
    earlier?.(event);
    own(event);
  };
}

// Inside a shadow root, the document answers a hit test with the shadow host.
// Hit-test in the table's own tree. Returns null where the browser has no hit
// test.
function hitTestScope(
  table: Element,
): Pick<Document, 'elementFromPoint'> | null {
  const tree = table.getRootNode();
  if (
    tree !== table.ownerDocument &&
    typeof (tree as ShadowRoot).elementFromPoint === 'function'
  ) {
    return tree as ShadowRoot;
  }
  const doc = table.ownerDocument;
  return typeof doc.elementFromPoint === 'function' ? doc : null;
}

/**
 * A Table plugin that reports when a person shows intent to open a row or a
 * cell, so that the app can prefetch its details. A mouse or pen pointer that
 * rests on a row, and keyboard focus that rests in a row, report after
 * `delay`. A primary mouse or pen press reports at once, and a touch reports
 * when it lifts on the row it landed on, or with `scope: 'cell'`, on the cell
 * it landed on; a touch that turns into a scroll does not.
 * Leaving the row before `delay` cancels the report. When the person asks for
 * reduced data, only a press reports. Each data item reports once, or each of
 * its cells once with `scope: 'cell'`, until its prefetch fails. Only rows of a flat dataset report: under another row
 * model, such as grouped rows, no row reports. The plugin listens on the
 * table element only, after the handlers that earlier plugins set there: a
 * handler that prevents the default skips the report, but leaving the row
 * still cancels it. A pointer or focus handler passed to Table itself can
 * replace the plugin's handler for that event, so set such a handler in a
 * plugin listed before this one in `Table.plugins`, or in one that composes
 * with the handler already in `htmlProps`. Table runs plugins named
 * `columnSettings`, `sort`, `tree`, `selection` or `pagination` first, so pass
 * this plugin under a name of your own. The plugin changes no markup, focus or
 * activation.
 *
 * @example
 * ```
 * const prefetch = useTablePrefetch<Order>({
 *   onPrefetch: ({item}) => cache.warm(['order', item.id], () => fetchOrder(item.id)),
 * });
 * <Table data={orders} columns={columns} idKey="id" plugins={{prefetch}} />
 * ```
 */
export function useTablePrefetch<T extends Record<string, unknown>>({
  onPrefetch,
  scope = 'row',
  delay = DEFAULT_DELAY,
  isEnabled = true,
}: UseTablePrefetchOptions<T>): TablePlugin<T> {
  const latest = useCommittedRef({onPrefetch, delay, isEnabled});
  // The key is the item object. A row reports again once Table renders it
  // with a new item. A dropped item is freed. The map outlives a scope change,
  // so an item that reported does not report again when the scope comes back.
  const [reported] = useState(() => new WeakMap<T, Set<string>>());

  const runtime = useMemo(() => {
    const rows = new WeakMap<Element, RowEntry<T>>();
    const isReported = (target: Target<T>) =>
      reported.get(target.item)?.has(target.unit) === true;
    const waits: {hover: Wait | null; focus: Wait | null} = {
      hover: null,
      focus: null,
    };
    // One held touch per pointer, so a second finger keeps the first one's tap.
    const taps = new Map<number, string>();

    const cancel = (kind: 'hover' | 'focus') => {
      const wait = waits[kind];
      if (wait != null) {
        clearTimeout(wait.timer);
        waits[kind] = null;
      }
    };

    // Table writes each column's key on its header cell. Spacer cells shift
    // the cell index while columns window. Match the header cell by the
    // aria-colindex that both cells carry.
    const columnKeyOf = (
      cell: HTMLTableCellElement,
      table: Element,
    ): string | undefined => {
      const head = (table as HTMLTableElement).tHead;
      const headerRow = head?.rows[head.rows.length - 1];
      if (headerRow == null) {
        return undefined;
      }
      const position = cell.getAttribute('aria-colindex');
      const headerCell =
        position == null
          ? headerRow.cells[cell.cellIndex]
          : Array.from(headerRow.cells).find(
              header => header.getAttribute('aria-colindex') === position,
            );
      return headerCell?.getAttribute('data-column-key') ?? undefined;
    };

    const resolve = (
      node: EventTarget | null,
      table: Element,
    ): Target<T> | null => {
      let child: Element | null = null;
      let element = isElement(node) ? node : null;
      while (element != null && element !== table) {
        const entry = rows.get(element);
        if (entry != null) {
          const cell =
            child != null && child.parentElement === element
              ? (child as HTMLTableCellElement)
              : null;
          const columnKey =
            scope === 'cell' && cell != null
              ? columnKeyOf(cell, table)
              : undefined;
          if (scope === 'cell' && columnKey == null) {
            return null;
          }
          const rowId = `${typeof entry.rowKey}:${entry.rowKey}`;
          return {
            id: columnKey == null ? rowId : `${rowId}\u0000${columnKey}`,
            item: entry.item,
            unit: columnKey ?? '',
            row: element,
            token: entry.token,
            request: {
              item: entry.item,
              rowKey: entry.rowKey,
              ...(columnKey == null ? null : {columnKey}),
            },
          };
        }
        child = element;
        element = element.parentElement;
      }
      return null;
    };

    const report = (target: Target<T>, trigger: TablePrefetchTrigger) => {
      const {onPrefetch: callback, isEnabled: enabled} = latest.current;
      if (!enabled) {
        return;
      }
      if (isReported(target)) {
        return;
      }
      const units = reported.get(target.item) ?? new Set<string>();
      units.add(target.unit);
      reported.set(target.item, units);
      const release = () => {
        units.delete(target.unit);
      };
      try {
        const result = callback({...target.request, trigger});
        if (
          result != null &&
          typeof (result as PromiseLike<unknown>).then === 'function'
        ) {
          (result as PromiseLike<unknown>).then(undefined, release);
        }
      } catch {
        release();
      }
    };

    const wait = (
      kind: 'hover' | 'focus',
      target: Target<T> | null,
      element: Element,
    ) => {
      if (target != null && waits[kind]?.id === target.id) {
        return;
      }
      cancel(kind);
      const {isEnabled: enabled, delay: ms} = latest.current;
      if (
        target == null ||
        !enabled ||
        isReported(target) ||
        prefersReducedData(element)
      ) {
        return;
      }
      waits[kind] = {
        id: target.id,
        row: target.row,
        token: target.token,
        timer: setTimeout(() => {
          waits[kind] = null;
          // Report only if the plugin that started the wait still registers
          // the row. A row that left the table, or a disabled plugin, reports
          // nothing.
          if (rows.get(target.row)?.token === target.token) {
            report(target, kind);
          }
        }, ms),
      };
    };

    // A row ref's cleanup runs when the row unmounts, when the plugin changes,
    // and each time the row renders again. After a render, this plugin
    // registers the row again in the same commit. So the check waits for the
    // commit to end. It then stops a wait whose row the starting plugin no
    // longer registers.
    const release = (row: Element) => {
      rows.delete(row);
      if (waits.hover?.row !== row && waits.focus?.row !== row) {
        return;
      }
      queueMicrotask(() => {
        for (const kind of ['hover', 'focus'] as const) {
          const current = waits[kind];
          if (
            current != null &&
            current.row === row &&
            rows.get(row)?.token !== current.token
          ) {
            cancel(kind);
          }
        }
      });
    };

    const leave = (
      kind: 'hover' | 'focus',
      next: EventTarget | null,
      table: Element,
    ) => {
      const current = waits[kind];
      if (current != null && resolve(next, table)?.id !== current.id) {
        cancel(kind);
      }
    };

    const isHoverPointer = (pointerType: string) =>
      pointerType === 'mouse' || pointerType === 'pen';

    const press = (target: Target<T>) => {
      if (waits.hover?.id === target.id) {
        cancel('hover');
      }
      report(target, 'press');
    };

    return {
      rows,
      onPointerOver(event: PointerEvent<HTMLTableElement>) {
        if (isHoverPointer(event.pointerType)) {
          const table = event.currentTarget;
          wait('hover', resolve(event.target, table), table);
        }
      },
      onPointerOut(event: PointerEvent<HTMLTableElement>) {
        leave('hover', event.relatedTarget, event.currentTarget);
      },
      onFocus(event: FocusEvent<HTMLTableElement>) {
        const table = event.currentTarget;
        wait('focus', resolve(event.target, table), table);
      },
      onBlur(event: FocusEvent<HTMLTableElement>) {
        leave('focus', event.relatedTarget, event.currentTarget);
      },
      onPointerDown(event: PointerEvent<HTMLTableElement>) {
        if (event.button !== 0) {
          return;
        }
        const target = resolve(event.target, event.currentTarget);
        if (target == null) {
          taps.delete(event.pointerId);
        } else if (event.pointerType === 'touch') {
          // A touch can still turn into a scroll, which ends in
          // pointercancel. Only a touch that lifts on the row it landed on is
          // a tap, or on the cell it landed on with scope 'cell'.
          taps.set(event.pointerId, target.id);
        } else {
          press(target);
        }
      },
      onPointerUp(event: PointerEvent<HTMLTableElement>) {
        const start = taps.get(event.pointerId);
        if (start == null) {
          return;
        }
        taps.delete(event.pointerId);
        // A touch stays captured by the element it landed on, so the event
        // target does not move with the finger. Read the row under the
        // finger at the lift. A lift off every element is off the row.
        const table = event.currentTarget;
        const scope = hitTestScope(table);
        const under =
          scope == null
            ? event.target
            : scope.elementFromPoint(event.clientX, event.clientY);
        const target = resolve(under, table);
        if (target?.id === start) {
          press(target);
        }
      },
      onPointerCancel(event: PointerEvent<HTMLTableElement>) {
        taps.delete(event.pointerId);
      },
      release,
    };
  }, [scope, reported]);

  return useMemo((): TablePlugin<T> => {
    // A disabled plugin adds no handler and registers no row, so the row
    // refs' cleanup releases every pending wait. Its pass-through transform
    // keeps Table from warning that the plugin does nothing.
    if (!isEnabled) {
      return {rowModel: 'flat', transformTable: props => props};
    }
    // Each enabled plugin instance marks the rows it registers.
    const token = {};
    const plugin: TablePlugin<T> = {
      rowModel: 'flat',
      transformTable: (props: TableRenderProps): TableRenderProps => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          onPointerOver: composeEventHandlers(
            props.htmlProps.onPointerOver,
            runtime.onPointerOver,
          ),
          onPointerOut: runAfter(
            props.htmlProps.onPointerOut,
            runtime.onPointerOut,
          ),
          onPointerDown: composeEventHandlers(
            props.htmlProps.onPointerDown,
            runtime.onPointerDown,
          ),
          onPointerUp: composeEventHandlers(
            props.htmlProps.onPointerUp,
            runtime.onPointerUp,
          ),
          onPointerCancel: runAfter(
            props.htmlProps.onPointerCancel,
            runtime.onPointerCancel,
          ),
          onFocus: composeEventHandlers(
            props.htmlProps.onFocus,
            runtime.onFocus,
          ),
          onBlur: runAfter(props.htmlProps.onBlur, runtime.onBlur),
        },
      }),
      transformBodyRow: (props, item, index, context) => {
        // Under another row model, such as grouped rows, Table cannot tell
        // data rows from rows it adds, so no row reports. A body plugin that
        // does not declare rowModel 'flat' also sets another row model.
        if (context != null && context.kind !== 'product') {
          return props;
        }
        const entry: RowEntry<T> = {
          item,
          rowKey: context?.key ?? index,
          token,
        };
        const register = (node: HTMLTableRowElement | null) => {
          if (node == null) {
            return undefined;
          }
          runtime.rows.set(node, entry);
          return () => runtime.release(node);
        };
        return {...props, ref: mergeRefs(props.ref, register)};
      },
    };
    return plugin;
  }, [runtime, isEnabled]);
}
