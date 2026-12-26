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

import {use, useId, type ReactNode} from 'react';
import {VisuallyHidden} from '../../../VisuallyHidden/VisuallyHidden';
import type {TablePlugin} from '../../types';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../../../i18n/useComponentTranslator';
import english from '../../../i18n/generated-english/Table/plugins/selection/useTableSingleSelection.generated';
import {SelectionRadio} from './SelectionRadio';
import {createSharedContext} from '../../../utils/sharedContext';
import {
  SELECTION_CONTROLS,
  useTableSelection,
  type SelectionCellControlProps,
  type SelectionControls,
  type UseTableSelectionConfig,
  type UseTableSelectionConfigWithControls,
} from './useTableSelection';

registerEnglishFallback(english);

/**
 * The useTableSelection config with its select-all callbacks optional, since
 * single selection never calls them, and without `selectionMode`, which this
 * hook does not read. The `selectionConfig` useTableSelectionState returns
 * fits it as it is.
 */
export type UseTableSingleSelectionConfig<T extends Record<string, unknown>> =
  Omit<
    UseTableSelectionConfig<T>,
    'onSelectAll' | 'getIsAllSelected' | 'getIsIndeterminate' | 'selectionMode'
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

const RadioGroupContext = createSharedContext(
  'TableSelectionRadioGroup',
  1,
  '',
);
RadioGroupContext.displayName = 'TableSelectionRadioGroup';

function RadioGroup({children}: {children: ReactNode}) {
  const groupName = useId();
  return <RadioGroupContext value={groupName}>{children}</RadioGroupContext>;
}

function RadioCell({
  label,
  isSelected,
  isDisabled,
  select,
}: SelectionCellControlProps) {
  const groupName = use(RadioGroupContext);
  return (
    <SelectionRadio
      name={groupName}
      label={label}
      isChecked={isSelected}
      isDisabled={isDisabled}
      onChoose={() => select(true)}
    />
  );
}

const RADIO_CONTROLS: SelectionControls = {
  header: <SingleSelectionHeader />,
  Cell: RadioCell,
  Scope: RadioGroup,
};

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
  const selectionConfig: UseTableSelectionConfigWithControls<T> = {
    ...config,
    onSelectAll: ignoreSelectAll,
    getIsAllSelected: isNeverAllSelected,
    [SELECTION_CONTROLS]: RADIO_CONTROLS,
  };
  return useTableSelection(selectionConfig);
}
