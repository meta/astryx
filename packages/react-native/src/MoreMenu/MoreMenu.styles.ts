// Copyright (c) Meta Platforms, Inc. and affiliates.

// MoreMenu styles (rn-library.md section 4). The trigger is IconButton's square in Button's colours and the menu is
// DropdownMenu's (DropdownMenu.styles.ts, DropdownMenuItem.styles.ts); this file names the default glyph and the
// doc-site sample layout.
import type {IconName} from '../icons/registry';
import {createStyles} from '../styles/createStyles';

/** Core's three-dot glyph: the theme's `moreHorizontal` icon. */
export const MORE_MENU_ICON: IconName = 'moreHorizontal';

export const useMoreMenuStyles = createStyles(a => ({
  sample: {
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s3,
      paddingVertical: a.tokens.space.s4,
    },
    /** The live trigger with the open menu drawn under it (DropdownMenu/internal/MenuPreview), start or end aligned. */
    open: {alignItems: 'flex-start', paddingVertical: a.tokens.space.s4},
    openEnd: {alignSelf: 'stretch', alignItems: 'flex-end'},
    card: {
      alignSelf: 'stretch',
      minWidth: a.tokens.space.s12 * 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: a.tokens.space.s3,
      paddingHorizontal: a.tokens.space.s3,
      paddingVertical: a.tokens.space.s2,
      borderRadius: a.tokens.radius.container,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
  },
}));
