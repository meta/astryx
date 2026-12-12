// Copyright (c) Meta Platforms, Inc. and affiliates.

// FormLayout styles (rn-library.md section 4; proposal B §2.2). Field spacing is core's (FormLayout `styles`):
// `space.s4` between stacked fields and between side-by-side tracks; with labels beside the controls, `space.s3`
// between rows (core's `horizontalLabels` gap `s3 s4`), back to `space.s4` once it collapses to stacked labels.
import {createStyles} from '../styles/createStyles';

/** Core: `horizontal-labels` collapses to vertical "when the viewport is <=480px". */
export const FORM_LAYOUT_COLLAPSE_WIDTH = 480;

export const useFormLayoutStyles = createStyles(a => ({
  direction: {
    vertical: {flexDirection: 'column', gap: a.tokens.space.s4},
    'horizontal-labels': {flexDirection: 'column', gap: a.tokens.space.s4},
    // One equal track per field in logical inline order (the row flips under RTL).
    horizontal: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: a.tokens.space.s4,
    },
  },
  /** `horizontal-labels` while the labels sit beside the controls (not collapsed): core's row gap `space.s3`. */
  besideLabels: {rowGap: a.tokens.space.s3},
  track: {flexGrow: 1, flexShrink: 1, flexBasis: 0},
  // Examples only: the stand-in field (FormLayout/internal/FieldSample.tsx) until Field and TextInput (B07) exist.
  sample: {
    field: {
      top: {flexDirection: 'column', gap: a.tokens.space.s1},
      start: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: a.tokens.space.s3,
      },
    },
    // Beside the control the label takes a third of the row, as a settings list does.
    label: {top: {}, start: {flexBasis: '33%', flexShrink: 0}},
    control: {
      flexGrow: 1,
      minHeight: a.scaled(a.tokens.size.elementMd),
      borderColor: a.border(),
      borderWidth: a.tokens.size.borderWidth,
      borderRadius: a.tokens.radius.element,
      backgroundColor: a.tokens.color.backgroundCard,
    },
  },
}));
