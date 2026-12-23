// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The active theme mode, including system mode before hydration.
 * @output The icon for the mode a reader can switch to.
 * @position Shared by the site header and the branding guide's local toggles.
 */

import * as stylex from '@stylexjs/stylex';
import type {ThemeMode} from '@astryxdesign/core/theme';
import {Moon, Sun} from 'lucide-react';

// CSS knows the OS preference before React does. Keep both icons in the
// server HTML so a dark page never flashes a moon while its script loads.
const styles = stylex.create({
  moonWhenSystem: {
    display: {
      default: 'inline-flex',
      '@media (prefers-color-scheme: dark)': 'none',
    },
  },
  sunWhenSystem: {
    display: {
      default: 'none',
      '@media (prefers-color-scheme: dark)': 'inline-flex',
    },
  },
  shown: {display: 'inline-flex'},
  hidden: {display: 'none'},
});

export function ThemeModeIcon({mode, size}: {mode: ThemeMode; size: number}) {
  const moon = mode === 'light' ? styles.shown : styles.hidden;
  const sun = mode === 'dark' ? styles.shown : styles.hidden;
  return (
    <>
      <Moon
        size={size}
        {...stylex.props(mode === 'system' ? styles.moonWhenSystem : moon)}
      />
      <Sun
        size={size}
        {...stylex.props(mode === 'system' ? styles.sunWhenSystem : sun)}
      />
    </>
  );
}
