// Copyright (c) Meta Platforms, Inc. and affiliates.

// ScrollableArea styles (rn-library.md section 4; proposal B §2.2). The viewport is the platform scroll view and
// draws nothing; content padding reads B03's spacing tables (space.s<n>) through Layout/internal/spacing.tsx.
import {createStyles} from '../styles/createStyles';

export const useScrollableAreaStyles = createStyles(() => ({
  viewport: {flexGrow: 0, flexShrink: 1},
  // Core: one block content box "with a 100% minimum size"; inline modes size to the content (max-content).
  content: {flexGrow: 1},
}));
