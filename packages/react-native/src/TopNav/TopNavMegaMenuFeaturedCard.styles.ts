// Copyright (c) Meta Platforms, Inc. and affiliates.

// TopNavMegaMenuFeaturedCard styles (rn-library.md section 4; proposal B §2.2). Core's featured-card CSS is not
// vendored; values are chosen from tokens (captures compare them with core): a muted card (`color.backgroundMuted`,
// `radius.container`, clipped; core panel `featured`) with `space.s4` padding and a `space.s2` gap (core `body`); the optional image fills the card's width
// at 16:9 above the body; the title in label text, semibold, `color.textPrimary`; the description in supporting text,
// `color.textSecondary`; the CTA is B06 Link (its own tables).
// Width (round 6): the card takes its parent's width (`alignSelf: 'stretch'`) and never more (`maxWidth: '100%'`). The
// image stretches to the card (`alignSelf: 'stretch'` + 16:9) instead of `width: '100%'`: a percentage resolves against
// the widest width an unsized parent allows (the docs frame's old 320 cap), so the image made the card that wide even
// where its parent was narrower; stretched, it adds nothing to the card's own width and scales down with it. The docs
// frame is a fixed `space.s10 * 6` that gives way to a narrower parent, so the sample fits a phone's example area.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const useTopNavMegaMenuFeaturedCardStyles = createStyles(a => {
  const {space, color: c, radius} = a.tokens;
  return {
    root: {
      alignSelf: 'stretch',
      maxWidth: '100%',
      backgroundColor: c.backgroundMuted,
      borderRadius: radius.container,
      overflow: 'hidden',
    },
    image: {
      alignSelf: 'stretch',
      aspectRatio: 16 / 9,
      backgroundColor: c.backgroundSurface,
    },
    body: {padding: space.s4, gap: space.s2},
    title: {
      ...textStyle(a, 'label'),
      ...fontWeights(a).body.semibold,
      color: c.textPrimary,
    },
    description: {...textStyle(a, 'supporting'), color: c.textSecondary},
    /** Doc-site examples only. */
    sample: {
      frame: {
        width: space.s10 * 6,
        maxWidth: '100%',
        paddingVertical: space.s3,
      },
    },
  };
});
