// Copyright (c) Meta Platforms, Inc. and affiliates.

// Carousel styles (rn-library.md section 4; proposal B §2.2). The only Carousel file with visual values. Gap and
// inline padding read B03's spacing tables (`space.s<n>`); the previous/next IconButtons (B03, `sm`, ghost) sit in
// core's control pill (`styles.buttonPill`: `color.backgroundPopover`, `radius.full`, `shadow.med`) over the row's
// start and end edges, inset by `space.s1` (core straddles the edge by half the pill, which a phone-width carousel
// would push off screen) and vertically centred on the row; items keep their own size unless `itemWidth` sizes them
// (Carousel.tsx). Page dots (`hasPageDots`) sit centred `space.s2` under the row.
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';

export const useCarouselStyles = createStyles(a => ({
  root: {alignSelf: 'stretch'},
  // The row and its controls; the controls centre on the row, not on the row and its page dots.
  track: {position: 'relative'},
  // Page dots under the row, centred, `space.s2` below it.
  dots: {alignItems: 'center', paddingTop: a.tokens.space.s2},
  content: {flexDirection: 'row', alignItems: 'stretch'},
  item: {flexShrink: 0},
  controlRail: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  controlStart: {start: a.tokens.space.s1},
  controlEnd: {end: a.tokens.space.s1},
  controlPill: {
    backgroundColor: a.tokens.color.backgroundPopover,
    borderRadius: a.tokens.radius.full,
    ...shadowStyle(a.tokens.shadow.med),
  },
}));
