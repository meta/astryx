// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableRowExpansionDataSource.tsx
 * @input A loader that fetches the detail content of one row
 * @output A renderExpanded function for useTableRowExpansion that loads the
 *   content when a row opens and shows its loading and error states
 * @position Lab data adapter over the core useTableRowExpansion plugin
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {LoadingMessage} from '../internal/LoadingMessage';
import {createKeyedLoads, type KeyedLoads} from './keyedLoads';
import {useStatusAnnouncement} from '../useStatusAnnouncement';

export interface UseTableRowExpansionDataSourceConfig<
  T extends Record<string, unknown>,
  D,
> {
  /** The key that useTableRowExpansion uses for the row. */
  getRowKey: (item: T) => string;
  /**
   * Fetches the row's detail content. The signal aborts when the row
   * collapses, when resetKey changes, or when the table unmounts. The hook
   * reads the latest function, so it can change on each render.
   */
  loadContent: (item: T, options: {signal: AbortSignal}) => Promise<D>;
  /** Renders the loaded content in the detail panel. */
  renderContent: (content: D, item: T) => ReactNode;
  /**
   * A change to this value forgets the loaded content, so open rows load again.
   * Values are compared with `Object.is`, so pass a string or a stable
   * object, not a new array on each render.
   */
  resetKey?: unknown;
  /** Visible and announced while the content loads. */
  loadingLabel: string;
  /** Visible and announced when the load fails. */
  errorLabel: string;
  /** The name of the action that loads the content again after a failure. */
  retryLabel: string;
}

export interface UseTableRowExpansionDataSourceResult<
  T extends Record<string, unknown>,
> {
  /**
   * Pass it to useTableRowExpansion as renderExpanded. It keeps its identity
   * while getRowKey, renderContent, the labels and resetKey keep theirs, so
   * a toggle renders no other row again.
   */
  renderExpanded: (item: T) => ReactNode;
}

interface PanelProps<T extends Record<string, unknown>, D> extends Pick<
  UseTableRowExpansionDataSourceConfig<T, D>,
  'renderContent' | 'loadingLabel' | 'errorLabel' | 'retryLabel'
> {
  loads: KeyedLoads<D>;
  rowKey: string;
  item: T;
  loadContentRef: {
    readonly current: UseTableRowExpansionDataSourceConfig<T, D>['loadContent'];
  };
}

function DetailPanel<T extends Record<string, unknown>, D>({
  loads,
  rowKey,
  item,
  loadContentRef,
  renderContent,
  loadingLabel,
  errorLabel,
  retryLabel,
}: PanelProps<T, D>) {
  const panelRef = useRef<HTMLDivElement>(null);
  const runRef = useCommittedRef((signal: AbortSignal) =>
    loadContentRef.current(item, {signal}),
  );
  useSyncExternalStore(loads.subscribe, loads.getVersion, loads.getVersion);
  const entry = loads.get(rowKey);
  // A failure from before the panel opened loads again at once, so the panel
  // shows it as loading.
  const [entryAtOpen] = useState(entry);
  const state =
    entry?.status === 'failed' && entry === entryAtOpen ? undefined : entry;
  const isLoading = state == null || state.status === 'loading';
  const isFailed = state?.status === 'failed';

  // Syncs with the data source: an open panel loads its content once, and
  // closing the panel aborts a load in flight.
  useEffect(() => {
    loads.load(rowKey, signal => runRef.current(signal));
    return () => loads.release(rowKey);
  }, [loads, rowKey, runRef]);

  useStatusAnnouncement(
    isLoading ? loadingLabel : isFailed ? errorLabel : null,
    isFailed ? 'assertive' : 'polite',
  );

  const retry = () => {
    // The retry button unmounts, so focus moves to the panel first.
    panelRef.current?.focus();
    loads.load(rowKey, signal => runRef.current(signal));
  };

  return (
    <div ref={panelRef} tabIndex={-1} aria-busy={isLoading || undefined}>
      {state?.status === 'loaded' ? (
        renderContent(state.value, item)
      ) : isFailed ? (
        <Banner
          status="error"
          title={errorLabel}
          endContent={<Button label={retryLabel} size="sm" onClick={retry} />}
        />
      ) : (
        <LoadingMessage size="sm" label={loadingLabel} />
      )}
    </div>
  );
}

/**
 * Loads a row's detail content when its panel opens. While the content
 * loads, the panel shows a loading message; a failed load shows an error
 * with a retry action. Loaded content stays until resetKey changes, so a row
 * that opens again shows it without a new request.
 *
 * @example
 * ```
 * // Outside the component, so renderExpanded keeps its identity:
 * const getOrderKey = (order: Order) => order.id;
 * const renderDetail = (detail: OrderDetail) => <OrderDetailView detail={detail} />;
 *
 * const details = useTableRowExpansionDataSource<Order, OrderDetail>({
 *   getRowKey: getOrderKey,
 *   loadContent: (order, {signal}) => fetchOrderDetail(order.id, {signal}),
 *   renderContent: renderDetail,
 *   loadingLabel: 'Loading order details',
 *   errorLabel: 'Order details did not load',
 *   retryLabel: 'Try again',
 * });
 * const expansion = useTableRowExpansion<Order>({
 *   expandedKeys,
 *   onToggle,
 *   getRowKey: getOrderKey,
 *   renderExpanded: details.renderExpanded,
 * });
 * ```
 */
export function useTableRowExpansionDataSource<
  T extends Record<string, unknown>,
  D,
>(
  config: UseTableRowExpansionDataSourceConfig<T, D>,
): UseTableRowExpansionDataSourceResult<T> {
  const {
    getRowKey,
    loadContent,
    renderContent,
    resetKey,
    loadingLabel,
    errorLabel,
    retryLabel,
  } = config;
  const loadContentRef = useCommittedRef(loadContent);
  // A new resetKey makes a new store, so the open panels load again.
  const [store, setStore] = useState(() => ({
    resetKey,
    loads: createKeyedLoads<D>(),
  }));
  if (!Object.is(store.resetKey, resetKey)) {
    setStore({resetKey, loads: createKeyedLoads<D>()});
  }
  const {loads} = store;

  const renderExpanded = useCallback(
    (item: T) => (
      <DetailPanel
        loads={loads}
        rowKey={getRowKey(item)}
        item={item}
        loadContentRef={loadContentRef}
        renderContent={renderContent}
        loadingLabel={loadingLabel}
        errorLabel={errorLabel}
        retryLabel={retryLabel}
      />
    ),
    [
      loads,
      getRowKey,
      loadContentRef,
      renderContent,
      loadingLabel,
      errorLabel,
      retryLabel,
    ],
  );
  return {renderExpanded};
}
