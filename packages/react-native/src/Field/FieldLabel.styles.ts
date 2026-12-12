// Copyright (c) Meta Platforms, Inc. and affiliates.

// FieldLabel styles (rn-library.md section 4). The label block's words, icon, optional/required word, description and
// tooltip target are the field family's shared table (`useFieldStyles` in Field.styles.ts); FieldLabel adds only its
// standalone root.
import {createStyles} from '../styles/createStyles';

export const useFieldLabelStyles = createStyles(() => ({
  root: {alignSelf: 'stretch', flexShrink: 1, minWidth: 0},
}));
