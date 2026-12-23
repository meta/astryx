// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Compile-time verification for every TypeScript / TSX snippet in
 * packages/cli/assets/docs/make-astryx-match-your-brand.doc.mjs.
 * Checked by `tsc --noEmit` (not executed by Vitest).
 */

import type {ReactNode} from 'react';
import {Theme, defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const roundButtonsTheme = defineTheme({
  name: 'round-buttons',
  extends: neutralTheme,
  components: {
    button: {base: {borderRadius: 'var(--radius-full)'}},
  },
});

export const studioAccentTheme = defineTheme({
  name: 'studio-accent',
  extends: neutralTheme,
  tokens: {
    '--color-accent': ['#5B3CC4', '#9B85FF'],
    '--color-on-accent': ['#FFFFFF', '#140E26'],
  },
});

export const softStudioTheme = defineTheme({
  name: 'soft-studio',
  extends: neutralTheme,
  radius: {base: 4, multiplier: 1.5},
  components: {
    card: {
      base: {
        borderRadius: 'var(--radius-container)',
        padding: 'var(--spacing-6)',
      },
    },
    button: {
      base: {
        borderRadius: 'var(--radius-full)',
      },
    },
  },
  tokens: {
    '--color-background-body': ['#F8F5FF', '#14101E'],
    '--color-background-surface': ['#FFFDFB', '#1E182B'],
    '--color-background-card': ['#FFFFFF', '#211B30'],
    '--color-background-muted': ['#F1ECFE', '#2B2340'],
    '--color-text-primary': ['#1E1436', '#F4F0FF'],
    '--color-text-secondary': ['#5A4D78', '#B8AED4'],
    '--color-accent': ['#5B3CC4', '#9B85FF'],
    '--color-on-accent': ['#FFFFFF', '#140E26'],
    '--color-border': ['#DCD3F5', '#3D3259'],
  },
});

// Matches the generated shape of `src/astryx-themes.ts` produced by
// `astryx theme add soft-studio && astryx theme use soft-studio`.
const themes = {'soft-studio': softStudioTheme} as const;
const defaultThemeSlug = 'soft-studio' as const;

export function BrandedSection({children}: {children: ReactNode}) {
  return (
    <Theme theme={themes['soft-studio']} mode="system">
      {children}
    </Theme>
  );
}

export function App({children}: {children: ReactNode}) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="system">
      {children}
    </Theme>
  );
}
