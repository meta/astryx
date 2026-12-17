// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {Text} from '@astryxdesign/core/Text';
import {
  DEFAULT_MIN_COLUMN_WIDTH,
  Table,
  pixel,
  proportional,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {Card} from '@astryxdesign/core/Card';
import {HStack} from '@astryxdesign/core/Layout';
import {Icon, getIconRegistry} from '@astryxdesign/core/Icon';
import type {IconName} from '@astryxdesign/core/Icon';
import {renderTableCellMarkdown} from './inlineMarkdown';
import {findTableModes} from './tableModes';
import {tableModePlugin} from './tableModePlugin';
import {tableColumnFloor} from './tableColumnFloors';

const styles = stylex.create({
  tableCard: {maxWidth: 'var(--docs-table-max-width)'},
  iconNameCell: {minWidth: 0},
  iconNameText: {minWidth: 0},
});

const semanticIconNames = new Set<IconName>(
  Object.keys(getIconRegistry()) as IconName[],
);

function isIconName(value: string): value is IconName {
  return semanticIconNames.has(value as IconName);
}

function renderCellContent(value: string, header: string) {
  if (header === 'Name' && isIconName(value)) {
    return (
      <HStack gap={2} align="center" xstyle={styles.iconNameCell}>
        <Icon icon={value} size="sm" color="secondary" />
        <Text type="code" maxLines={1} xstyle={styles.iconNameText}>
          {value}
        </Text>
      </HStack>
    );
  }

  return <Text>{renderTableCellMarkdown(value)}</Text>;
}

// A share in proportion to the floor makes the table's minimum width the
// sum of the floors.
function columnWidth(header: string, cells: string[]) {
  const floor = tableColumnFloor(header, cells);
  return proportional(floor / DEFAULT_MIN_COLUMN_WIDTH, {minWidth: floor});
}

export function TableBlock({
  headers,
  rows,
}: {
  headers: string[];
  rows: string[][];
}) {
  const data = rows.map((row, i) => {
    const obj: Record<string, unknown> = {_idx: i};
    headers.forEach((h, j) => {
      obj[h] = row[j] ?? '';
    });
    return obj;
  });

  const columns: TableColumn<Record<string, unknown>>[] = headers.map(h => ({
    key: h,
    // A header cell can hold a swatch tag, as a body cell can.
    header: h.includes('{@') ? <>{renderTableCellMarkdown(h)}</> : h,
    // Every column gets an explicit width so it has a min-width floor. Without
    // one, text-heavy columns squish to near-zero and character-wrap on narrow
    // viewports; with a floor, the table's horizontal scroll wrapper takes over
    // on mobile instead. The floor holds the column's widest word or code
    // segment. The `Name` column is a fixed reference column.
    width:
      h === 'Name'
        ? pixel(220)
        : columnWidth(
            h,
            data.map(item => (item[h] as string) ?? ''),
          ),
    renderCell: (item: Record<string, unknown>) =>
      renderCellContent((item[h] as string) ?? '', h),
  }));

  const modes = findTableModes(headers, rows);

  return (
    <Card xstyle={styles.tableCard}>
      <Table
        data={data}
        columns={columns}
        plugins={
          modes == null
            ? undefined
            : {modeColumns: tableModePlugin(columns, modes)}
        }
        density="spacious"
        dividers="rows"
        hasHover
      />
    </Card>
  );
}
