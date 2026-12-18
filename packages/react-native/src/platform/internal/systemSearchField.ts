// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/platform/internal/systemSearchField.ts
 * @input Nothing (platform constants)
 * @output UIKit's own search field fill (`tertiarySystemFillColor`) per interface style, as iOS composites it on a page:
 *   #767680 at 12 % in light, 24 % in dark
 * @position Read by the router's native search field colours (navigation/stack/hostProps `searchFieldColors`), which keep
 *   UIKit's fill where the theme's would not show and check the placeholder's contrast on it. Measured on the iOS 26.5
 *   simulator: #e2e2e3 on #f1f1f1, #313133 on #1b1b1b, #282b2e on #101314.
 */
export const IOS_SEARCH_FIELD_FILL = {
  light: '#7676801f',
  dark: '#7676803d',
} as const;
