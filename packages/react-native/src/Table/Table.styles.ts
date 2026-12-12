// Copyright (c) Meta Platforms, Inc. and affiliates.

// Table styles (rn-library.md section 4; proposal B §2.2). The one table every Table part reads (the part files
// re-export it). Values follow core's Table stylex (TableCell, TableHeaderCell, TableRow, Table.doc.mjs column floors:
// an omitted width keeps a 60 px readability floor, `proportional(n)` a 120 px default minimum): cell padding compact
// `s1`/`s2`, balanced `s2`/`s3`, spacious `s3`/`s4` (block/inline); cells are body text in textPrimary at every density;
// header cells are `label`-size semibold textSecondary; row and column dividers `a.border()` at `size.borderWidth`
// (core draws them per cell; a row draws its own here), none under the last body row and no rule above the footer
// (core drops the last body row's divider and draws none over the footer); stripes `backgroundMuted`; hover
// `overlayHover`. The header section has no fill of its own (core paints none).
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {textStyle} from '../theme/typography';
import type {ColumnFloors} from './internal/columns';
import type {
  TableAlign,
  TableDensity,
  TableVerticalAlign,
} from './internal/context';
import {selectionFill} from '../internal/selection';

/** Core's column floors in dp (Table.doc.mjs `columns`). */
export const TABLE_COLUMN_FLOORS: ColumnFloors = {
  omitted: 60,
  proportional: 120,
};

export const useTableStyles = createStyles(a => {
  const {space, color: c, radius} = a.tokens;
  const line = a.tokens.size.borderWidth;
  const semibold = a.fonts.resolve(
    a.tokens.font.family.body,
    a.tokens.font.weight.semibold,
  );
  const words = textStyle(a, 'body');
  const headerWords = {
    ...textStyle(a, 'label'),
    ...semibold,
    color: c.textSecondary,
  };
  return {
    root: {alignSelf: 'stretch'},
    scroll: {flexGrow: 0},
    content: {flexDirection: 'column'},
    section: {alignSelf: 'stretch'},
    /** Core paints no header fill: the header reads on whatever the table sits on. */
    headerSection: {},
    row: {flexDirection: 'row', alignItems: 'stretch'},
    rowDivider: {borderBottomWidth: line, borderColor: a.border()},
    /** Core draws no rule over the footer (the last body row's divider is dropped and the footer adds none). */
    footerDivider: {},
    striped: {backgroundColor: c.backgroundMuted},
    hovered: {backgroundColor: c.overlayHover},
    cell: {minWidth: TABLE_COLUMN_FLOORS.omitted},
    flexCell: {flexGrow: 1, flexShrink: 1, flexBasis: 0},
    columnDivider: {borderEndWidth: line, borderColor: a.border()},
    padding: {
      compact: {paddingVertical: space.s1, paddingHorizontal: space.s2},
      balanced: {paddingVertical: space.s2, paddingHorizontal: space.s3},
      spacious: {paddingVertical: space.s3, paddingHorizontal: space.s4},
    } satisfies Record<TableDensity, ViewStyle>,
    verticalAlign: {
      middle: {justifyContent: 'center'},
      top: {justifyContent: 'flex-start'},
      bottom: {justifyContent: 'flex-end'},
    } satisfies Record<TableVerticalAlign, ViewStyle>,
    align: {
      start: {alignItems: 'flex-start'},
      center: {alignItems: 'center'},
      end: {alignItems: 'flex-end'},
    } satisfies Record<TableAlign, ViewStyle>,
    /**
     * A column's alignment for rich content (renderCell, a TableCell's parts): its own box takes the inline place, so
     * content that keeps its own self-alignment (a Badge holds the top-start corner) still lines up with its header.
     */
    alignedContent: {
      start: {alignSelf: 'flex-start', maxWidth: '100%'},
      center: {alignSelf: 'center', maxWidth: '100%'},
      end: {alignSelf: 'flex-end', maxWidth: '100%'},
    } satisfies Record<TableAlign, ViewStyle>,
    words: {
      compact: {...words, color: c.textPrimary},
      balanced: {...words, color: c.textPrimary},
      spacious: {...words, color: c.textPrimary},
    } satisfies Record<TableDensity, TextStyle>,
    headerWords: {
      compact: headerWords,
      balanced: headerWords,
      spacious: headerWords,
    } satisfies Record<TableDensity, TextStyle>,
    cellText: {flexShrink: 1, maxWidth: '100%'},
    /** A sorted column's heading reads in the primary text colour (AstryxKit: `sort == nil ? textSecondary : text`). */
    headerWordsSorted: {color: c.textPrimary},
    /** The heading's controls (the sort button, the funnel) in one row; an end-aligned column puts them at the end. */
    headingControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      maxWidth: '100%',
    },
    headingControlsEnd: {justifyContent: 'flex-end'},
    sortButton: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: MIN_TOUCH_TARGET,
      flexShrink: 1,
      minWidth: 0,
      borderRadius: radius.element,
    },
    sortButtonEnd: {justifyContent: 'flex-end'},
    /** A pressable row (data mode's onRowClick, TableRow onClick, a stacked card) is at least the touch floor tall. */
    pressableRow: {
      minHeight: Math.max(MIN_TOUCH_TARGET, a.scaled(MIN_TOUCH_TARGET)),
    },
    /** hitSlop has physical edges only; the same inset on both sides reads alike in either layout direction. */
    sortHitSlop: {
      top: space.s1,
      bottom: space.s1,
      left: space.s1,
      right: space.s1,
    },
    /**
     * The direction mark keeps its room while the column is unsorted, so titles do not move; in a column too narrow for
     * the words, the mark and the funnel's gap give way before the words do (the mark shrinks and clips first).
     */
    sortIndicator: {
      flexShrink: 8,
      minWidth: 0,
      overflow: 'hidden',
      paddingStart: space.s1,
    },
    /** Before the words in an end-aligned heading: its gap sits on the other side, so both go when it shrinks away. */
    sortIndicatorBeforeWords: {paddingStart: 0, paddingEnd: space.s1},
    sortIndicatorHidden: {opacity: 0},
    /** A selected body row: the selection fill (internal/selection), as Item's selected row. */
    selected: {backgroundColor: selectionFill(a)},
    /** The checkbox column of a multiple selection: as wide as the control and its padding. */
    /** Stacked rows (below `stackBelow`): one card per row, label: value lines; the title in the label weight. */
    stackedRow: {flexDirection: 'column', gap: space.s1},
    stackedTitle: {...textStyle(a, 'label'), ...semibold, color: c.textPrimary},
    stackedLine: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s2,
    },
    stackedLabel: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      flexShrink: 0,
    },
    stackedValue: {
      ...textStyle(a, 'supporting'),
      color: c.textPrimary,
      flexShrink: 1,
    },
    stackedValueBox: {flex: 1, alignItems: 'flex-end'},
    /** The empty and loading states sit where the rows would, inset like a spacious cell. */
    state: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: space.s6,
      paddingHorizontal: space.s4,
      alignSelf: 'stretch',
    },
    stateWords: {...words, color: c.textSecondary, textAlign: 'center'},
    loadingRows: {gap: space.s2, paddingVertical: space.s2},
    body: {alignSelf: 'stretch'},
  };
});
