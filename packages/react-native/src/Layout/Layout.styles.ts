// Copyright (c) Meta Platforms, Inc. and affiliates.

// Layout family styles (rn-library.md section 4; proposal B §2.2). Region padding comes from the spacing tables of
// B03's Stack.styles (space.s<n>) through Layout/internal/spacing.tsx; dividers are core's 1 px line in
// `a.border()` (emphasized under Increase Contrast). The `sample` entries style the B05 examples' stand-ins only.
import type {ViewStyle} from 'react-native';
import type {SpaceStep} from '../Stack/Stack.styles';
import {createStyles} from '../styles/createStyles';
import type {Astryx} from '../theme/useAstryx';

/** Core Layout: "or the default inset (spacing 4)" when neither the Layout nor an enclosing container sets one. */
export const LAYOUT_DEFAULT_INSET: SpaceStep = 4;

/**
 * A region divider's width: core LayoutHeader/LayoutFooter/LayoutPanel `divider*` draw a literal 1 px border
 * (`borderBlockEndWidth: 1` etc.), not the theme's `--border-width`, so it stays 1 dp under every theme.
 */
export const LAYOUT_DIVIDER_WIDTH = 1;

/** A region's divider on one logical edge: core's 1 px line in `a.border()`. Used by the Layout parts. */
export function regionDivider(
  a: Astryx,
  edge: 'top' | 'bottom' | 'start' | 'end',
): ViewStyle {
  const width = LAYOUT_DIVIDER_WIDTH;
  const line = {borderColor: a.border()};
  if (edge === 'top') {
    return {...line, borderTopWidth: width};
  }
  if (edge === 'bottom') {
    return {...line, borderBottomWidth: width};
  }
  if (edge === 'start') {
    return {...line, borderStartWidth: width};
  }
  return {...line, borderEndWidth: width};
}

export const useLayoutStyles = createStyles(a => {
  return {
    root: {
      // Grow into a bounded parent, keep the content height in an unbounded one (flexBasis stays auto). Both heights
      // take the parent's full cross size (round-5 review: in a parent that centres or start-aligns its children, such
      // as a doc-site stage, the root shrank to its content's width).
      fill: {flexGrow: 1, flexShrink: 1, alignSelf: 'stretch'},
      auto: {alignSelf: 'stretch'},
    },
    /**
     * The round-7 width floor (`internal/fullWidth`): at least the parent's width. `alignSelf: 'stretch'` alone takes
     * the width of a parent that is itself only as wide as its content (a doc-site tile's centred wrapper), so the
     * Layout shrank to about 180 dp there. A percentage floor resolves against the width the parent is offered, and
     * resolves to nothing where that width is unbounded (a horizontal scroll view's content), so it can make a
     * shrink-wrapped parent grow to its offered width but never past it. Not applied in a row (it would push the
     * row's siblings out); there `flexGrow` fills the main axis.
     */
    fullWidth: {minWidth: '100%'},
    middle: {
      fill: {flexDirection: 'row', flexGrow: 1, flexShrink: 1},
      auto: {flexDirection: 'row'},
    },
    // The content slot takes the width the panels leave (Yoga's minimum width is 0, so long content shrinks).
    contentSlot: {flexGrow: 1, flexShrink: 1, flexBasis: 0},
    sample: {
      tile: {
        backgroundColor: a.tokens.color.backgroundMuted,
        borderRadius: a.tokens.radius.inner,
        paddingHorizontal: a.tokens.space.s3,
        paddingVertical: a.tokens.space.s2,
      },
      // A taller tile, so a Grid's align and justify show against its neighbours.
      tileTall: {paddingVertical: a.tokens.space.s6},
      block: {
        flexGrow: 1,
        alignSelf: 'stretch',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: a.tokens.color.backgroundMuted,
        padding: a.tokens.space.s2,
      },
      // The preview frame takes its parent's width like the Layout it holds (a centring parent would shrink it).
      frame: {
        alignSelf: 'stretch',
        borderColor: a.border(),
        borderWidth: a.tokens.size.borderWidth,
        borderRadius: a.tokens.radius.container,
        overflow: 'hidden',
      },
      // Preview heights for `height="fill"` frames (examples only): 4 and 8 times the theme's `space.s12`.
      frameHeight: {
        short: {height: a.tokens.space.s12 * 4},
        tall: {height: a.tokens.space.s12 * 8},
      },
    },
  };
});
