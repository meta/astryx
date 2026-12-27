// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Table.tsx
 * @input React, StyleX, BaseTable, the coordinated Table viewport, theme tokens and types
 * @output Exports Table component, TableProps, TableDensity, TableDividers types
 * @position Styled wrapper; the primary table API for consumers
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/Table.doc.mjs (props table, features, usage examples)
 * - /packages/core/src/Table/Table.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/Table/__tests__/TableScroll.a11y.chromium.spec.ts (browser scroll behavior)
 * - /packages/core/src/Table/index.ts (exports if types change)
 * - /apps/storybook/stories/Table.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/Table/ (showcase blocks)
 */

import {
  use,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactElement,
  type Ref,
  type RefObject,
} from 'react';
import {warnOnce} from '../utils/devWarning';
import {TableRuntimeContext, registerTableScrollWrapper} from './tableRuntime';
import {setInlineScroller} from './inlineScroller';
import {mergeRefs} from '../utils/mergeRefs';
import * as stylex from '@stylexjs/stylex';
import {borderVars, colorVars, focusVars} from '../theme/tokens.stylex';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {BaseTable} from './BaseTable';
import {TableContext} from './TableContext';
import {TableOwnContext} from './TableOwnContext';
import {useBaseTablePlugins} from './useBaseTablePlugins';
import {useScrollableArea} from '../hooks/useScrollableArea';
import {scrollEdgeFadeStyles} from '../hooks/scrollEdgeFade';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import type {
  BaseTableProps,
  TableVerticalAlign,
  TablePlugin,
  TableRenderProps,
} from './types';
import type {StyleXStyles} from '../theme/types';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Table/Table.generated';
import {createSharedContext} from '../utils/sharedContext';
import {
  NOT_BODY_ROW,
  TableRowPlacementContext,
} from './TableRowPlacementContext';

registerEnglishFallback(english);

// =============================================================================
// Table Types
// =============================================================================

/** Row density controlling padding and font size */

export type TableDensity = 'compact' | 'balanced' | 'spacious';

/** Divider style between cells */

export type TableDividers = 'rows' | 'columns' | 'grid' | 'none';

/** How cell text behaves when it exceeds column width; header cells follow the same mode */

export type TableTextOverflow = 'wrap' | 'truncate';

interface TableAppearanceProps<T extends Record<string, unknown>> extends Omit<
  BaseTableProps<T>,
  'plugins' | 'components' | 'virtualization'
> {
  /** Row density. @default 'balanced' */
  density?: TableDensity;
  /** Divider style. @default 'rows' */
  dividers?: TableDividers;
  /** Striped even rows. @default false */
  isStriped?: boolean;
  /** Hover highlight on rows. @default false */
  hasHover?: boolean;
  /**
   * Vertical alignment for body row cells.
   * Controls `vertical-align` on `<td>` elements.
   *
   * @default 'middle'
   *
   * @example
   * ```
   * <Table data={items} columns={columns} verticalAlign="top" />
   * ```
   */
  verticalAlign?: TableVerticalAlign;
  /**
   * How cell text behaves when it exceeds the column width.
   *
   * - `'wrap'` — text wraps and the row grows taller. No content is hidden.
   * - `'truncate'` — text is clipped with an ellipsis. Default-rendered cells
   *   show a tooltip on hover when truncated.
   *
   * Header cells follow the same mode: under `'wrap'` a long heading wraps in
   * a data-driven table, and in children mode its column grows to fit it.
   *
   * @default 'wrap', or 'truncate' when the table is windowed and no column
   *   has a `renderCell` other than the row-number and selection columns, or
   *   when it has a columns virtualization capability
   *
   * @example
   * ```
   * <Table data={logs} columns={columns} textOverflow="wrap" />
   * ```
   */
  textOverflow?: 'wrap' | 'truncate';
  /** Named plugins to extend table behavior */
  plugins?: Record<string, TablePlugin<T>>;
}

/**
 * Props for the styled Table component.
 * Supports both data-driven mode and children mode with TableRow/Cell.
 *
 * @template T - The row data type
 */
export interface TableProps<
  T extends Record<string, unknown>,
> extends TableAppearanceProps<T> {
  /**
   * Windowing opt-in: a rows or columns capability, or a list with at most one
   * of each. Requires data and explicit idKey; invalid combinations fall back
   * with diagnostics.
   */
  virtualization?: BaseTableProps<T>['virtualization'];
  /**
   * Where the rows scroll on the block axis. Omit it and the Table scrolls as
   * before, with its header in flow. `'table'`: the Table scrolls its rows
   * inside the height its parent's layout gives it. `'page'`: the page
   * scrolls the rows; a Table with a rows capability then renders every row.
   * With either, the header (and a footer) sticks to that container while it
   * scrolls. A ref: the element it holds, such as a ScrollableArea's
   * viewport, scrolls the rows, and its sideways scrolling, when it has any,
   * moves the columns and pinned columns stick to its edges. While the ref
   * holds no element that contains the Table, the Table scrolls as without
   * the prop. With `'page'`, or a ref whose element does not scroll
   * sideways, while the columns overflow sideways, the header and footer stay
   * in flow.
   * @default undefined
   */
  scrollContainer?: 'table' | 'page' | RefObject<HTMLElement | null>;
}

// =============================================================================
// StyleX Styles (table-level only; cell/row/header styles owned by components)
// =============================================================================

const tableStyles = stylex.create({
  base: {
    fontFamily: 'inherit',
    color: colorVars['--color-text-primary'],
  },
});

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

// The table's direct parent never scrolls: the wrapper is the one viewport.
// Some page hosts give every table's parent `overflow-x: auto` (or the
// `overflow` shorthand) in a rule outside any cascade layer. Such a rule
// beats every class in Astryx's layers, so only an inline style keeps the
// inner box from scrolling. Both axes stay visible: one visible axis beside
// a scrolling one computes to `auto`. If the inner box scrolled, the wrapper
// would lose its overflow state, its named region, and its focus ring.
const CONTENT_STYLE: CSSProperties = {overflow: 'visible'};

const scrollWrapperStyles = stylex.create({
  // The table keeps its columns' width inside an element that sizes its
  // content to the content's width (a two-way ScrollableArea): a table's
  // full width there would be unbounded.
  passThrough: {
    contain: 'inline-size',
  },
  // A data-mode Table with a valid rows capability scrolls inside its parent's
  // height, whether its rows window or fall back. Where a padding host
  // publishes block bleed to the region (containerBleed), its height adds that
  // padding back, so it ends at the same edge.
  blockViewport: {
    '--_table-bleed-block-start': {
      default: '0px',
      ':first-child': 'var(--_container-bleed-block-start, 0px)',
    },
    '--_table-bleed-block-end': {
      default: '0px',
      ':last-child': 'var(--_container-bleed-block-end, 0px)',
    },
    height:
      'calc(100% + var(--_table-bleed-block-start) + var(--_table-bleed-block-end))',
    minHeight: 0,
  },
  base: {
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
  },
  containerBleed: {
    marginInlineStart: 'calc(-1 * var(--container-padding-inline-start, 0px))',
    marginInlineEnd: 'calc(-1 * var(--container-padding-inline-end, 0px))',
    width:
      'calc(100% + var(--container-padding-inline-start, 0px) + var(--container-padding-inline-end, 0px))',
    marginTop: {
      default: null,
      ':first-child': 'calc(-1 * var(--_container-bleed-block-start, 0px))',
    },
    marginBottom: {
      default: null,
      ':last-child': 'calc(-1 * var(--_container-bleed-block-end, 0px))',
    },
    // A padding host publishes block bleed only to its direct first or last
    // child, never through a Stack or wrapper. A nested table therefore keeps
    // the host's block padding and cannot overlap the next sibling. Where the
    // region reaches a block edge, it takes the published corner, so its ring
    // and fills follow the curve. Every other corner is square.
    borderStartStartRadius: {
      default: '0px',
      ':first-child': 'var(--container-corner-start-start, 0px)',
    },
    borderStartEndRadius: {
      default: '0px',
      ':first-child': 'var(--container-corner-start-end, 0px)',
    },
    borderEndStartRadius: {
      default: '0px',
      ':last-child': 'var(--container-corner-end-start, 0px)',
    },
    borderEndEndRadius: {
      default: '0px',
      ':last-child': 'var(--container-corner-end-end, 0px)',
    },
  },
  // The wrapper bleeds to its container's edges, under a Card's border, and
  // the Card clips there, so its keyboard ring sits inside its own box, clear
  // of that border too.
  focusRingInset: {
    outlineOffset: {
      default: null,
      ':focus-visible': `calc(-1 * (${focusVars['--focus-outline-width']} + ${borderVars['--border-width']}))`,
    },
  },
});

function TableScrollWrapper({
  children,
  htmlProps,
  xstyle: pluginStyles,
  beforeTable,
  afterTable,
}: {
  children: React.ReactNode;
  htmlProps?: React.HTMLAttributes<HTMLDivElement> & {
    ref?: React.Ref<HTMLDivElement>;
  };
  xstyle?: StyleXStyles[];
  beforeTable?: React.ReactNode;
  afterTable?: React.ReactNode;
}) {
  const t = useComponentTranslator();
  const tableName = use(TableOwnContext);
  // The focusable scroll region takes the table's own name, so two tables are
  // not two groups both named "Table". It is named the way the table is:
  // `aria-labelledby` wins over `aria-label`, as it does in accessible-name
  // computation; the generic name is the fallback for an unnamed table.
  const labelledBy = tableName?.labelledBy;
  const label =
    labelledBy != null
      ? undefined
      : (tableName?.label ?? t('@astryx.table.label'));
  const runtime = use(TableRuntimeContext);
  const configured = tableName?.scrollContainer;
  const [refMode, setRefMode] = useState<'page' | 'ref'>();
  const scrollContainer = typeof configured === 'object' ? refMode : configured;
  const ownValue = useMemo(
    () => ({...tableName, scrollContainer}),
    [tableName, scrollContainer],
  );
  // With 'page' or a ref, the page or the element scrolls the rows, so a rows
  // capability measures no viewport of its own and renders every row.
  const hasBlockViewport =
    scrollContainer === 'table' ||
    (runtime?.isBlockViewport === true && !scrollContainer);
  // An element that scrolls the columns too takes the inline axis, so the
  // Scroll region is no scroll container.
  const isPassThrough = scrollContainer === 'ref';
  const {getViewportProps, getContentProps, state} = useScrollableArea({
    axis: hasBlockViewport ? 'both' : 'inline',
    keyboardAccess: {owner: 'content'},
    overscroll: 'contain',
  });
  // The spread below replaces className and style. Merge the plugin's instead.
  const {
    ref,
    className: pluginClassName,
    style: pluginStyle,
    ...restHtmlProps
  } = htmlProps ?? {};
  const wrapperRef = useMemo(
    () => mergeRefs(ref, runtime?.setViewport),
    [ref, runtime?.setViewport],
  );
  const regionProps = {
    role: 'group',
    'aria-label': label,
    // A plugin's explicit name stays authoritative.
    'aria-labelledby':
      restHtmlProps['aria-label'] == null ? labelledBy : undefined,
    ...restHtmlProps,
    onFocus:
      scrollContainer == null
        ? restHtmlProps.onFocus
        : (event: React.FocusEvent<HTMLDivElement>) => {
            restHtmlProps.onFocus?.(event);
            keepClearOfStuckHeader(event);
          },
    ref: wrapperRef,
    ...mergeProps(
      themeProps('table-scroll-wrapper'),
      stylex.props(
        isPassThrough
          ? scrollWrapperStyles.passThrough
          : [
              scrollWrapperStyles.base,
              scrollWrapperStyles.containerBleed,
              // A tab stop once the table scrolls inline: the shared ring,
              // which a theme restyles through the focus-outline tokens.
              focusOutlineStyles.focusVisible,
              scrollWrapperStyles.focusRingInset,
              hasBlockViewport && scrollWrapperStyles.blockViewport,
              scrollEdgeFadeStyles(state.inline),
            ],
        ...(pluginStyles ?? []),
      ),
      pluginClassName,
      pluginStyle,
    ),
  };
  // Passing inline scrolling through, the region takes none of the scroll
  // area's props: the element scrolls, and the region is no scroll container
  // and no tab stop.
  const viewportProps = isPassThrough
    ? regionProps
    : getViewportProps<HTMLDivElement>({
        ...(state.inline.isScrollable || state.block.isScrollable
          ? {tabIndex: 0}
          : {}),
        // Reads the corner its container publishes (scrollWrapperStyles).
        'data-container-corner': '',
        ...regionProps,
      });

  if (hasBlockViewport) {
    viewportProps.style = {...viewportProps.style, overscrollBehaviorY: 'auto'};
  }
  return (
    <div {...viewportProps}>
      <div {...getContentProps<HTMLDivElement>({style: CONTENT_STYLE})}>
        {beforeTable}
        <TableOwnContext value={ownValue}>{children}</TableOwnContext>
        {afterTable}
        {typeof configured === 'object' && runtime && (
          <ScrollContainerReader
            container={configured}
            regionRef={runtime.viewport}
            onRead={setRefMode}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Reads a `scrollContainer` ref's element after each commit of its Table's
 * Scroll region, and reports how it scrolls the Table: `'page'` for the rows
 * only, `'ref'` for the columns too, or none while it holds no element around
 * the Table. A Table without a ref renders none, so it runs no read.
 */
function ScrollContainerReader({
  container,
  regionRef,
  onRead,
}: {
  container: RefObject<HTMLElement | null>;
  regionRef: RefObject<HTMLDivElement | null>;
  onRead: (mode: 'page' | 'ref' | undefined) => void;
}): null {
  // Effect: reads the caller's element after each commit. A ref is the
  // caller's: no callback of the Table runs when it attaches, and an ancestor
  // attaches it after the Table's own layout effects. Its overflow is a
  // computed style no event reports. The state changes only when the element
  // starts or stops scrolling the Table, so an unchanged read commits nothing.
  useEffect(() => {
    const region = regionRef.current;
    const element = container.current;
    let mode: 'page' | 'ref' | undefined;
    if (element && region && element.contains(region)) {
      // The document's scrolling element is the page, whatever its overflow.
      mode =
        element !== element.ownerDocument.scrollingElement &&
        /auto|scroll/.test(getComputedStyle(element).overflowX)
          ? 'ref'
          : 'page';
    } else if (process.env.NODE_ENV !== 'production' && element) {
      warnOnce(
        'table-scroll-container-outside',
        'Table',
        'scrollContainer holds an element that does not contain the Table, so the Table scrolls as without it. Pass a ref to an element around the Table.',
      );
    }
    if (region) {
      setInlineScroller(region, mode === 'ref' && element ? element : null);
    }
    onRead(mode);
  });
  // Effect: hands the columns back to the region when the ref goes away.
  useEffect(
    () => () => {
      const region = regionRef.current;
      if (region) {
        setInlineScroller(region, null);
      }
    },
    [regionRef],
  );
  return null;
}

/**
 * Focus that lands under the stuck header or footer scrolls until the
 * focused element sits clear of them. Browsers bring focus into view but do
 * not know that the header and footer cover part of it. The element's scroll
 * margins take their heights for one nearest-edge scroll.
 */
function keepClearOfStuckHeader(event: React.FocusEvent<HTMLDivElement>): void {
  const target = event.target as HTMLElement;
  const region = event.currentTarget;
  const table = region.querySelector('table');
  // Focus on the region, in the header or footer, or in a layer a row opens,
  // is not a row's. A layer around the whole Table contains the region.
  const owner = target.closest('thead, tfoot, dialog, [popover]');
  if (table && target !== region && owner?.contains(region) !== false) {
    const {style} = target;
    style.scrollMarginTop = `${table.tHead?.offsetHeight ?? 0}px`;
    style.scrollMarginBottom = `${table.tFoot?.offsetHeight ?? 0}px`;
    target.scrollIntoView({block: 'nearest', inline: 'nearest'});
    style.scrollMarginTop = style.scrollMarginBottom = '';
  }
}

// =============================================================================
// Table-level styling plugin (only transforms the <table> element)
// =============================================================================

function buildTableStylePlugin<
  T extends Record<string, unknown>,
>(): TablePlugin<T> {
  return {
    transformTable(props: TableRenderProps): TableRenderProps {
      // The `astryx-table` class itself comes from BaseTable, which renders
      // the <table> element and names it with the canonical `table` target.
      // Adding it here too would put the token on twice.
      return {
        ...props,
        xstyle: [...props.xstyle, tableStyles.base],
      };
    },
  };
}

// =============================================================================
// Table Component
// =============================================================================

registerTableScrollWrapper(TableScrollWrapper);

function TableInner<T extends Record<string, unknown>>({
  density = 'balanced',
  dividers = 'rows',
  isStriped = false,
  hasHover = false,
  verticalAlign = 'middle',
  textOverflow: textOverflowProp,
  virtualization,
  scrollContainer,
  plugins: userPlugins,
  columns,
  data,
  ref,
  ...rest
}: TableProps<T> & {ref?: Ref<HTMLTableElement>}): ReactElement {
  const textOverflow =
    textOverflowProp ?? (virtualization == null ? 'wrap' : 'truncate');
  // Table-level styling plugin (just adds font/color to <table>)
  const tablePlugin = useMemo(() => buildTableStylePlugin<T>(), []);
  const basePlugins = useMemo(() => [tablePlugin], [tablePlugin]);

  const mergedPlugins = useBaseTablePlugins<T>(basePlugins, userPlugins);

  const contextValue = useMemo(
    () => ({
      density,
      dividers,
      isStriped,
      hasHover,
      verticalAlign,
      textOverflow,
    }),
    [density, dividers, isStriped, hasHover, verticalAlign, textOverflow],
  );
  const tableLabel = rest['aria-label'];
  const tableLabelledBy = rest['aria-labelledby'];
  const tableName = useMemo(
    () => ({label: tableLabel, labelledBy: tableLabelledBy, scrollContainer}),
    [tableLabel, tableLabelledBy, scrollContainer],
  );

  return (
    <TableContext value={contextValue}>
      {/* A table nested in a body cell starts outside any body again. */}
      <TableRowPlacementContext value={NOT_BODY_ROW}>
        <TableOwnContext value={tableName}>
          <BaseTable<T>
            ref={ref}
            data={data}
            columns={columns}
            plugins={mergedPlugins}
            textOverflow={textOverflowProp}
            virtualization={virtualization}
            scrollWrapper={TableScrollWrapper}
            {...rest}
          />
        </TableOwnContext>
      </TableRowPlacementContext>
    </TableContext>
  );
}

/**
 * Table — a styled, data-driven table component.
 *
 * Wraps BaseTable with styled components (TableRow, TableCell,
 * TableHeaderCell) that read appearance configuration from TableContext.
 * Density, dividers, striped rows, and hover effects are applied via
 * design tokens in the component styles.
 *
 * @compositionHint Use renderCell on columns to compose rich cell content.
 * Combine with StatusDot beside a Text label (status columns), Text
 * (formatted values), Avatar (user cells), and HStack/VStack (multi-element
 * cell layouts). Keep Badge for a rare state that needs action; a solid badge
 * in every row competes with the data. Without renderCell, cells render as
 * plain text.
 * Columns without width remain equally flexible with a compact 60px readability
 * floor. Set one column's floor with proportional(1, { minWidth }), weight
 * columns with proportional(n), and fix widths with pixel().
 *
 * @example
 * ```
 * <Table
 *   data={users}
 *   columns={[
 *     { key: 'name', header: 'Name', width: proportional(1), renderCell: (u) => (
 *       <HStack gap={2} align="center">
 *         <Avatar name={u.name} size="md" />
 *         <Text weight="semibold">{u.name}</Text>
 *       </HStack>
 *     )},
 *     { key: 'status', header: 'Status', width: proportional(1), renderCell: (u) => (
 *       <HStack gap={2} align="center">
 *         <StatusDot variant={u.active ? 'success' : 'neutral'} label={u.active ? 'Active' : 'Inactive'} />
 *         <Text>{u.active ? 'Active' : 'Inactive'}</Text>
 *       </HStack>
 *     )},
 *   ]}
 *   density="compact"
 *   dividers="grid"
 *   hasHover
 * />
 * ```
 */
export const Table = TableInner as <T extends Record<string, unknown>>(
  props: TableProps<T> & {ref?: Ref<HTMLTableElement>},
) => ReactElement;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
(Table as any).displayName = 'Table';
