// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme, type TokenValue} from '@astryxdesign/core/theme';
import {guideBase} from './base';

export const editorialTokens = {
  '--color-background-body': ['#F4F0E6', '#0E0E0D'],
  '--color-background-surface': ['#FAF8F3', '#161513'],
  '--color-background-card': ['#FAF8F3', '#161513'],
  '--color-background-muted': ['#EDE8DB', '#21201D'],
  '--color-text-primary': ['#111110', '#F5F2EB'],
  '--color-text-secondary': ['#4A4740', '#B5B0A4'],
  '--color-accent': ['#111110', '#F5F2EB'],
  '--color-on-accent': ['#FAF8F3', '#111110'],
  '--color-border': ['#1C1B18', '#4F4C44'],
  '--color-border-emphasized': ['#111110', '#8A8579'],
} satisfies Record<string, TokenValue>;

export const paletteEditorial = defineTheme({
  name: 'palette-editorial',
  extends: guideBase,
  tokens: editorialTokens,
});
