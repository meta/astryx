// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {HStack} from '@astryxdesign/core/Layout';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import {useTheme} from '@astryxdesign/core/theme';
import type {TokenTableProps} from './types';
import {
  coreTokenForMode,
  useResolveTokenForMode,
  hasDualMode,
  getTokensByPrefix,
} from './helpers';
import {ColorValueText, ContextSwatch, Swatch} from './ColorSwatch';
import {
  ModeHeader,
  PHONE_HEADERS,
  PHONE_MODE_COLUMN,
  modeColumnWidths,
} from './modeColumns';

const MODES = ['light', 'dark'] as const;

// Match the Styling tables' compact desktop columns. Keep room for token
// names on phones without changing either swatch's size.
const styles = stylex.create({
  modeColumns: {
    '--docs-color-mode-column': {
      default: '144px',
      '@media (max-width: 768px)': '68px',
    },
  },
  // A phone shows only the swatch, so the token name keeps its room.
  value: {
    display: {default: null, '@media (max-width: 768px)': 'none'},
    minWidth: 0,
    overflowWrap: 'anywhere',
  },
});

const modeColumnWidthsPlugin = modeColumnWidths<Record<string, unknown>>(
  key => key === 'light' || key === 'dark',
  styles.modeColumns,
);

// The Neutral source is named above the table instead of in each header.
const CORE_HEADERS = {
  light: 'Core default (light)',
  dark: 'Core default (dark)',
};

function ModeValue({value, mode}: {value: string; mode: 'light' | 'dark'}) {
  return (
    <HStack gap={2} vAlign="center">
      <ContextSwatch value={value} surface={mode} />
      <ColorValueText xstyle={styles.value}>{value}</ColorValueText>
    </HStack>
  );
}

export function ColorTokenTable({
  theme,
  prefix = '--color-',
  source = 'theme',
}: TokenTableProps & {prefix?: string; source?: 'theme' | 'core'}) {
  const tableTheme = useTheme();
  const tokens = getTokensByPrefix(tableTheme, prefix);
  const isDual = hasDualMode(theme);
  const resolveInTheme = useResolveTokenForMode();
  const resolveForMode = source === 'core' ? coreTokenForMode : resolveInTheme;

  const data = tokens.map(name => ({
    tokenName: name,
    light: resolveForMode(name, 'light'),
    dark: resolveForMode(name, 'dark'),
  }));

  if (isDual) {
    return (
      <Table
        data={data as Record<string, unknown>[]}
        plugins={{modeColumnWidths: modeColumnWidthsPlugin}}
        columns={[
          {
            key: 'tokenName',
            header: 'Token',
            width: proportional(1, {minWidth: 110}),
          },
          ...MODES.map(mode => ({
            key: mode,
            header:
              source === 'core' ? (
                <ModeHeader
                  full={CORE_HEADERS[mode]}
                  short={PHONE_HEADERS[mode]}
                />
              ) : (
                PHONE_HEADERS[mode]
              ),
            width: pixel(PHONE_MODE_COLUMN),
            renderCell: (item: Record<string, unknown>) => (
              <ModeValue value={item[mode] as string} mode={mode} />
            ),
          })),
        ]}
        density="spacious"
        dividers="rows"
      />
    );
  }

  return (
    <Table
      data={data as Record<string, unknown>[]}
      columns={[
        {key: 'tokenName', header: 'Token', width: pixel(260)},
        {
          key: 'light',
          header: 'Value',
          renderCell: (item: Record<string, unknown>) => (
            <HStack gap={2} vAlign="center">
              <Swatch value={item.light as string} />
              <ColorValueText xstyle={styles.value}>
                {item.light as string}
              </ColorValueText>
            </HStack>
          ),
        },
      ]}
      density="spacious"
      dividers="rows"
    />
  );
}

/** The data visualization color tokens as resolved by the surrounding Neutral theme. */
export function DataColorTokenTable({theme}: TokenTableProps) {
  return <ColorTokenTable theme={theme} prefix="--color-data-" />;
}
