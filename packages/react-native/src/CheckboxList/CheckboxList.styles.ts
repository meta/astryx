// Copyright (c) Meta Platforms, Inc. and affiliates.

// CheckboxList styles (rn-library.md section 4; proposal B §2.2). The list column: items stacked with no gap of their
// own (each CheckboxListItem is an Item row whose density sets its padding); the dividers are B03's Divider. The label
// block and status are B07's field family.
import {createStyles} from '../styles/createStyles';

export const useCheckboxListStyles = createStyles(() => ({
  items: {alignSelf: 'stretch'},
}));
