// Copyright (c) Meta Platforms, Inc. and affiliates.

import {defineTheme, type TokenValue} from '@astryxdesign/core/theme';
import {guideBase} from './base';

export const studioTokens = {
  '--color-background-body': ['#F8F5FF', '#14101E'],
  '--color-background-surface': ['#FFFDFB', '#1E182B'],
  '--color-background-card': ['#FFFFFF', '#211B30'],
  '--color-background-muted': ['#F1ECFE', '#2B2340'],
  '--color-text-primary': ['#1E1436', '#F4F0FF'],
  '--color-text-secondary': ['#5A4D78', '#B8AED4'],
  '--color-accent': ['#5B3CC4', '#9B85FF'],
  '--color-on-accent': ['#FFFFFF', '#140E26'],
  '--color-border': ['#DCD3F5', '#3D3259'],
} satisfies Record<string, TokenValue>;

export const paletteStudio = defineTheme({
  name: 'palette-studio',
  extends: guideBase,
  tokens: studioTokens,
});
