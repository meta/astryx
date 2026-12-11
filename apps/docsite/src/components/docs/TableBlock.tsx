// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {Text} from '@astryxdesign/core/Text';
import {
  Table,
  pixel,
  proportional,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {Card} from '@astryxdesign/core/Card';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Icon, getIconRegistry} from '@astryxdesign/core/Icon';
import type {IconName} from '@astryxdesign/core/Icon';
import {ContextSwatch} from '../tokens/ColorTokenTable';
import {renderInlineMarkdown} from './inlineMarkdown';
import {getReferenceColors, referenceSwatchRadius} from './referenceColors';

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

  return <Text>{renderInlineMarkdown(value)}</Text>;
}

function renderColorValues(
  colors: ReturnType<typeof getReferenceColors>,
  mode: 'light' | 'dark',
) {
  if (colors.length === 0) {
    return <Text color="secondary">—</Text>;
  }
  return (
    <VStack gap={2}>
      {colors.map(color => (
        <HStack gap={2} vAlign="center" key={color.name}>
          <ContextSwatch
            value={color[mode]}
            surface={mode}
            radius={referenceSwatchRadius}
          />
          <Text type="code" color="secondary">
            {color[mode]}
          </Text>
        </HStack>
      ))}
    </VStack>
  );
}

export function TableBlock({
  headers,
  rows,
  showColorSwatches,
}: {
  headers: string[];
  rows: string[][];
  showColorSwatches?: boolean;
}) {
  const data = rows.map((row, i) => {
    const obj: Record<string, unknown> = {_idx: i};
    headers.forEach((h, j) => {
      obj[h] = row[j] ?? '';
    });
    return obj;
  });

  const isAppearanceTable = showColorSwatches && headers.includes('Appearance');
  const isChartTypographyTable =
    headers.length === 3 &&
    headers[0] === 'Chart text' &&
    headers[1] === 'Typography' &&
    headers[2] === 'Color';
  const wideColumn = isAppearanceTable
    ? 'Appearance'
    : isChartTypographyTable
      ? 'Typography'
      : undefined;
  const columns: TableColumn<Record<string, unknown>>[] = headers.map(h => ({
    key: h,
    header: h,
    // Every column gets an explicit width so it has a min-width floor. Without
    // one, text-heavy columns squish to near-zero and character-wrap on narrow
    // viewports; with a floor, the table's horizontal scroll wrapper takes over
    // on mobile instead. The `Name` column is a fixed reference column.
    width: h === 'Name' ? pixel(220) : proportional(h === wideColumn ? 2 : 1),
    renderCell: item => {
      const value = (item[h] as string) ?? '';
      const content =
        isAppearanceTable && h === 'Appearance'
          ? value
              .replace(
                /`[^`]+ docs visualization\/references\/chart-typography-tokens`/g,
                '[Typography](#typography)',
              )
              .replace(
                /`[^`]+ docs visualization\/references\/chart-reference-colors`/g,
                '[Reference colors](#reference)',
              )
          : value;
      return renderCellContent(content, h);
    },
  }));

  if (showColorSwatches && !isAppearanceTable) {
    const colorsByRow = rows.map(getReferenceColors);
    if (colorsByRow.some(colors => colors.length > 0)) {
      for (const mode of ['light', 'dark'] as const) {
        columns.push({
          key: `__${mode}_colors`,
          header: mode === 'light' ? 'Light mode' : 'Dark mode',
          width: pixel(144),
          renderCell: item =>
            renderColorValues(colorsByRow[Number(item._idx)] ?? [], mode),
        });
      }
    }
  }

  return (
    <Card xstyle={styles.tableCard}>
      <Table
        data={data}
        columns={columns}
        density="spacious"
        dividers="rows"
        hasHover
      />
    </Card>
  );
}
