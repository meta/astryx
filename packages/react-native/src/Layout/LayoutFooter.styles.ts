// Copyright (c) Meta Platforms, Inc. and affiliates.

// LayoutFooter styles (rn-library.md section 4; proposal B §2.2). Padding is the Layout's region padding
// (space.s<n>, Layout/internal/spacing.tsx); the divider is the theme border width in `a.border()` on the top edge.
import {createStyles} from '../styles/createStyles';
import {regionDivider} from './Layout.styles';

export const useLayoutFooterStyles = createStyles(a => ({
  // The full width of its parent, inside a Layout or alone in a parent that centres its children.
  region: {alignSelf: 'stretch'},
  divider: regionDivider(a, 'top'),
}));
