// Copyright (c) Meta Platforms, Inc. and affiliates.

// ComplexSelector styles (rn-library.md section 4; proposal B §2.2). The control is the selector family's (field box +
// variants, Selector.styles.ts); the panel surface is B09's floating surface (Popover.styles.ts). ComplexSelector adds the
// panel's content padding: `space.s3`, Popover's default padding step (core gives the dialog-popover shell no value of
// its own in the vendored doc).
import {createStyles} from '../styles/createStyles';

export const useComplexSelectorStyles = createStyles(a => ({
  anchor: {alignSelf: 'stretch'},
  content: {padding: a.tokens.space.s3},
}));
