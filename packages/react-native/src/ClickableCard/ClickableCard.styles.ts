// Copyright (c) Meta Platforms, Inc. and affiliates.

// ClickableCard styles (rn-library.md section 4; proposal B §2.2). A ClickableCard draws Card's surface: the frame,
// variant fills, elevation shadows, focus ring and disabled ink all live in Card.styles.ts (read through
// Card/internal/surface.tsx and Card/internal/PressableCard.tsx); press feedback is the platform's own over
// `color.overlayPressed`, rounded by `radius.container`. This file re-exports that table so the family has one source.
export {useCardStyles as useClickableCardStyles} from '../Card/Card.styles';
