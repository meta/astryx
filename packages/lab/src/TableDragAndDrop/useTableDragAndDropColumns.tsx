// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableDragAndDropColumns.tsx
 * @input A reorderable object made by createReorderable, the keys of the
 *   columns it orders, and a Table's header cells
 * @output `useTableDragAndDropColumns`, a Table plugin that puts a reorder
 *   handle in the header cell of each of those columns. A column drags by
 *   its handle, or moves by keyboard in reorder mode, and each move reports
 *   its key and its index after the move among the keys
 * @position Lab Table plugin. Core's reorder session moves rows along the
 *   block axis only, so this plugin runs the same reorder mode, strings,
 *   hint and pointer input along the inline axis
 */

import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {Reorderable} from '@astryxdesign/core';
import {
  useAnnounce,
  useContainerReveal,
  useMergedRefs,
  type AnnounceFn,
} from '@astryxdesign/core/hooks';
import {
  useCommittedRef,
  useCommittedRefInto,
} from '@astryxdesign/core/internal/committed-ref';
import {useTranslator} from '@astryxdesign/core/i18n';
import {Icon} from '@astryxdesign/core/Icon';
import {
  mountReorderStarter,
  reorderableOptions,
} from '@astryxdesign/core/internal/reorder';
import {
  getNodeText,
  ReorderModeHint,
  reorderingHandleStyles,
  reorderMessagesFrom,
  type ReorderHintMove,
} from '@astryxdesign/core/internal/reorder-mode';
import {reorderHandle} from '@astryxdesign/core/internal/reorderHandle.stylex';
import {
  isRtlElement,
  touchHitAreaStyles,
  useTouchHitArea,
  useTouchPresentation,
} from '@astryxdesign/core/internal/touch';
import type {TableColumn, TablePlugin} from '@astryxdesign/core/Table';
import {colorVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  focusOutlineStyles,
  mergeProps,
  mergeRefs,
} from '@astryxdesign/core/utils';
import {
  createColumnReorder,
  type ColumnReorder,
  type ColumnReorderConfiguration,
} from './columnReorder';

import {REORDER_COLUMN_KEY} from './columnReorderPreview';

/** What `useTableDragAndDropColumns` takes. */
export interface UseTableDragAndDropColumnsConfig {
  /**
   * The columns' reorder behavior, made by `createReorderable`. Its
   * `onReorder` gets the moved column's key and its index after the move
   * among `columnKeys`. Apply the move to the column order. Its
   * `isReorderable` keeps a column in place. Its `handle.placement` puts
   * each handle at the end of its header cell (the default) or at its
   * start. Its `handle.revealBehavior` is `'always'` (the default) or
   * `'adaptive'`: where the pointer is fine, a handle then shows while its
   * header cell is hovered or holds the focus.
   */
  reorderable: Reorderable;
  /**
   * The keys of the columns people can reorder, in their order: the order
   * `onReorder` counts in, such as `useTableColumnSettingsState`'s
   * `activeColumnKeys`. A column outside it, such as the selection column,
   * gets no handle and keeps its place.
   */
  columnKeys: ReadonlyArray<string>;
}

// A List row's reorder handle: its grip, and the target round it.
const HANDLE_SIZE = `calc(${reorderHandle.grip} + 2 * ${reorderHandle.targetReach})`;

const styles = stylex.create({
  // The handle sits at an inline edge of the header cell, as an overlay, so
  // its name stays out of the header's name. A pinned cell's inline
  // `position: sticky` wins over this containing block.
  headerWithStartHandle: {
    position: 'relative',
    paddingInlineStart: `calc(${spacingVars['--spacing-1']} + ${HANDLE_SIZE} + ${spacingVars['--spacing-1']})`,
  },
  // At the end, the handle stays clear of a resize boundary on the edge.
  headerWithEndHandle: {
    position: 'relative',
    paddingInlineEnd: `calc(${spacingVars['--spacing-2']} + ${HANDLE_SIZE} + ${spacingVars['--spacing-1']})`,
  },
  handleAtStart: {
    insetInlineStart: spacingVars['--spacing-1'],
  },
  handleAtEnd: {
    insetInlineEnd: spacingVars['--spacing-2'],
  },
  handle: {
    position: 'absolute',
    insetBlockStart: '50%',
    translate: '0 -50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    inlineSize: HANDLE_SIZE,
    blockSize: HANDLE_SIZE,
    padding: 0,
    borderWidth: 0,
    borderStyle: 'none',
    // As a List row's reorder handle: a quiet grip, filled only in reorder
    // mode, as a pressed toggle button.
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: colorVars['--color-icon-secondary'],
    userSelect: 'none',
    // Until a finger's hold claims the drag, a flick on the handle scrolls
    // the table, as a List row's handle does.
    touchAction: {
      default: null,
      '@media (pointer: coarse)': 'manipulation',
    },
    WebkitTapHighlightColor: 'transparent',
  },
  pressed: {
    backgroundColor: {
      default: colorVars['--color-overlay-pressed'],
      '@media (forced-colors: active)': 'Highlight',
    },
    color: {
      default: colorVars['--color-icon-secondary'],
      '@media (forced-colors: active)': 'HighlightText',
    },
    forcedColorAdjust: 'none',
  },
  grip: {
    pointerEvents: 'none',
  },
  scrollArea: {
    position: 'relative',
  },
  // The insertion line: it stands between two header cells, the full height
  // of the table, while a drag or reorder mode marks a column's new place.
  line: {
    position: 'absolute',
    insetBlockStart: 0,
    left: 0,
    inlineSize: 2,
    borderRadius: 1,
    backgroundColor: {
      default: colorVars['--color-accent'],
      '@media (forced-colors: active)': 'Highlight',
    },
    forcedColorAdjust: 'none',
    pointerEvents: 'none',
    // The line sits above the drag's preview copies, as a List's line sits
    // above its preview, so no copy covers it.
    zIndex: 4,
  },
});

/** A column header's reorder handle: a toggle for reorder mode. */
function ColumnHandle({
  reorder,
  columnKey,
  labels,
  isAtStart,
  reveal,
}: {
  reorder: ColumnReorder;
  columnKey: string;
  labels: ReadonlyMap<string, string>;
  isAtStart: boolean;
  reveal: RevealProps;
}): ReactNode {
  const t = useTranslator();
  const modeKey = useSyncExternalStore(
    reorder.subscribe,
    reorder.getModeKey,
    () => null,
  );
  const hitAreaRef = useTouchHitArea(true);
  const attach = useCallback(
    (element: HTMLElement | null) =>
      reorder.attachHandle(columnKey, labels, element),
    [reorder, columnKey, labels],
  );
  const ref = useMergedRefs(hitAreaRef, attach);
  const label = labels.get(columnKey) ?? columnKey;
  const isInMode = modeKey === columnKey;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={t('@astryx.list.reorderHandle', {label})}
      aria-pressed={isInMode}
      aria-describedby={reorder.hintId}
      onClick={() => reorder.toggle(columnKey)}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) =>
        reorder.keyDown(columnKey, event)
      }
      {...mergeProps(
        stylex.props(
          focusOutlineStyles.focusVisible,
          styles.handle,
          // The open hand, and the grabbing one while a drag marks the
          // table, as a List row's handle shows.
          reorderingHandleStyles.cursor,
          isAtStart ? styles.handleAtStart : styles.handleAtEnd,
          isInMode && styles.pressed,
          touchHitAreaStyles.layer,
        ),
        reveal,
      )}>
      <Icon icon="drag" size="sm" xstyle={styles.grip} />
    </button>
  );
}

type RevealProps = {className?: string; style?: CSSProperties};

/**
 * Reorder mode's hint, anchored below the handle of the column in the mode:
 * Move left, Move right and Done, which do what the keys do. A pointer or a
 * finger reorders by tapping the handle, the moves, then Done. A move past
 * the first or last column is disabled, as a List's is, mirrored in
 * right-to-left.
 */
function ColumnReorderHint({reorder}: {reorder: ColumnReorder}): ReactNode {
  const modeKey = useSyncExternalStore(
    reorder.subscribe,
    reorder.getModeKey,
    () => null,
  );
  const ends = useSyncExternalStore(
    reorder.subscribe,
    reorder.getModeEnds,
    () => null,
  );
  const target = modeKey == null ? null : reorder.handleOf(modeKey);
  // The start of the order is on the left, or on the right in right-to-left.
  const [toStart, toEnd]: ReadonlyArray<ReorderHintMove> =
    target != null && isRtlElement(target)
      ? ['right', 'left']
      : ['left', 'right'];
  return (
    <ReorderModeHint
      target={target}
      axis="inline"
      disabledMoves={
        ends === 'only'
          ? [toStart, toEnd]
          : ends === 'first'
            ? [toStart]
            : ends === 'last'
              ? [toEnd]
              : undefined
      }
      onMove={move => {
        if (modeKey != null) {
          reorder.stepVisually(modeKey, move === 'left' ? 'left' : 'right');
        }
      }}
      onDone={() => reorder.endMode()}
      onHintElement={element => reorder.setHintElement(element)}
    />
  );
}

/**
 * Renders the handles' instructions and the hint beside the table, and hands
 * the reorder the announcer inside the table.
 */
function ColumnReorderHost({reorder}: {reorder: ColumnReorder}): ReactNode {
  const t = useTranslator();
  // Inside the table, so a table in a modal announces in the modal.
  const announce: AnnounceFn = useAnnounce();
  useCommittedRefInto(reorder.announcer, announce);
  return (
    <>
      <span id={reorder.hintId} hidden>
        {t('@astryx.list.reorderHint')}
      </span>
      <ColumnReorderHint reorder={reorder} />
    </>
  );
}

/**
 * Makes a Table's columns reorderable by dragging and by keyboard. Each
 * column in `columnKeys` gets a reorder handle at the end of its header
 * cell, or at its start, as the reorderable's `handle.placement` says. A
 * mouse drags a column by its handle at once, and a finger after a hold. Its
 * mounted cells dim, and a copy of those in view follows the pointer. A
 * line marks where it will land, and the columns move once, at the drop.
 * Activating the handle without a drag turns on reorder mode: Left and
 * Right move the column one place at a time, mirrored in right-to-left, and
 * Escape ends the mode. Screen readers hear each move with the column's place
 * and neighbours.
 *
 * @example
 * ```
 * const reorderable = useMemo(
 *   () =>
 *     createReorderable({
 *       onReorder: ({key, to}) => setOrder(keys => moveKey(keys, key, to)),
 *     }),
 *   [],
 * );
 * const dragColumns = useTableDragAndDropColumns({reorderable, columnKeys: order});
 * <Table data={rows} columns={orderedColumns} idKey="id" plugins={{dragColumns}} />
 * ```
 */
export function useTableDragAndDropColumns<T extends Record<string, unknown>>({
  reorderable,
  columnKeys,
}: UseTableDragAndDropColumnsConfig): TablePlugin<T> {
  const t = useTranslator();
  const hintId = useId();
  const options = reorderableOptions(reorderable);
  // The latest options and strings, which the reorder reads at
  // each event and commit.
  const configuration = useCommittedRef<ColumnReorderConfiguration>({
    onReorder: move => options.onReorder(move),
    isReorderable: options.isReorderable,
    columnKeys,
    messages: reorderMessagesFrom(t),
  });
  const [reorder] = useState(() => createColumnReorder(hintId, configuration));
  // Effect: synchronizes the reorder's mode, timers and drag with the
  // plugin's life. Not a callback, ref callback or CSS because no event tells
  // that the plugin goes, and a move may still wait to land then.
  useLayoutEffect(() => () => reorder.dispose(), [reorder]);
  // Effect: synchronizes Core's registry of reorder starters with this table,
  // so the reorderable's `start(key)` reaches it. Not a callback, ref callback
  // or CSS because the registry lives outside React and must hold the table
  // while it is mounted.
  useLayoutEffect(
    () =>
      mountReorderStarter(reorderable, {
        startByKey: key => reorder.startByKey(String(key)),
      }),
    [reorderable, reorder],
  );
  // Effect: synchronizes the reorder, which lives outside React, with each
  // commit of the columns. Not a callback, ref callback or CSS because a move
  // shows in the header cells only at a commit, which then announces it.
  useLayoutEffect(() => {
    reorder.commit();
  });

  // A finger drags after a hold under every primary pointer; a pen does
  // where the primary pointer is coarse.
  const {isTouch} = useTouchPresentation();
  // The drags' pointer input lives on the scroll area while the table mounts
  // it, and attaches again when the primary pointer turns coarse or fine.
  // The ref detaches it at null. A plugin that wraps the scroll area's ref
  // passes null on, though it may drop a cleanup the ref returns.
  const attachDrags = useCallback(
    (area: HTMLDivElement | null) => {
      reorder.setDragArea(area, isTouch);
    },
    [reorder, isTouch],
  );
  // One merged scroll-area ref per earlier plugin's ref and `attachDrags`.
  // A new ref at each render would attach the drags again at each render.
  const scrollAreaRef = useRef<{
    readonly inner: Ref<HTMLDivElement> | null;
    readonly attach: typeof attachDrags;
    readonly merged: Ref<HTMLDivElement>;
  } | null>(null);

  const {handle} = reorderableOptions(reorderable);
  const isAtStart = handle?.placement === 'start';
  // A Table's handles always show unless the reorderable asks to reveal
  // them, as a List's do.
  const isRevealed = handle?.revealBehavior === 'adaptive';
  const {getContainerProps, getContentRevealProps} = useContainerReveal({
    isEnabled: isRevealed,
  });

  return useMemo((): TablePlugin<T> => {
    const ordered = new Set(columnKeys);
    const {isReorderable} = reorderableOptions(reorderable);
    const headerReveal = getContainerProps();
    const handleReveal = getContentRevealProps({isLayoutPreserved: true});
    // The announcements name neighbours that column windowing does not mount.
    const labelsByColumns = new WeakMap<
      ReadonlyArray<TableColumn<T>>,
      ReadonlyMap<string, string>
    >();
    const labelsOf = (columns: ReadonlyArray<TableColumn<T>>) => {
      let labels = labelsByColumns.get(columns);
      if (labels == null) {
        labels = new Map(
          columns.map(column => [
            column.key,
            getNodeText(column.header) || column.key,
          ]),
        );
        labelsByColumns.set(columns, labels);
      }
      return labels;
    };
    return {
      rowModel: 'flat',
      transformBodyCell(props, column) {
        return ordered.has(column.key)
          ? {
              ...props,
              htmlProps: {
                ...props.htmlProps,
                [REORDER_COLUMN_KEY]: column.key,
              },
            }
          : props;
      },
      transformHeaderCell(props, column, _columnIndex, columns) {
        // A kept column shows no handle, so it keeps its header as it is.
        if (!ordered.has(column.key) || isReorderable?.(column.key) === false) {
          return props;
        }
        const control = (
          <ColumnHandle
            reorder={reorder}
            columnKey={column.key}
            labels={labelsOf(columns)}
            isAtStart={isAtStart}
            reveal={handleReveal}
          />
        );
        return {
          ...props,
          htmlProps: {
            ...props.htmlProps,
            ...mergeProps(
              {
                className: props.htmlProps.className,
                style: props.htmlProps.style,
              },
              headerReveal,
            ),
          },
          xstyle: [
            ...props.xstyle,
            isAtStart
              ? styles.headerWithStartHandle
              : styles.headerWithEndHandle,
          ],
          overlay: (
            <>
              {control}
              {props.overlay}
            </>
          ),
        };
      },
      transformScrollWrapper(props, context) {
        if (context != null) {
          reorder.setScrollArea(context.viewport);
        }
        const inner = props.htmlProps.ref ?? null;
        const cached = scrollAreaRef.current;
        const merged =
          cached != null &&
          cached.inner === inner &&
          cached.attach === attachDrags
            ? cached.merged
            : inner == null
              ? attachDrags
              : mergeRefs(inner, attachDrags);
        scrollAreaRef.current = {inner, attach: attachDrags, merged};
        return {
          ...props,
          htmlProps: {...props.htmlProps, ref: merged},
          xstyle: [...props.xstyle, styles.scrollArea],
          beforeTable: (
            <>
              <div
                ref={reorder.setLine}
                aria-hidden
                hidden
                {...stylex.props(styles.line)}
              />
              {props.beforeTable}
            </>
          ),
        };
      },
      transformTableContext: children => (
        <>
          {children}
          <ColumnReorderHost reorder={reorder} />
        </>
      ),
    };
  }, [
    reorder,
    reorderable,
    columnKeys,
    isAtStart,
    isRevealed,
    attachDrags,
    getContainerProps,
    getContentRevealProps,
  ]);
}
