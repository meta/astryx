// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatComposerInput styles (rn-library.md section 4; proposal B §2.2). The box, words, placeholder and disabled colours
// are the field family's shared table (`useFieldStyles`, Field/Field.styles.ts) and the row height is TextArea's rule
// (`textAreaRowsHeight`: body line height grown with the text size): one row at rest, growing to `maxRows`, then
// scrolling. Inside ChatComposer the box draws no border of its own (the composer body is the field's frame).
import {createStyles} from '../styles/createStyles';

export const useChatComposerInputStyles = createStyles(() => ({
  column: {flex: 1, alignSelf: 'stretch'},
}));
