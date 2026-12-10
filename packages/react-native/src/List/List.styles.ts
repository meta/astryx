// Copyright (c) Meta Platforms, Inc. and affiliates.

// List styles (rn-library.md section 4; proposal B §2.2). The only List file with visual values. Rows are B06 Items,
// so their padding, fills and words come from Item's table; the row inline padding each `edge` offsets is Item's
// density padding. The header sits `space.s2` above the rows (core List `header` marginBottom); rows without dividers
// stand `space.s0_5` apart (core List `list` gap; ListItem draws it as its top margin).
// Dividers are the theme border colour (`a.border()`; `borderEmphasized` in dark, theme/contrast) at `size.borderWidth`. `flush` clips the rows at the list's
// edges so their backgrounds stop on the content line.
import {createStyles} from '../styles/createStyles';
import {groupedCard, separatorColor} from '../theme/contrast';

/**
 * iOS: windows this wide and up take the wide inset-grouped margin (`groupedInset.wide`), narrower ones the narrow one.
 * UIKit's system minimum layout margin (a view controller's `systemMinimumLayoutMargins`, which iOS 26.2 Settings follows)
 * is 16 pt on the 375, 390 and 402 pt phones and 20 pt on the 420 and 440 pt ones (captured); 414 is the boundary of the
 * Plus/Max class, between the two captured widths.
 */
export const GROUPED_WIDE_WINDOW = 414;

export const useListStyles = createStyles(a => ({
  root: {alignSelf: 'stretch'},
  clip: {overflow: 'hidden'},
  header: {marginBottom: a.tokens.space.s2},
  // Dark: dividers and the container frame take `borderEmphasized` (theme/contrast `separatorColor`, visual audit VA-28).
  divider: {
    height: a.tokens.size.borderWidth,
    backgroundColor: separatorColor(a),
  },
  /** `separatorColor="border"`: the plain theme border in every mode (an app keeping its own divider colour). */
  dividerBorder: {backgroundColor: a.border()},
  /** A footer under the rows: supporting text `space.s2` below them. */
  footer: {marginTop: a.tokens.space.s2},
  /**
   * `variant="insetGrouped"` (iOS Settings' grouped list): the rows sit in a rounded surface card (`radius.container`,
   * clipped so a pressed row stops at its corners); the header and footer sit outside it on the rows' text line. The
   * card draws no frame on iOS (as Settings); on Android and the web a hairline frame only where its surface is faint on
   * the page (SearchField's lightness rule).
   */
  // The grouped card token (theme/contrast groupedCard: iOS's secondarySystemGroupedBackground) on the grouped page.
  card: {
    backgroundColor: groupedCard(a),
    borderRadius: a.tokens.radius.container,
    overflow: 'hidden',
  },
  cardFrame: {borderWidth: a.tokens.size.borderWidth},
  groupHeader: {marginBottom: a.tokens.space.s2},
  /**
   * iOS: an inset-grouped List insets itself from its container's edges by UIKit's system minimum layout margin, as iOS
   * 26.2 Settings does: 16 pt on phones up to 402 pt wide (Settings: cards at x 16 on 375, 390 and 402), 20 pt from 414
   * (x 20 on 420 and 440). A bare UITableView `.insetGrouped` differs only at 402 (x 20); Settings is the reference.
   * Place it full width.
   * Read through useGroupedListMetrics (groupedListMetrics.tsx), which List and windowed grouped pages share.
   */
  groupedInset: {wide: {marginHorizontal: 20}, narrow: {marginHorizontal: 16}},
  /**
   * A grouped page (ListGroupedPage): Android and the web pad the page by the screen gutter (`space.s4`) because their
   * insetGrouped List adds no margin of its own; iOS pads nothing (the List insets itself by `groupedInset`). The page
   * stands `space.s6` clear of its top and bottom and between its groups (iOS 26 Settings' section spacing, approximated
   * on the token scale).
   */
  groupedPage: {
    paddingHorizontal: a.tokens.space.s4,
    paddingVertical: a.tokens.space.s6,
    gap: a.tokens.space.s6,
  },
  /**
   * Data mode's recycling engine (internal/RecycledRows): the list fills its bounded parent and is its own scroller; the
   * block is as tall as every row; each drawn row sits at its row's offset across the list's width (absolute, so the
   * list needs a width from its parent); grid cells share a row equally (in flow: one wrapping row, `wrapGrid` and `wrapCell`).
   */
  recycled: {
    root: {flexGrow: 1, flexShrink: 1, alignSelf: 'stretch'},
    block: {alignSelf: 'stretch'},
    row: {position: 'absolute', start: 0, end: 0},
    gridRow: {
      flexDirection: 'row',
      gap: a.tokens.space.s2,
      paddingBottom: a.tokens.space.s2,
    },
    cell: {flexGrow: 1, flexShrink: 1, flexBasis: 0},
    /** The grid in flow: one wrapping row; each cell a share of the width (set per column count), the gap as its padding. */
    wrapGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: -a.tokens.space.s2 / 2,
    },
    wrapCell: {
      paddingHorizontal: a.tokens.space.s2 / 2,
      paddingBottom: a.tokens.space.s2,
    },
  },
}));

/** Doc-site stand-in for a painted container (Card/Section are other batches): surface fill, radius and padding. */
export const useListSampleStyles = createStyles(a => ({
  /** A frame of bounded height for the data-mode examples (a screen gives a long list one in an app). */
  bounded: {height: a.tokens.space.s12 * 8},
  container: {
    backgroundColor: a.tokens.color.backgroundSurface,
    borderRadius: a.tokens.radius.container,
    borderWidth: a.tokens.size.borderWidth,
    borderColor: separatorColor(a),
  },
}));
