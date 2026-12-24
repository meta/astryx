// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file IconNextShowcase.tsx
 * @input IconNext with the starter topoicon glyphs
 * @output One glyph row at three weights and in each variant
 * @position Canary Lab showcase shared by CLI discovery, docsite, and Storybook
 */

import {IconNext, topoiconStarterGlyphs} from '@astryxdesign/lab';
import {HStack, VStack} from '@astryxdesign/core/Layout';

const NAMES = [
  'bell',
  'house',
  'search',
  'settings',
  'mail',
  'heart',
  'calendar',
  'camera',
];
const ROWS = [
  {weight: 300, variant: 'outline'},
  {weight: 500, variant: 'outline'},
  {weight: 700, variant: 'outline'},
  {weight: 500, variant: 'filled'},
  {weight: 500, variant: 'duotone'},
] as const;

export default function IconNextShowcase() {
  return (
    <VStack gap={4}>
      {ROWS.map(({weight, variant}) => (
        <HStack key={`${variant}-${weight}`} gap={4}>
          {NAMES.map(name => {
            const glyph = topoiconStarterGlyphs[name];
            return glyph === undefined ? null : (
              <IconNext
                key={name}
                icon={glyph}
                weight={weight}
                variant={variant}
                size="lg"
              />
            );
          })}
        </HStack>
      ))}
    </VStack>
  );
}
