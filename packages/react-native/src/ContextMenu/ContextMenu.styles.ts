// Copyright (c) Meta Platforms, Inc. and affiliates.

// ContextMenu styles (rn-library.md section 4). The menu is DropdownMenu's (DropdownMenu.styles.ts,
// DropdownMenuItem.styles.ts); the trigger area adds no paint (it wraps the caller's content). The screen-reader
// button sits after the content at its logical end, `space.s1` from it.
import {createStyles} from '../styles/createStyles';

export const useContextMenuStyles = createStyles(a => ({
  area: {alignSelf: 'stretch'},
  screenReaderButton: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingTop: a.tokens.space.s1,
  },
  /** Doc-site examples only. */
  sample: {
    card: {
      padding: a.tokens.space.s6,
      borderRadius: a.tokens.radius.container,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
      backgroundColor: a.tokens.color.backgroundSurface,
    },
    column: {gap: a.tokens.space.s3},
  },
}));
