// Copyright (c) Meta Platforms, Inc. and affiliates.

// CollapsibleGroup styles (rn-library.md section 4; proposal B §2.2). The group frame is a plain column; the item
// dividers it asks for and the density paddings are drawn by each item from Collapsible.styles.ts (the theme border
// width in `a.border()`, `space.s1`/`s2`/`s3`). This file holds the frame only.
import {createStyles} from '../styles/createStyles';

export const useCollapsibleGroupStyles = createStyles(() => ({
  root: {alignSelf: 'stretch'},
}));
