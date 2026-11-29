// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TableColumnSettingsMenu.tsx
 * @input The return value of Core's useTableColumnSettingsState
 * @output TableColumnSettingsMenu, a menu that shows and hides Table columns,
 *   and its props
 * @position Lab control for Core's headless column settings. It writes the
 *   active keys through the state; the Table plugin stays unchanged
 */

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuDivider,
  DropdownMenuGroup,
  DropdownMenuItem,
  type DropdownMenuProps,
} from '@astryxdesign/core/DropdownMenu';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {useTranslator} from '@astryxdesign/core/i18n';
import type {
  ColumnSettingsOption,
  UseTableColumnSettingsStateReturn,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';

export interface TableColumnSettingsMenuProps<
  TColumnKey extends string = string,
> {
  /**
   * The return value of `useTableColumnSettingsState`. The menu reads the
   * columns, their labels and groups from it, and writes the active keys
   * through it, so the Table plugin that reads the same state stays in step.
   */
  state: UseTableColumnSettingsStateReturn<TColumnKey>;
  /** Label of the trigger button. @default 'Columns', localized */
  label?: string;
  /** Label of the action that shows every column. @default 'Show all', localized */
  showAllLabel?: string;
  /**
   * Label of the action that hides every column that can hide.
   * @default 'Hide all', localized
   */
  hideAllLabel?: string;
  /** Placement of the menu relative to the trigger. @default 'below' */
  placement?: DropdownMenuProps['placement'];
  /** Alignment of the menu along its placement. @default 'start' */
  alignment?: DropdownMenuProps['alignment'];
  /**
   * Maximum height of the menu in pixels. Without it, the menu uses the
   * height cap of DropdownMenu and scrolls a long column list.
   */
  menuMaxHeight?: number;
}

/**
 * Adds `key` to the active keys next to the columns around it in the column
 * order. The order the person already set stays the same.
 */
function withColumnShown<TColumnKey extends string>(
  activeKeys: ReadonlyArray<TColumnKey>,
  key: TColumnKey,
  columnIndex: ReadonlyMap<TColumnKey, number>,
): TColumnKey[] {
  if (activeKeys.includes(key)) {
    return [...activeKeys];
  }
  const target = columnIndex.get(key) ?? Number.POSITIVE_INFINITY;
  let afterPosition = -1;
  let afterIndex = Number.NEGATIVE_INFINITY;
  let beforePosition = -1;
  let beforeIndex = Number.POSITIVE_INFINITY;
  activeKeys.forEach((activeKey, position) => {
    const index = columnIndex.get(activeKey);
    if (index == null) {
      return;
    }
    if (index < target && index > afterIndex) {
      afterIndex = index;
      afterPosition = position;
    }
    if (index > target && index < beforeIndex) {
      beforeIndex = index;
      beforePosition = position;
    }
  });
  const next = [...activeKeys];
  if (afterPosition >= 0) {
    next.splice(afterPosition + 1, 0, key);
  } else if (beforePosition >= 0) {
    next.splice(beforePosition, 0, key);
  } else {
    next.push(key);
  }
  return next;
}

/**
 * A menu that shows and hides the columns of a Table. Pair it with
 * `useTableColumnSettingsState` and `useTableColumnSettings`. Put it where
 * the product's toolbar needs it, and keep the active keys where the product
 * keeps its state.
 *
 * @example
 * ```
 * const state = useTableColumnSettingsState({
 *   columns,
 *   activeColumnKeys,
 *   onChangeActiveColumnKeys: setActiveColumnKeys,
 * });
 * const columnSettings = useTableColumnSettings(state.columnSettingsConfig);
 *
 * <TableColumnSettingsMenu state={state} />
 * <Table data={data} columns={allColumns} plugins={{columnSettings}} />
 * ```
 */
export function TableColumnSettingsMenu<TColumnKey extends string = string>({
  state,
  label,
  showAllLabel,
  hideAllLabel,
  placement,
  alignment,
  menuMaxHeight,
}: TableColumnSettingsMenuProps<TColumnKey>) {
  const t = useTranslator();
  const announce = useAnnounce({hasReplace: true});
  const shownCountText = (shown: number, total: number) =>
    t('@astryx.table.columnSettings.shownCount', {shown, total});
  const {columns} = state.columnSettingsConfig;
  const columnIndex = new Map(columns.map((column, i) => [column.key, i]));
  // An always-visible column counts as shown even when the active keys leave
  // it out, and every write includes it. The Table shows it from the first
  // write, because its plugin reads the keys as they are.
  const activeKeys = columns
    .filter(column => !state.isColumnToggleable(column.key))
    .reduce<ReadonlyArray<TColumnKey>>(
      (keys, column) => withColumnShown(keys, column.key, columnIndex),
      state.activeColumnKeys,
    );
  const activeSet = new Set(activeKeys);
  const shownCount = columns.filter(column => activeSet.has(column.key)).length;
  const totalCount = columns.length;

  const writeKeys = (next: ReadonlyArray<TColumnKey>) => {
    state.setActiveColumnKeys([...next]);
  };
  const countShown = (keys: ReadonlyArray<TColumnKey>) =>
    keys.filter(key => columnIndex.has(key)).length;

  const showAllKeys = columns.reduce<ReadonlyArray<TColumnKey>>(
    (keys, column) => withColumnShown(keys, column.key, columnIndex),
    activeKeys,
  );
  const hideAllKeys = (() => {
    const kept = activeKeys.filter(
      key => !columnIndex.has(key) || !state.isColumnToggleable(key),
    );
    if (countShown(kept) > 0) {
      return kept;
    }
    const firstShown = activeKeys.find(key => columnIndex.has(key));
    return firstShown == null
      ? kept
      : activeKeys.filter(key => key === firstShown || !columnIndex.has(key));
  })();
  const canShowAll = shownCount < totalCount;
  const canHideAll = countShown(hideAllKeys) < shownCount;

  const renderColumn = (column: ColumnSettingsOption<TColumnKey>) => {
    const isActive = activeSet.has(column.key);
    const isAlwaysVisible = !state.isColumnToggleable(column.key);
    const isLastShown = isActive && shownCount === 1;
    return (
      <DropdownMenuCheckboxItem
        key={column.key}
        label={column.label}
        value={isActive}
        isDisabled={isAlwaysVisible || isLastShown}
        description={
          isAlwaysVisible
            ? t('@astryx.table.columnSettings.alwaysShown')
            : isLastShown
              ? t('@astryx.table.columnSettings.lastColumn')
              : undefined
        }
        onChange={isChecked => {
          writeKeys(
            isChecked
              ? withColumnShown(activeKeys, column.key, columnIndex)
              : activeKeys.filter(key => key !== column.key),
          );
        }}
      />
    );
  };

  const sections = new Map<
    string | undefined,
    ColumnSettingsOption<TColumnKey>[]
  >();
  for (const column of columns) {
    const section = sections.get(column.group);
    if (section == null) {
      sections.set(column.group, [column]);
    } else {
      section.push(column);
    }
  }

  return (
    <DropdownMenu
      button={{label: label ?? t('@astryx.table.columnSettings.menuLabel')}}
      placement={placement}
      alignment={alignment}
      menuMaxHeight={menuMaxHeight}
      header={
        <Text type="supporting" color="secondary">
          {shownCountText(shownCount, totalCount)}
        </Text>
      }>
      {Array.from(sections, ([group, sectionColumns]) =>
        group == null ? (
          sectionColumns.map(renderColumn)
        ) : (
          <DropdownMenuGroup key={group} title={group}>
            {sectionColumns.map(renderColumn)}
          </DropdownMenuGroup>
        ),
      )}
      <DropdownMenuDivider />
      <DropdownMenuItem
        label={showAllLabel ?? t('@astryx.table.columnSettings.showAll')}
        hasCloseOnSelect={false}
        isDisabled={!canShowAll}
        onClick={() => {
          writeKeys(showAllKeys);
          announce(shownCountText(countShown(showAllKeys), totalCount));
        }}
      />
      <DropdownMenuItem
        label={hideAllLabel ?? t('@astryx.table.columnSettings.hideAll')}
        hasCloseOnSelect={false}
        isDisabled={!canHideAll}
        onClick={() => {
          writeKeys(hideAllKeys);
          announce(shownCountText(countShown(hideAllKeys), totalCount));
        }}
      />
    </DropdownMenu>
  );
}
