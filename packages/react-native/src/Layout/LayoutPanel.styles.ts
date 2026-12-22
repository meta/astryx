// Copyright (c) Meta Platforms, Inc. and affiliates.

// LayoutPanel styles (rn-library.md section 4; proposal B §2.2). Padding is its own or the Layout's region padding
// (space.s<n>, Layout/internal/spacing.tsx); the divider is the theme border width in `a.border()` on the edge that
// faces the content (the end edge of a start panel, the start edge of an end panel).
import {createStyles} from '../styles/createStyles';
import {regionDivider} from './Layout.styles';

export const useLayoutPanelStyles = createStyles(a => ({
  panel: {flexShrink: 0},
  /** Collapsed by its useResizable (0 dp): its content is clipped, not drawn over the content beside it. */
  collapsed: {overflow: 'hidden'},
  scrollContent: {flexGrow: 1},
  divider: {start: regionDivider(a, 'start'), end: regionDivider(a, 'end')},
}));
