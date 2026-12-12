// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {HStack} from '@astryxdesign/core/Layout';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TablePlugin} from '@astryxdesign/core/Table';
import type {TokenTableProps} from './types';
import {
  coreTokenForMode,
  useResolveTokenForMode,
  hasDualMode,
  getTokensByPrefix,
} from './helpers';
import {ColorValueText, ContextSwatch, Swatch} from './ColorSwatch';

const MODES = ['light', 'dark'] as const;

/**
 * The widest mode columns that let the table fit beside the token column's
 * minimum, so it never scrolls sideways above the phone layout. The docs
 * layout adds an outline beside the page above 1024px (DocPageLayout), so the
 * table gets narrower there and widens again on a larger screen. A wider
 * column lets a long var() value take fewer lines. CSS picks the width, so
 * the server render already fits the reader's screen.
 */
const styles = stylex.create({
  modeColumns: {
    '--docs-color-mode-column': {
      default: '160px',
      '@media (max-width: 768px)': '112px',
      '@media (min-width: 860px) and (max-width: 899px)': '212px',
      '@media (min-width: 900px) and (max-width: 1024px)': '232px',
      '@media (min-width: 1125px) and (max-width: 1164px)': '212px',
      '@media (min-width: 1165px)': '232px',
    },
  },
  // A phone shows only the swatch, so the token name keeps its room.
  value: {
    display: {default: null, '@media (max-width: 768px)': 'none'},
  },
});

/** The narrowest mode column, which sets the table's minimum width. */
const PHONE_MODE_COLUMN = 112;

const modeColumnWidths: TablePlugin<Record<string, unknown>> = {
  transformTable: props => ({
    ...props,
    xstyle: [...props.xstyle, styles.modeColumns],
  }),
  transformHeaderCell: (props, column) =>
    column.key === 'light' || column.key === 'dark'
      ? {
          ...props,
          htmlProps: {
            ...props.htmlProps,
            style: {
              ...props.htmlProps.style,
              width: 'var(--docs-color-mode-column)',
              minWidth: 'var(--docs-color-mode-column)',
            },
          },
        }
      : props,
};

/**
 * Where a table's values come from, and the mode column headers that say so.
 * The token pages draw the tables inside the neutral theme.
 */
const SOURCE_HEADERS = {
  theme: {light: 'Neutral theme (light)', dark: 'Neutral theme (dark)'},
  core: {light: 'Core default (light)', dark: 'Core default (dark)'},
} as const;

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
  const tokens = getTokensByPrefix(theme, prefix);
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
        plugins={{modeColumnWidths}}
        columns={[
          {
            key: 'tokenName',
            header: 'Token',
            width: proportional(1, {minWidth: 110}),
          },
          ...MODES.map(mode => ({
            key: mode,
            header: SOURCE_HEADERS[source][mode],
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

/** The data visualization color tokens, with Core's default values. */
export function DataColorTokenTable({theme}: TokenTableProps) {
  return <ColorTokenTable theme={theme} prefix="--color-data-" source="core" />;
}
