// Copyright (c) Meta Platforms, Inc. and affiliates.

// Doc-site frames for the Tab family's examples (not exported).
import {createStyles} from '../../styles/createStyles';

export const useTabSampleStyles = createStyles(a => ({
  bar: {
    borderTopWidth: a.tokens.size.borderWidth,
    borderColor: a.border(),
    backgroundColor: a.tokens.color.backgroundSurface,
  },
}));
