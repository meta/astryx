// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HoverCard styles. The card is drawn on Popover's floating surface (Popover.styles.ts: `radius.container`, no border,
 * offsets `space.s1`/`space.s2`) with HoverCard's own paint over it (core useHoverCard `styles.container`):
 * `color.backgroundSurface` and `shadow.med`, where a popover is `color.backgroundPopover` and `shadow.low`. The card's
 * padding is `space.s3` (core `styles.content`); a text trigger draws core's hover indication, a dashed underline (iOS
 * draws dashes; Android draws `textDecorationStyle` as a solid line). The trigger and doc-sample leaves are Popover's.
 */
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';

export {usePopoverStyles as useHoverCardStyles} from '../Popover/Popover.styles';

/** HoverCard's paint, merged after Popover's surface leaves (`surface.box` floating, `surface.inFlow` in place). */
export const useHoverCardSurfaceStyles = createStyles(a => {
  const {color, space, shadow} = a.tokens;
  const paint = {
    backgroundColor: color.backgroundSurface,
    ...shadowStyle(shadow.med),
  };
  return {
    surface: {box: paint, inFlow: paint},
    content: {padding: space.s3},
  };
});
