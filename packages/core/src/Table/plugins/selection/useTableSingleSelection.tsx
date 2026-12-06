// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useTableSingleSelection.tsx
 * @input The shared selection plugin, SelectionRadio, VisuallyHidden
 * @output Exports useTableSingleSelection and UseTableSingleSelectionConfig
 * @position Selection plugin for one chosen row; its own import, so a table
 *   with checkboxes loads none of its code
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Table/useTableSingleSelection.doc.mjs
 * - /packages/core/src/Table/index.ts (exports)
 */

import {useId, useMemo} from 'react';
import {VisuallyHidden} from '../../../VisuallyHidden/VisuallyHidden';
import type {TablePlugin} from '../../types';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/selection/useTableSingleSelection.generated';
import {SelectionRadio} from './SelectionRadio';
import {
  useSelectionPlugin,
  type SelectionCellControlProps,
  type SelectionControls,
  type UseTableSelectionConfig,
} from './useTableSelection';

registerEnglishFallback(english);

/**
 * The useTableSelection config without its select-all callbacks, which single
 * selection never calls. The `selectionConfig` useTableSelectionState returns
 * fits it as it is.
 */
export type UseTableSingleSelectionConfig<T extends Record<string, unknown>> =
  Omit<
    UseTableSelectionConfig<T>,
    'onSelectAll' | 'getIsAllSelected' | 'getIsIndeterminate'
  > &
    Partial<
      Pick<
        UseTableSelectionConfig<T>,
        'onSelectAll' | 'getIsAllSelected' | 'getIsIndeterminate'
      >
    >;

/** Names the radio column: single selection has no select-all control. */
function SingleSelectionHeader() {
  const t = useComponentTranslator();
  return (
    <VisuallyHidden>
      {t('@astryx.table.selection.selectionColumn')}
    </VisuallyHidden>
  );
}

function RadioCell({
  groupName,
  label,
  isSelected,
  isDisabled,
  select,
}: SelectionCellControlProps) {
  return (
    <SelectionRadio
      name={groupName ?? ''}
      label={label}
      isChecked={isSelected}
      isDisabled={isDisabled}
      onChoose={() => select(true)}
    />
  );
}

const ignoreSelectAll = () => {};
const isNeverAllSelected = () => false;

/**
 * Returns a TablePlugin that lets a person choose one row: a radio in each
 * selectable row, one radio group per Table, and no select-all control.
 *
 * @example
 * ```
 * const {selectionConfig} = useTableSelectionState({...state, selectionMode: 'single'});
 * const selection = useTableSingleSelection({...selectionConfig, getRowLabel: plan => plan.name});
 * <Table aria-label="Plans" data={plans} columns={columns} idKey="id" plugins={{selection}} />
 * ```
 */
export function useTableSingleSelection<T extends Record<string, unknown>>(
  config: UseTableSingleSelectionConfig<T>,
): TablePlugin<T> {
  const groupName = useId();
  const controls = useMemo(
    (): SelectionControls => ({
      header: <SingleSelectionHeader />,
      Cell: RadioCell,
      groupName,
    }),
    [groupName],
  );
  return useSelectionPlugin(
    {
      ...config,
      onSelectAll: config.onSelectAll ?? ignoreSelectAll,
      getIsAllSelected: config.getIsAllSelected ?? isNeverAllSelected,
    },
    controls,
  );
}
