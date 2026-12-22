// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/internal/systemBadge.ts
 * @input Nothing (platform constants)
 * @output UIKit's tab bar badge colours: `UITabBarItem`'s default badge fill (systemRed, as iOS 26 resolves it in sRGB:
 *   light, dark, and Increase Contrast light/dark) and its white words
 * @position Read by the drawn tab bar's iOS badge (TabBar), which draws what a normal app's UITabBar draws in every theme
 *   (the badge looks and is coloured as a normal app's). The same values as iOS Default's
 *   red (themes/iosDefault), measured on device (iOS 26.2, `_UIBarBadgeView`).
 */
export const IOS_BADGE_FILL = {
  light: '#ff383cff',
  dark: '#ff4245ff',
  contrastLight: '#e9152dff',
  contrastDark: '#ff6165ff',
} as const;
export const IOS_BADGE_WORDS = '#ffffffff';
