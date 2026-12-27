// Copyright (c) Meta Platforms, Inc. and affiliates.

// Center styles (rn-library.md section 4; proposal B §2.2). Center draws nothing: it is flex alignment only, and
// its padding reads B03's spacing tables (space.s<n>) through Layout/internal/spacing.tsx.
import {createStyles} from '../styles/createStyles';

export const useCenterStyles = createStyles(() => ({
  // Core Center is a CSS flex container: a row, so `horizontal` is the main (inline) axis and `vertical` the cross.
  root: {flexDirection: 'row'},
  axis: {
    both: {justifyContent: 'center', alignItems: 'center'},
    horizontal: {justifyContent: 'center'},
    vertical: {alignItems: 'center'},
  },
  // inline-flex: as wide as its content instead of the parent's full width.
  inline: {alignSelf: 'flex-start'},
}));
