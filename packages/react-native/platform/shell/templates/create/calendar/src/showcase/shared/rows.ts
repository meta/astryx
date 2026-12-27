// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Full-width Showcase list rows (notifications, conversations, activity, search suggestions, a day's events, menus): the
 * library Item's `table` density puts the row's leading and trailing content on the 16 pt/dp page gutter, the same
 * edge as the section headings above the rows (UIKit table cells and Material list items both inset 16). The default
 * density's 8 pt/dp inset is for rows inside a card or a sheet that already brings its own padding.
 */
export const FULL_WIDTH_ROW = {density: 'table'} as const;
