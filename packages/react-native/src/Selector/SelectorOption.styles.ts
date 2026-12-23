// Copyright (c) Meta Platforms, Inc. and affiliates.

// SelectorOption styles (rn-library.md section 4; proposal B §2.2). The row is B06's Item (its own table: density
// padding, text ramps, colours); the only value SelectorOption adds is the icon colour (`color.iconSecondary`), which
// lives in the selector family table so the option panel and this part draw the same icon.
export {useSelectorStyles as useSelectorOptionStyles} from './Selector.styles';
