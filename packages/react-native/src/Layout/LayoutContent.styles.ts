// Copyright (c) Meta Platforms, Inc. and affiliates.

// LayoutContent styles (rn-library.md section 4; proposal B §2.2). The region draws nothing; its padding is its own
// or the Layout's region padding (space.s<n>, Layout/internal/spacing.tsx).
import {createStyles} from '../styles/createStyles';

export const useLayoutContentStyles = createStyles(() => ({
  // Fills the content slot between header and footer, and the full width of a parent that centres its children.
  region: {flexGrow: 1, flexShrink: 1, alignSelf: 'stretch'},
  // A block content box at least as tall as its viewport.
  scrollContent: {flexGrow: 1},
}));
