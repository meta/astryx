// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableRowBoundary.tsx
 * @input A product row's cells and the row error fallback
 * @output The error boundary inside a product row and its error content
 * @position Loaded with useTableErrorBoundary, not with Table
 */

import * as stylex from '@stylexjs/stylex';
import {Component, type ReactElement, type ReactNode} from 'react';
import {Icon} from '../../../Icon/Icon';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/errorBoundary/TableRowBoundary.generated';
import {spacingVars} from '../../../theme/tokens.stylex';
import {devError, devWarn} from '../../../utils/devWarning';
import type {
  TableRowBoundaryProps,
  TableRowFallback,
} from '../../tableFallbacks';
import {cellRingStyle} from '../accessibility/gridCellRing.stylex';
import {tableRowErrorProps} from '../../../privateAttributes/tableRowError.stylex';

registerEnglishFallback(english);

const styles = stylex.create({
  // A block-level flex box, so the content does not sit on the text baseline
  // and the failed row keeps a text row's height.
  content: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
  },
});

function TableRowErrorDefault(): ReactElement {
  const t = useComponentTranslator();
  return (
    <span {...stylex.props(styles.content)}>
      <Icon icon="error" color="error" size="sm" />
      {t('@astryx.table.rowError')}
    </span>
  );
}

function TableRowErrorCaller({
  renderError,
  error,
  item,
}: {
  renderError: NonNullable<TableRowFallback['renderError']>;
  error: unknown;
  item: Record<string, unknown>;
}): ReactNode {
  return renderError(error, item);
}

interface TableRowErrorContentProps {
  fallback: TableRowFallback;
  error: unknown;
  item: Record<string, unknown>;
}

interface TableRowErrorContentState {
  failed: boolean;
  renderError: TableRowFallback['renderError'];
}

/**
 * The caller's error content, whatever it returns, or the default when the
 * caller gives none or its content throws.
 */
class TableRowErrorContent extends Component<
  TableRowErrorContentProps,
  TableRowErrorContentState
> {
  state: TableRowErrorContentState = {
    failed: false,
    renderError: this.props.fallback.renderError,
  };

  // A new renderError gets a fresh try, even after an earlier one threw.
  static getDerivedStateFromProps(
    props: TableRowErrorContentProps,
    state: TableRowErrorContentState,
  ): Partial<TableRowErrorContentState> | null {
    return props.fallback.renderError === state.renderError
      ? null
      : {failed: false, renderError: props.fallback.renderError};
  }

  static getDerivedStateFromError(): Partial<TableRowErrorContentState> {
    return {failed: true};
  }

  componentDidCatch(error: unknown): void {
    devWarn(
      'Table',
      `renderError threw, so the row shows the default error content: ${String(error)}`,
    );
  }

  render(): ReactNode {
    const {renderError} = this.props.fallback;
    return this.state.failed || renderError == null ? (
      <TableRowErrorDefault />
    ) : (
      <TableRowErrorCaller
        renderError={renderError}
        error={this.props.error}
        item={this.props.item}
      />
    );
  }
}

interface TableRowBoundaryState {
  error: {value: unknown} | null;
  item: Record<string, unknown>;
  columns: unknown;
}

/**
 * The error boundary inside a product row, around its cells. A failed row
 * shows one error cell across its columns and renders its cells again when
 * its item or the columns change.
 */
export class TableRowBoundary extends Component<
  TableRowBoundaryProps,
  TableRowBoundaryState
> {
  state: TableRowBoundaryState = {
    error: null,
    item: this.props.item,
    columns: this.props.columns,
  };

  static getDerivedStateFromError(
    error: unknown,
  ): Partial<TableRowBoundaryState> {
    return {error: {value: error}};
  }

  static getDerivedStateFromProps(
    props: TableRowBoundaryProps,
    state: TableRowBoundaryState,
  ): Partial<TableRowBoundaryState> | null {
    return props.item === state.item && props.columns === state.columns
      ? null
      : {error: null, item: props.item, columns: props.columns};
  }

  componentDidCatch(error: unknown): void {
    try {
      this.props.fallback.report(error, this.props.item);
    } catch (reporterError) {
      devError(
        'Table',
        'onError threw while reporting a failed row.',
        reporterError,
      );
    }
  }

  render(): ReactNode {
    const {error} = this.state;
    if (error == null) {
      return this.props.children;
    }
    const {CellComponent} = this.props;
    // One cell spans every mounted cell, spacers included, as a row gap does.
    // The mark lets the column window accept it. While columns window, it
    // carries the first column's position, as every mounted body cell does.
    return (
      <CellComponent
        colSpan={this.props.cellCount}
        xstyle={cellRingStyle(0, 1)}
        aria-colindex={this.props.hasColumnPosition ? 1 : undefined}
        {...tableRowErrorProps}>
        <TableRowErrorContent
          fallback={this.props.fallback}
          error={error.value}
          item={this.props.item}
        />
      </CellComponent>
    );
  }
}
