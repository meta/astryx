// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {HStack} from '@astryxdesign/core/Layout';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import type {TokenTableProps} from './types';
import {
  useResolveTokenForMode,
  hasDualMode,
  getTokensByPrefix,
} from './helpers';
import {ColorValueText, ContextSwatch, Swatch} from './ColorSwatch';

const MODE_COLUMNS = [
  {mode: 'light', header: 'Light mode'},
  {mode: 'dark', header: 'Dark mode'},
] as const;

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

export function ColorTokenTable({theme}: TokenTableProps) {
  const tokens = getTokensByPrefix(theme, '--color-');
  const isDual = hasDualMode(theme);
  const resolveForMode = useResolveTokenForMode();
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
          ...MODE_COLUMNS.map(({mode, header}) => ({
            key: mode,
            header,
            width: pixel(isMobile ? 112 : 168),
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
