// Copyright (c) Meta Platforms, Inc. and affiliates.

// Timer styles (rn-library.md section 4). Timer paints nothing of its own: its words are the library's Text, which
// reads the type, size, colour and weight tables of src/Text/Text.styles.ts (tabular digits through Text's
// `hasTabularNumbers`, so the words do not shift each tick). The table is kept, empty, for the per-component file set.
import {createStyles} from '../styles/createStyles';

export const useTimerStyles = createStyles(() => ({}));
