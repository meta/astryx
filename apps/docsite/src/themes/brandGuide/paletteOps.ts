// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme, type TokenValue} from '@astryxdesign/core/theme';
import {guideBase} from './base';

export const opsTokens = {
  '--color-background-body': ['#F2F5F8', '#090D12'],
  '--color-background-surface': ['#FFFFFF', '#0F151D'],
  '--color-background-card': ['#FFFFFF', '#131B24'],
  '--color-background-muted': ['#E7EDF3', '#1B2531'],
  '--color-text-primary': ['#0D1821', '#E6EDF3'],
  '--color-text-secondary': ['#4A5C6A', '#8B9EB0'],
  '--color-accent': ['#0F766E', '#2DD4BF'],
  '--color-on-accent': ['#FFFFFF', '#042F2E'],
  '--color-border': ['#CBD5E1', '#273545'],
  '--color-border-emphasized': ['#94A3B8', '#3B4F66'],
} satisfies Record<string, TokenValue>;

export const paletteOps = defineTheme({
  name: 'palette-ops',
  extends: guideBase,
  tokens: opsTokens,
});
