// Copyright (c) Meta Platforms, Inc. and affiliates.

// SelectableCard styles (rn-library.md section 4; proposal B §2.2). A SelectableCard draws Card's surface: the frame,
// variant fills, elevation shadows, the selected ring (an inset ring two border widths wide in `color.accent`, or the
// named variant's `color.border<Name>`, composed with the elevation shadow), the corner position of its check, focus
// ring and disabled ink all live in Card.styles.ts. This file re-exports that table so the family has one source.
export {useCardStyles as useSelectableCardStyles} from '../Card/Card.styles';
