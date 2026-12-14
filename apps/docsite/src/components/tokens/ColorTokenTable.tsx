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
 * The mode column width steps at fixed breakpoints. Each step's table fits
 * beside the token column's 110px minimum with room for a classic scrollbar,
 * so the table does not scroll sideways above the phone layout. The docs
 * layout adds an outline beside the page above 1024px (DocPageLayout), so the
 * table gets narrower there and widens again on a larger screen. A wider
 * column lets a long var() value take fewer lines. CSS picks the width, so
 * the server render already fits the reader's screen.
 */
const styles = stylex.create({
  modeColumns: {
    '--docs-color-mode-column': {
      default: '160px',
      '@media (max-width: 768px)': '68px',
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
  // A phone shows the short header. The full one, which names the values'
  // source, stays for assistive technology, hidden as VisuallyHidden hides.
  fullHeader: {
    position: {default: null, '@media (max-width: 768px)': 'absolute'},
    width: {default: null, '@media (max-width: 768px)': 1},
    height: {default: null, '@media (max-width: 768px)': 1},
    margin: {default: null, '@media (max-width: 768px)': -1},
    padding: {default: null, '@media (max-width: 768px)': 0},
    overflow: {default: null, '@media (max-width: 768px)': 'hidden'},
    clip: {default: null, '@media (max-width: 768px)': 'rect(0, 0, 0, 0)'},
    whiteSpace: {default: null, '@media (max-width: 768px)': 'nowrap'},
    borderStyle: {default: null, '@media (max-width: 768px)': 'none'},
    insetBlockStart: {default: null, '@media (max-width: 768px)': 0},
    insetInlineStart: {default: null, '@media (max-width: 768px)': 0},
  },
  phoneHeader: {
    display: {default: 'none', '@media (max-width: 768px)': 'inline'},
  },
});

/** The narrowest mode column, which sets the table's minimum width. */
const PHONE_MODE_COLUMN = 68;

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

/** The mode column headers a phone shows. */
const PHONE_HEADERS = {light: 'Light', dark: 'Dark'} as const;

/**
 * A mode column's header: the full header, and on a phone a short one that
 * fits the swatch-only column. Assistive technology reads the full header.
 */
function ModeHeader({full, short}: {full: string; short: string}) {
  return (
    <>
      <span {...stylex.props(styles.fullHeader)}>{full}</span>
      <span aria-hidden="true" {...stylex.props(styles.phoneHeader)}>
        {short}
      </span>
    </>
  );
}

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
            header: (
              <ModeHeader
                full={SOURCE_HEADERS[source][mode]}
                short={PHONE_HEADERS[mode]}
              />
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

/** The data visualization color tokens, with Core's default values. */
export function DataColorTokenTable({theme}: TokenTableProps) {
  return <ColorTokenTable theme={theme} prefix="--color-data-" source="core" />;
}
