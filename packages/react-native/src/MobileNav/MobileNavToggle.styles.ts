// Copyright (c) Meta Platforms, Inc. and affiliates.

// MobileNavToggle styles (rn-library.md section 4; proposal B §2.2). Core draws a ghost, icon-only Button with the
// `menu` icon, so the toggle reads B03's Button and IconButton tables (ghost fill and words, the md square at
// `size.elementMd` grown with the text size, `radius.element`, focus ring, press feedback). This table only holds the
// doc-site sample frame.
import {createStyles} from '../styles/createStyles';

export const useMobileNavToggleStyles = createStyles(a => ({
  /** Doc-site examples only. */
  sample: {
    frame: {
      alignSelf: 'stretch',
      height: 240,
      paddingVertical: a.tokens.space.s3,
    },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s2,
      paddingHorizontal: a.tokens.space.s2,
    },
  },
}));
