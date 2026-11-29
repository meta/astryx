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

import {
  useEffect,
  useMemo,
  type FocusEvent,
  type PointerEvent,
  type SyntheticEvent,
} from 'react';
import type {
  TableColumn,
  TablePlugin,
  TableRenderProps,
} from '@astryxdesign/core/Table';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {mergeRefs} from '@astryxdesign/core/utils';

/** What showed the intent: a resting pointer, resting focus, or a press. */
export type TablePrefetchTrigger = 'hover' | 'focus' | 'press';

/** One report of intent to open a row or a cell. */
export interface TablePrefetchRequest<T> {
  /** The row's data item. */
  readonly item: T;
  /** The row's key: its `idKey` value, or its index without `idKey`. */
  readonly rowKey: string | number;
  /** The key of the cell's column. Present when `scope` is `'cell'`. */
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
}

interface Target<T> {
  readonly id: string;
  readonly item: T;
  readonly unit: string;
  readonly request: Omit<TablePrefetchRequest<T>, 'trigger'>;
}

interface Wait {
  readonly id: string;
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

function chain<E extends SyntheticEvent>(
  first: ((event: E) => void) | undefined,
  second: (event: E) => void,
): (event: E) => void {
  return event => {
    first?.(event);
    second(event);
  };
}

/**
 * A Table plugin that reports when a person shows intent to open a row or a
 * cell, so that the app can prefetch its details. A mouse or pen pointer that
 * rests on a row, and keyboard focus that rests in a row, report after
 * `delay`; a primary press reports at once. Leaving the row before `delay`
 * cancels the report. When the person asks for reduced data, only a press
 * reports. Each data item reports once until its prefetch fails. The plugin
 * listens on the table element only, and it changes no markup, focus or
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

  const runtime = useMemo(() => {
    const rows = new WeakMap<Element, RowEntry<T>>();
    // Keyed by the data item, so a row reports again when the app replaces
    // its item, and a row that leaves the data does not stay in memory.
    const reported = new WeakMap<T, Set<string>>();
    const isReported = (target: Target<T>) =>
      reported.get(target.item)?.has(target.unit) === true;
    const waits: {hover: Wait | null; focus: Wait | null} = {
      hover: null,
      focus: null,
    };
    let columns: ReadonlyArray<TableColumn<T>> = [];

    const cancel = (kind: 'hover' | 'focus') => {
      const wait = waits[kind];
      if (wait != null) {
        clearTimeout(wait.timer);
        waits[kind] = null;
      }
    };

    // While columns window, spacer cells shift the cell index, and each cell
    // carries its position in the full column list as aria-colindex.
    const columnKeyOf = (cell: HTMLTableCellElement): string | undefined => {
      const position = cell.getAttribute('aria-colindex');
      const index = position == null ? cell.cellIndex : Number(position) - 1;
      return columns[index]?.key;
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
            scope === 'cell' && cell != null ? columnKeyOf(cell) : undefined;
          if (scope === 'cell' && columnKey == null) {
            return null;
          }
          const rowId = `${typeof entry.rowKey}:${entry.rowKey}`;
          return {
            id: columnKey == null ? rowId : `${rowId}\u0000${columnKey}`,
            item: entry.item,
            unit: columnKey ?? '',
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
        timer: setTimeout(() => {
          waits[kind] = null;
          report(target, kind);
        }, ms),
      };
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

    return {
      rows,
      setColumns(next: ReadonlyArray<TableColumn<T>>) {
        columns = next;
      },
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
        if (target != null) {
          if (waits.hover?.id === target.id) {
            cancel('hover');
          }
          report(target, 'press');
        }
      },
      dispose() {
        cancel('hover');
        cancel('focus');
      },
    };
  }, [scope]);

  // Syncs the browser timers of pending waits with the runtime: unmount or a
  // new scope clears them, so no report fires for a table that is gone.
  useEffect(() => runtime.dispose, [runtime]);

  return useMemo((): TablePlugin<T> => {
    const plugin: TablePlugin<T> = {
      rowModel: 'flat',
      transformTable: (props: TableRenderProps): TableRenderProps => ({
        ...props,
        htmlProps: {
          ...props.htmlProps,
          onPointerOver: chain(
            props.htmlProps.onPointerOver,
            runtime.onPointerOver,
          ),
          onPointerOut: chain(
            props.htmlProps.onPointerOut,
            runtime.onPointerOut,
          ),
          onPointerDown: chain(
            props.htmlProps.onPointerDown,
            runtime.onPointerDown,
          ),
          onFocus: chain(props.htmlProps.onFocus, runtime.onFocus),
          onBlur: chain(props.htmlProps.onBlur, runtime.onBlur),
        },
      }),
      transformBodyRow: (props, item, index, context) => {
        const entry: RowEntry<T> = {item, rowKey: context?.key ?? index};
        const register = (node: HTMLTableRowElement | null) => {
          if (node != null) {
            runtime.rows.set(node, entry);
          }
        };
        return {...props, ref: mergeRefs(props.ref, register)};
      },
    };
    if (scope === 'cell') {
      plugin.transformBodyCell = (props, _column, _item, _index, columns) => {
        runtime.setColumns(columns);
        return props;
      };
    }
    return plugin;
  }, [runtime, scope]);
}
