// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's theme data (scripts/theme/themes.config.mjs names the themes).
// Source: @astryxdesign/core 0.7.25, @astryxdesign/theme-neutral 0.7.25, @astryxdesign/theme-stone 0.7.25, @astryxdesign/theme-matcha 0.7.25, @astryxdesign/theme-gothic 0.7.25, @astryxdesign/theme-chocolate 0.7.25, @astryxdesign/theme-butter 0.7.25, @astryxdesign/theme-y2k 0.7.25 (build-time devDependencies of the repository's doc app).
// Theme list: scripts/theme/themes.config.mjs order (published, then LOCAL_THEMES). Labels and descriptions are each theme's doc (`<name>Theme.doc.mjs`). Core token defaults are internal (./defaultTheme), not a theme choice.
import type {ThemeDefinition} from './Tokens';
import {Platform} from 'react-native';
import type {ThemePlatform} from '../themeNative';
import {iosDefaultTheme} from '../../themes/iosDefault/iosDefaultTheme';
import {butterTheme} from './butterTheme';
import {chocolateTheme} from './chocolateTheme';
import {gothicTheme} from './gothicTheme';
import {matchaTheme} from './matchaTheme';
import {neutralTheme} from './neutralTheme';
import {stoneTheme} from './stoneTheme';
import {y2kTheme} from './y2kTheme';

export {butterTheme};
export {chocolateTheme};
export {gothicTheme};
export {iosDefaultTheme};
export {matchaTheme};
export {neutralTheme};
export {stoneTheme};
export {y2kTheme};

export type AstryxThemeName =
  | 'neutral'
  | 'stone'
  | 'matcha'
  | 'gothic'
  | 'chocolate'
  | 'butter'
  | 'y2k'
  | 'iosDefault';

/** One generated theme as a picker lists it. */
export interface AstryxThemeEntry {
  /** The defineTheme name; also the icon-set key (src/icons/resolver.ts). */
  readonly name: AstryxThemeName;
  /** The upstream ThemeDoc `displayName`. */
  readonly label: string;
  readonly description: string;
  readonly theme: ThemeDefinition;
  /** Where the theme is offered (pickers, deep links); omitted: every platform (theme/offered.ts). */
  readonly platforms?: readonly ThemePlatform[];
}

/** Every theme a person can choose on any platform, in picker order (Neutral first, the library's own themes last). */
export const ALL_ASTRYX_THEMES: readonly AstryxThemeEntry[] = [
  {
    name: 'neutral',
    label: 'Neutral',
    description:
      'Restrained, true-neutral grays. Minimal and quiet, so the content stays the focus.',
    theme: neutralTheme,
  },
  {
    name: 'stone',
    label: 'Stone',
    description:
      'Warm stone and slate, earthy and understated, with just enough character to feel handcrafted.',
    theme: stoneTheme,
  },
  {
    name: 'matcha',
    label: 'Matcha',
    description:
      'Earthy greens with a calm, organic feel. Naturalistic and grounded, great for wellness or content-first apps.',
    theme: matchaTheme,
  },
  {
    name: 'gothic',
    label: 'Gothic',
    description:
      'Dark-only deep blue-grays with a blackletter display face. Dramatic and editorial, for surfaces that want to be remembered.',
    theme: gothicTheme,
  },
  {
    name: 'chocolate',
    label: 'Chocolate',
    description:
      'Warm chocolate theme for Astryx — rich brown palette with Fraunces headings, Albert Sans body, and Lucide icons',
    theme: chocolateTheme,
  },
  {
    name: 'butter',
    label: 'Butter',
    description:
      'Warm, creamy yellows with a friendly blue accent. Playful enough for consumer surfaces, soft enough to stay readable.',
    theme: butterTheme,
  },
  {
    name: 'y2k',
    label: 'Y2K',
    description:
      'Soft periwinkle, neon green and holographic pastels, with Poppins and a Crimson Text display serif. Bubbly, playful, and unmistakably retro.',
    theme: y2kTheme,
  },
  {
    name: 'iosDefault',
    label: 'iOS Default',
    description:
      'Aims to look like iOS: system colours, type and native controls.',
    theme: iosDefaultTheme,
    platforms: ['ios'],
  },
];

/**
 * The themes this platform offers, in the order a theme picker lists them: every entry without `platforms`, and those
 * whose `platforms` name `Platform.OS` (iOS Default is iOS-only). Pickers, facts and samples read this list.
 */
export const ASTRYX_THEMES: readonly AstryxThemeEntry[] =
  ALL_ASTRYX_THEMES.filter(
    entry =>
      entry.platforms === undefined ||
      (entry.platforms as readonly string[]).includes(Platform.OS),
  );
