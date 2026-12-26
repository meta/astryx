// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {Text} from '@astryxdesign/core/Text';
import {
  DEFAULT_MIN_COLUMN_WIDTH,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import {Card} from '@astryxdesign/core/Card';
import {HStack} from '@astryxdesign/core/Layout';
import {Icon, getIconRegistry} from '@astryxdesign/core/Icon';
import type {IconName} from '@astryxdesign/core/Icon';
import {ModeHeader, PHONE_HEADERS} from '../tokens/modeColumns';
import {
  renderInlineMarkdown,
  renderRichTableCellMarkdown,
  renderTableCellMarkdown,
} from './inlineMarkdown';
import {findTableModes} from './tableModes';
import {modeColumnStyles, modeOf, tableModePlugin} from './tableModePlugin';

/** The narrowest the `Name` reference column gets. */
const NAME_COLUMN = 220;

const styles = stylex.create({
  tableCard: {maxWidth: 'var(--docs-table-max-width)'},
  nameColumn: {width: NAME_COLUMN, minWidth: NAME_COLUMN},
  iconNameCell: {minWidth: 0},
  iconNameText: {minWidth: 0},
});

const semanticIconNames = new Set<IconName>(
  Object.keys(getIconRegistry()) as IconName[],
);

function isIconName(value: string): value is IconName {
  return semanticIconNames.has(value as IconName);
}

function renderCellContent(
  value: string,
  header: string,
  isMode: boolean,
  rich: boolean,
) {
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

  return (
    <Text>
      {isMode
        ? renderInlineMarkdown(value, modeColumnStyles.wrappingTag)
        : rich
          ? renderRichTableCellMarkdown(value)
          : renderTableCellMarkdown(value)}
    </Text>
  );
}

/**
 * A doc table is a children-mode Table, so each column takes its width from
 * its content: no word or code piece is narrower than its column. A table
 * wider than its frame scrolls sideways in it.
 */
export function TableBlock({
  headers,
  rows,
  rich = false,
}: {
  headers: string[];
  rows: string[][];
  rich?: boolean;
}) {
  const modes = findTableModes(headers, rows);
  const otherColumns = headers.reduce(
    (sum, header, index) =>
      modeOf(modes, index) != null
        ? sum
        : sum + (header === 'Name' ? NAME_COLUMN : DEFAULT_MIN_COLUMN_WIDTH),
    0,
  );

  return (
    <Card xstyle={styles.tableCard}>
      <Table
        plugins={
          modes == null
            ? undefined
            : {modeColumns: tableModePlugin(otherColumns)}
        }
        density="spacious"
        dividers="rows"
        hasHover>
        <TableHeader>
          <TableRow isHeaderRow>
            {headers.map((header, index) => {
              const mode = modeOf(modes, index);
              // A header cell can hold a swatch tag, as a body cell can.
              const label = header.includes('{@')
                ? renderTableCellMarkdown(header)
                : header;
              return (
                <TableHeaderCell
                  key={index}
                  scope="col"
                  xstyle={[
                    header === 'Name' && styles.nameColumn,
                    mode != null && modeColumnStyles.header,
                  ]}>
                  {mode == null ? (
                    label
                  ) : (
                    <ModeHeader full={label} short={PHONE_HEADERS[mode]} />
                  )}
                </TableHeaderCell>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {headers.map((header, index) => (
                <TableCell key={index}>
                  {renderCellContent(
                    row[index] ?? '',
                    header,
                    modeOf(modes, index) != null,
                    rich,
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
