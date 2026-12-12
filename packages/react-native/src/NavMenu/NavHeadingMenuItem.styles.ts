// Copyright (c) Meta Platforms, Inc. and affiliates.

// NavHeadingMenuItem styles (rn-library.md section 4; proposal B §2.2). The row is B12's MenuRow with `look="nav"`, so its
// colours and type come from DropdownMenuItem.styles (`color.textPrimary/textSecondary/textDisabled`, `font.body` /
// `font.supporting`, press feedback) and its frame from that table's `nav` row: core NavHeadingMenuItem.tsx's padding
// (sm s1/s2, md s2/s2, lg s3/s3 block/inline), `space.s2` gap and `radius.element`.
// This table holds the doc-site sample frame only.
import {createStyles} from '../styles/createStyles';

export const useNavHeadingMenuItemStyles = createStyles(a => ({
  /** Doc-site examples only. */
  sample: {
    frame: {alignSelf: 'flex-start', paddingVertical: a.tokens.space.s3},
  },
}));
