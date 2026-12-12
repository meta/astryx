// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {HStack} from '@astryxdesign/core/Layout';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import {useMediaQuery} from '@astryxdesign/core/hooks';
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
 * Where a table's values come from, and the mode column headers that say so.
 * The token pages draw the tables inside the neutral theme.
 */
const SOURCE_HEADERS = {
  theme: {light: 'Neutral theme (light)', dark: 'Neutral theme (dark)'},
  core: {light: 'Core default (light)', dark: 'Core default (dark)'},
} as const;

function ModeValue({
  value,
  mode,
  showValue,
}: {
  value: string;
  mode: 'light' | 'dark';
  showValue: boolean;
}) {
  return (
    <HStack gap={2} vAlign="center">
      <ContextSwatch value={value} surface={mode} />
      {showValue && <ColorValueText>{value}</ColorValueText>}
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
  const isMobile = useMediaQuery('(max-width: 768px)');

  const data = tokens.map(name => ({
    tokenName: name,
    light: resolveForMode(name, 'light'),
    dark: resolveForMode(name, 'dark'),
  }));

  if (isDual) {
    return (
      <Table
        data={data as Record<string, unknown>[]}
        columns={[
          {
            key: 'tokenName',
            header: 'Token',
            width: proportional(1, {minWidth: 110}),
          },
          ...MODES.map(mode => ({
            key: mode,
            header: SOURCE_HEADERS[source][mode],
            width: pixel(isMobile ? 112 : 232),
            renderCell: (item: Record<string, unknown>) => (
              <ModeValue
                value={item[mode] as string}
                mode={mode}
                showValue={!isMobile}
              />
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
              {!isMobile && (
                <ColorValueText>{item.light as string}</ColorValueText>
              )}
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
