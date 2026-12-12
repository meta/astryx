// Copyright (c) Meta Platforms, Inc. and affiliates.

// TopNavMenu styles (rn-library.md section 4; proposal B §2.2). The trigger is the bar item look (TopNavItem.styles);
// the open menu is B12's surface and rows (DropdownMenu.styles, DropdownMenuItem.styles: `color.backgroundPopover`,
// `radius.container`, `shadow.med`, rows at the md density, the touch density in the sheet). This table only lays out the
// trigger wrapper and the rows' pointer region. The hover delays are core's contract defaults (150 ms / 200 ms),
// read from the generated contract.
import {createStyles} from '../styles/createStyles';

export const useTopNavMenuStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    host: {
      inline: {alignSelf: 'flex-start'},
      fill: {alignSelf: 'stretch'},
      rows: {alignSelf: 'stretch'},
    },
    /** Doc-site examples only. */
    sample: {
      row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space.s1,
        paddingVertical: space.s3,
      },
    },
  };
});
