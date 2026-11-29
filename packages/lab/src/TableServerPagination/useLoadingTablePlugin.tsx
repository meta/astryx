// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useLoadingTablePlugin.tsx
 * @input The shown page, the page that loads and the loading state of a
 *   paged Lab Table data adapter
 * @output A Table plugin that draws the pagination controls and the loading
 *   state
 * @position Private helper of one Lab Table data adapter
 */
import {useLayoutEffect, useMemo, useRef, useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useTranslator} from '@astryxdesign/core/i18n';
import {Pagination} from '@astryxdesign/core/Pagination';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Spinner} from '@astryxdesign/core/Spinner';
import type {
  TablePlugin,
  TablePluginRenderState,
  UseTablePaginationConfig,
} from '@astryxdesign/core/Table';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {useStatusAnnouncement} from '../useStatusAnnouncement';

/** The most placeholder rows that a first load shows. */
const MAX_PLACEHOLDER_ROWS = 5;

const styles = stylex.create({
  controls: {
    display: 'flex',
    alignItems: 'center',
  },
  anchor: {
    display: 'inline-flex',
    alignItems: 'center',
  },
  // Each place beside the controls holds a small spinner, hidden while idle,
  // so the spinner sizes its place at any themed size. The places stay in the
  // row, so the controls do not move when it shows and a narrow row holds it.
  spinnerPlace: {
    display: 'inline-flex',
    alignItems: 'center',
  },
  hidden: {
    visibility: 'hidden',
  },
  placeAfter: {
    marginInlineStart: spacingVars['--spacing-2'],
  },
  placeBefore: {
    marginInlineEnd: spacingVars['--spacing-2'],
  },
  above: {
    marginBottom: spacingVars['--spacing-2'],
  },
  below: {
    marginTop: spacingVars['--spacing-2'],
  },
  start: {
    justifyContent: 'flex-start',
  },
  center: {
    justifyContent: 'center',
  },
  end: {
    justifyContent: 'flex-end',
  },
  dimmed: {
    opacity: 0.5,
  },
  placeholderRow: {
    paddingBlock: spacingVars['--spacing-3'],
    paddingInline: spacingVars['--spacing-3'],
  },
});

export interface LoadingTablePluginConfig {
  /** Display options for the pagination controls. */
  pagination?: Omit<
    UseTablePaginationConfig,
    | 'page'
    | 'onPageChange'
    | 'totalItems'
    | 'totalPages'
    | 'hasMore'
    | 'pageSize'
  >;
  /** The shown page, from 1. */
  page: number;
  onPageChange: (page: number) => void;
  pageSize: number;
  totalItems?: number;
  totalPages?: number;
  hasMore?: boolean;
  isLoading: boolean;
  /** The page that the table waits for while isLoading is true. */
  loadingPage: number;
  /** True when the table shows rows. */
  hasRows: boolean;
  /** The words that say which page loads, such as "Loading page 3". */
  formatLoadingLabel: (page: number) => string;
}

/**
 * Table subscribes to this source in every table. It hides the empty state
 * only in data mode, with flat rows and its own scroll wrapper.
 */
function useLoadingSource(isLoading: boolean): TablePluginRenderState {
  const [store] = useState(() => {
    let snapshot = Object.freeze({isLoading});
    const listeners = new Set<() => void>();
    return {
      set(next: boolean) {
        if (snapshot.isLoading !== next) {
          snapshot = Object.freeze({isLoading: next});
          listeners.forEach(listener => listener());
        }
      },
      source: {
        subscribe(listener: () => void) {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        getSnapshot: () => snapshot,
        getServerSnapshot: () => snapshot,
      },
    };
  });
  // Effect: synchronizes the loading store that Table subscribes to with the
  // request state. Not a callback, ref callback or CSS because the state
  // arrives as a prop, and the store must not notify Table during render.
  useLayoutEffect(() => store.set(isLoading), [store, isLoading]);
  return store.source;
}

function PlaceholderRows({count}: {count: number}) {
  return (
    <div aria-hidden="true">
      {Array.from({length: count}, (_, index) => (
        <div key={index} {...stylex.props(styles.placeholderRow)}>
          <Skeleton height={16} index={index} />
        </div>
      ))}
    </div>
  );
}

/**
 * Draws the pagination controls of a paged table and its loading state.
 * While a page loads, the table is busy, and its rows are dimmed and inert.
 * The controls are disabled beside a spinner and ignore presses. Screen
 * readers hear `formatLoadingLabel(loadingPage)` politely when a page starts
 * to load. A request that replaces one for the same page says nothing new.
 * A first load with no rows shows placeholder rows, up to five, in data mode
 * with flat rows.
 */
export function useLoadingTablePlugin<T extends Record<string, unknown>>(
  config: LoadingTablePluginConfig,
): TablePlugin<T> {
  const {
    pagination = {},
    page,
    onPageChange,
    pageSize,
    totalItems,
    totalPages,
    hasMore,
    isLoading,
    loadingPage,
    hasRows,
    formatLoadingLabel,
  } = config;
  const {
    variant = 'pages',
    size = 'md',
    position = 'below',
    align = 'center',
    label: labelFromConfig,
    pageSizeOptions,
    onPageSizeChange,
  } = pagination;
  const t = useTranslator();
  const label = labelFromConfig ?? t('@astryx.table.pagination.label');
  // Two navigation landmarks need two names.
  const labelAbove = t('@astryx.table.pagination.labelAbove', {label});
  const labelBelow = t('@astryx.table.pagination.labelBelow', {label});
  const resolvedTotalPages =
    totalPages ??
    (totalItems != null ? Math.ceil(totalItems / pageSize) : undefined);
  const placeholderCount = Math.min(pageSize, MAX_PLACEHOLDER_ROWS);

  const loadingSource = useLoadingSource(isLoading);
  // True between a page-size pick and the page-1 change that Pagination
  // reports right after it. A page-size change already returns the table to
  // page 1.
  const isPageSizeChangingRef = useRef(false);
  useStatusAnnouncement(
    isLoading ? formatLoadingLabel(loadingPage) : null,
    'polite',
  );

  return useMemo((): TablePlugin<T> => {
    const changePageSize = (next: number) => {
      isPageSizeChangingRef.current = true;
      queueMicrotask(() => {
        isPageSizeChangingRef.current = false;
      });
      onPageSizeChange?.(next);
    };
    const changePage = (next: number) => {
      if (!isPageSizeChangingRef.current) {
        onPageChange(next);
      }
    };
    const spinner = <Spinner size="sm" aria-hidden="true" />;
    const controls = (side: 'above' | 'below', name: string) => (
      <div
        {...stylex.props(
          styles.controls,
          side === 'above' ? styles.above : styles.below,
          styles[align],
        )}>
        <div {...stylex.props(styles.anchor)}>
          {align !== 'start' && (
            // Before end-aligned controls it shows the spinner while a page
            // loads; before centred ones it stays hidden, so they stay
            // centred.
            <span
              {...stylex.props(
                styles.spinnerPlace,
                styles.placeBefore,
                (align !== 'end' || !isLoading) && styles.hidden,
              )}>
              {spinner}
            </span>
          )}
          <Pagination
            page={page}
            onChange={changePage}
            totalItems={totalItems}
            totalPages={resolvedTotalPages}
            hasMore={hasMore}
            pageSize={pageSize}
            pageSizeOptions={pageSizeOptions}
            onPageSizeChange={onPageSizeChange && changePageSize}
            variant={variant}
            size={size}
            label={name}
            isDisabled={isLoading}
          />
          {align !== 'end' && (
            <span
              {...stylex.props(
                styles.spinnerPlace,
                styles.placeAfter,
                !isLoading && styles.hidden,
              )}>
              {spinner}
            </span>
          )}
        </div>
      </div>
    );
    const isSinglePage = resolvedTotalPages === 1 && hasMore !== true;
    return {
      // Dimming keeps the rows as they are, so Table still admits its
      // loading state and windowing.
      rowModel: 'flat',
      renderState: loadingSource,
      transformTable: props =>
        isLoading
          ? {...props, htmlProps: {...props.htmlProps, 'aria-busy': true}}
          : props,
      transformBodyRow: props =>
        isLoading
          ? {
              ...props,
              htmlProps: {...props.htmlProps, inert: true},
              xstyle: [...props.xstyle, styles.dimmed],
            }
          : props,
      // Table also admits its loading state only with its own scroll wrapper.
      // It reads that from a context that Lab cannot import, so a caller's
      // scroll wrapper shows Table's empty state beside these rows.
      transformScrollWrapper: (props, context) =>
        isLoading &&
        !hasRows &&
        context?.mode === 'data' &&
        context.rowModel === 'flat'
          ? {
              ...props,
              afterTable: (
                <>
                  {props.afterTable}
                  <PlaceholderRows count={placeholderCount} />
                </>
              ),
            }
          : props,
      transformTableContext: children =>
        isSinglePage ? (
          children
        ) : (
          <>
            {(position === 'above' || position === 'both') &&
              controls('above', position === 'both' ? labelAbove : label)}
            {children}
            {(position === 'below' || position === 'both') &&
              controls('below', position === 'both' ? labelBelow : label)}
          </>
        ),
    };
  }, [
    loadingSource,
    isLoading,
    hasRows,
    placeholderCount,
    page,
    onPageChange,
    totalItems,
    resolvedTotalPages,
    hasMore,
    pageSize,
    pageSizeOptions,
    onPageSizeChange,
    variant,
    size,
    position,
    align,
    label,
    labelAbove,
    labelBelow,
  ]);
}
