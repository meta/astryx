// Copyright (c) Meta Platforms, Inc. and affiliates.

// Touch search sheet styles (rn-library.md section 4; proposal B §2.2), shared by the Tokenizer and PowerSearch sheets.
// Core main (d34fe915) TokenizerBottomSheet / PowerSearchBottomSheet / SheetConfirmation, read token by token:
// - toolbar (kept, HIG R18): the leading action (Cancel/Back), the page title and the trailing commit action; on iOS the
//   two action cells take equal shares so the title stays centred, on Android the title follows the leading icon.
// - search: the shared input box at the `lg` element height (Field's box: border, `backgroundSurface`, `radius.element`)
//   with `space.s2` below it (core `searchRow`), never the borderless dropdown field.
// - rows: the platform press-target floor (MIN_TOUCH_TARGET: 44 pt on iOS, as core's 44 px; 48 dp on Android, R8),
//   `space.s2` block and `space.s1` inline padding, `radius.element`, label then a trailing indicator `space.s2` apart
//   (core `row`); the create row the same frame with a trailing Add action.
// - pending: a centred named spinner in a press-target-high row with `space.s2` block padding (core `pending`).
// - footer: actions `space.s2` apart, each `flexGrow: 1` (core `footer`/`footerAction`); BottomSheet's pinned footer
//   pads it (`space.s3` block, `space.s4` inline).
// - confirmation: title and description, then the two stacked full-width actions `space.s4` apart (core Stack gap 4).
// - PowerSearch Filters rows: label words then the bold value (core `rowValue`, `font.weight.bold`).
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useSearchSheetStyles = createStyles(a => {
  const t = a.tokens;
  const c = t.color;
  const sp = t.space;
  return {
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      minHeight: MIN_TOUCH_TARGET,
      marginBottom: sp.s2,
    },
    /** iOS: equal cells either side of a centred title. */
    toolbarSide: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
      flexDirection: 'row',
      alignItems: 'center',
    },
    toolbarSideEnd: {justifyContent: 'flex-end'},
    title: {...textStyle(a, {heading: 4}), color: c.textPrimary, flexShrink: 1},
    titleCentered: {textAlign: 'center'},
    /** Android: the title takes the room between the icon and the trailing action. */
    titleStart: {flexGrow: 1},
    /** The row around the search field: `space.s2` below it (core `searchRow`). */
    searchRow: {paddingBottom: sp.s2},
    searchIcon: {color: c.iconSecondary},
    searchInput: {color: c.textPrimary},
    /** The rows: a plain column (core `rows`). */
    rows: {flexDirection: 'column'},
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      minHeight: MIN_TOUCH_TARGET,
      paddingVertical: sp.s2,
      paddingHorizontal: sp.s1,
      borderRadius: t.radius.element,
    },
    /** PowerSearch's choice rows (core `choiceRow`): `space.s3` block padding and gap, square, on the surface's inset. */
    choiceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s3,
      minHeight: MIN_TOUCH_TARGET,
      paddingVertical: sp.s3,
      paddingHorizontal: 0,
      borderRadius: 0,
    },
    rowLabel: {
      ...textStyle(a, 'body'),
      color: c.textPrimary,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
    },
    rowLabelDisabled: {color: c.textDisabled},
    createRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      minHeight: MIN_TOUCH_TARGET,
      paddingVertical: sp.s2,
      paddingHorizontal: sp.s1,
    },
    pending: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: MIN_TOUCH_TARGET,
      paddingVertical: sp.s2,
    },
    /** The empty state fills the room left (core `empty`: flexGrow 1). */
    emptyState: {flexGrow: 1, justifyContent: 'center'},
    footerAction: {flexGrow: 1, flexBasis: 0, minWidth: 0},
    confirmation: {gap: sp.s4},
    confirmationWords: {gap: sp.s2},
    confirmationDescription: {...textStyle(a, 'body'), color: c.textSecondary},
    actions: {gap: sp.s4},
    /** PowerSearch: the Filters row's bold value. */
    rowValue: {...a.fonts.resolve(t.font.family.body, t.font.weight.bold)},
    /** A Filters row (core List spacious + dividers, edge bleed): `space.s3` block padding, the theme border between rows. */
    filterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      minHeight: MIN_TOUCH_TARGET,
      paddingVertical: sp.s3,
    },
    filterRowDivided: {
      borderTopWidth: t.size.borderWidth,
      borderTopColor: a.border(),
    },
    /** The Filters row's press target: the words, beside the trailing remove action. */
    filterRowButton: {
      flexDirection: 'row',
      alignItems: 'center',
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      minHeight: MIN_TOUCH_TARGET,
      alignSelf: 'stretch',
    },
    rowChevron: {color: c.iconSecondary},
    /** PowerSearch value step: a muted section when the body has more than one (core `controlSection`). */
    controlSection: {
      padding: sp.s3,
      borderRadius: t.radius.container,
      backgroundColor: c.backgroundMuted,
    },
    stepBody: {gap: sp.s4},
    /** PowerSearch Filters header row: the trailing Add filter action (core `headerRow`). */
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: sp.s2,
      marginBottom: sp.s2,
    },
  };
});
