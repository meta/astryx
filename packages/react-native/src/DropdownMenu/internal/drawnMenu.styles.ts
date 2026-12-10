// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Drawn-menu platform looks (src/platform/drawnMenu.ts: why, sources, which numbers are approximations). Two tables,
 * one per platform look, drawn by the anchored JS menu (and the doc-site preview frame) on iOS and Android; the web
 * keeps ../DropdownMenu.styles.ts / ../DropdownMenuItem.styles.ts (core's look).
 * - Ink: core's content tokens on both looks — `color.textPrimary` labels, `color.textSecondary` subtitles and section
 *   titles, `color.textError` destructive rows (label, subtitle and icon), `color.textDisabled` disabled rows; the
 *   panel is `color.backgroundPopover` with the theme's shadows; separators `a.border()`. No literal colour.
 * - iOS (UIMenu, iOS 26+ geometry measured on the simulator): a rounded panel (no border, `shadow.high`, the system's
 *   30 pt corner), 42 pt rows of 17 pt titles and 15 pt subtitles, a leading checkmark column, leading icons, inset
 *   hairline separators between sections and 13 pt section titles; the highlight (press, hover, focus, an open sub-menu
 *   row) is a platter 10 pt in from the panel's sides with the concentric 20 pt corner, so it never squares off the
 *   panel's rounded ends (a one-row panel is a pill). React Native core has no blur view and the library takes no native dependency, so the
 *   material is the opaque popover fill (`noBlur`), which is also what Reduce Transparency asks for.
 * - Android (Material 3 menu): a 4 dp corner, elevation level 2 (`shadow.low`), 8 dp vertical padding, 48 dp rows of
 *   label-large type at medium weight, 12 dp insets, leading icons and checkmarks, 8 dp divider margins; the press
 *   feedback is the ripple (usePressFeedback).
 */
import {destructiveText} from '../../theme/contrast';
import type {TextStyle, ViewStyle} from 'react-native';
import {
  MATERIAL_MENU_METRICS as M3,
  UIMENU_METRICS as UI,
} from '../../platform/drawnMenu';
import {shadowStyle} from '../../platform/shadowStyle';
import {concentricRadius} from '../../platform/usePressFeedback';
import {createStyles} from '../../styles/createStyles';
import {elevatedSurface} from '../../theme/elevated';
import {fontWeights} from '../../Text/Text.styles';
import {textStyle, typeSize} from '../../theme/typography';

export interface DrawnMenuStyles {
  surface: ViewStyle;
  surfaceInFlow: ViewStyle;
  rows: ViewStyle;
  row: ViewStyle;
  /** A row that draws a leading checkmark column. */
  rowWithMark: ViewStyle;
  /**
   * Where the row's highlight is drawn (press, hover, keyboard focus, an open sub-menu row): iOS a platter inset from
   * the panel's sides with the concentric corner (UIMenu); Android the full row (Material 3's state layer).
   */
  platter: ViewStyle;
  open: ViewStyle;
  mark: ViewStyle;
  icon: ViewStyle;
  slot: ViewStyle;
  text: ViewStyle;
  label: TextStyle;
  subtitle: TextStyle;
  destructiveWords: TextStyle;
  disabledWords: TextStyle;
  sectionTitle: TextStyle;
  divider: ViewStyle;
  focusRing: ViewStyle;
  /**
   * The menu's header and footer (content outside the rows): inset like the rows, so caller content clears the
   * panel's corners (the drawn panel has no padding of its own at the sides, unlike core's `space.s1` surface).
   */
  outsideRows: ViewStyle;
}

export const useDrawnMenuIOSStyles = createStyles(a => {
  const {color: c, space} = a.tokens;
  const body = textStyle(a, 'body');
  const face = fontWeights(a).body.normal;
  const type = (t: {size: number; lineHeight: number}): TextStyle => ({
    ...body,
    ...face,
    fontSize: typeSize(a, t.size),
    lineHeight: typeSize(a, t.lineHeight),
  });
  return {
    surface: {
      backgroundColor: elevatedSurface(a, 1, c.backgroundPopover),
      borderRadius: UI.containerRadius,
      paddingVertical: UI.containerPaddingBlock,
      minWidth: UI.minWidth,
      ...shadowStyle(a.tokens.shadow.high),
    },
    surfaceInFlow: {
      alignSelf: 'flex-start',
      backgroundColor: c.backgroundPopover,
      borderRadius: UI.containerRadius,
      paddingVertical: UI.containerPaddingBlock,
      minWidth: UI.minWidth,
      marginTop: space.s1,
      ...shadowStyle(a.tokens.shadow.high),
    },
    rows: {alignSelf: 'stretch'},
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      minHeight: a.scaled(UI.rowMinHeight),
      paddingVertical: UI.rowPaddingBlock,
      paddingStart: UI.rowPaddingStart,
      paddingEnd: UI.rowPaddingEnd,
      gap: UI.columnGap,
    },
    rowWithMark: {paddingStart: UI.markRowPaddingStart},
    platter: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: UI.highlightInset,
      end: UI.highlightInset,
      borderRadius: concentricRadius(UI.containerRadius, UI.highlightInset),
    },
    open: {backgroundColor: c.overlayHover},
    mark: {
      width: a.scaled(UI.markColumn),
      marginEnd: UI.markGap - UI.columnGap,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    icon: {
      width: a.scaled(UI.iconColumn),
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    slot: {flexShrink: 0, alignItems: 'center', justifyContent: 'center'},
    text: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    label: {...type(UI.type.title), color: c.textPrimary},
    subtitle: {...type(UI.type.subtitle), color: c.textSecondary},
    destructiveWords: {color: destructiveText(a)},
    disabledWords: {color: c.textDisabled},
    sectionTitle: {
      ...type(UI.type.sectionTitle),
      color: c.textSecondary,
      paddingStart: UI.rowPaddingStart,
      paddingEnd: UI.rowPaddingEnd,
      paddingTop: space.s2,
      paddingBottom: space.s1,
    },
    divider: {
      alignSelf: 'stretch',
      height: a.tokens.size.borderWidth,
      backgroundColor: a.border(),
      marginVertical: UI.containerPaddingBlock,
      marginHorizontal: UI.separatorInset,
    },
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    // The rows' own start and end insets, so a header line starts where the row titles and section titles do.
    outsideRows: {
      alignSelf: 'stretch',
      paddingStart: UI.rowPaddingStart,
      paddingEnd: UI.rowPaddingEnd,
      paddingVertical: space.s1,
    },
  } satisfies DrawnMenuStyles;
});

export const useDrawnMenuAndroidStyles = createStyles(a => {
  const {color: c, space} = a.tokens;
  const body = textStyle(a, 'body');
  const weights = fontWeights(a).body;
  const type = (
    t: {size: number; lineHeight: number},
    face: TextStyle,
  ): TextStyle => ({
    ...body,
    ...face,
    fontSize: typeSize(a, t.size),
    lineHeight: typeSize(a, t.lineHeight),
  });
  return {
    surface: {
      backgroundColor: c.backgroundPopover,
      borderRadius: M3.containerRadius,
      paddingVertical: M3.containerPaddingBlock,
      minWidth: M3.minWidth,
      maxWidth: M3.maxWidth,
      ...shadowStyle(a.tokens.shadow.low),
    },
    surfaceInFlow: {
      alignSelf: 'flex-start',
      backgroundColor: c.backgroundPopover,
      borderRadius: M3.containerRadius,
      paddingVertical: M3.containerPaddingBlock,
      minWidth: M3.minWidth,
      maxWidth: M3.maxWidth,
      marginTop: space.s1,
      ...shadowStyle(a.tokens.shadow.low),
    },
    rows: {alignSelf: 'stretch'},
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      minHeight: a.scaled(M3.rowMinHeight),
      paddingHorizontal: M3.rowPaddingInline,
      gap: M3.iconGap,
    },
    rowWithMark: {},
    platter: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
    open: {backgroundColor: c.overlayHover},
    mark: {flexShrink: 0, alignItems: 'center', justifyContent: 'center'},
    icon: {flexShrink: 0, alignItems: 'center', justifyContent: 'center'},
    slot: {flexShrink: 0, alignItems: 'center', justifyContent: 'center'},
    text: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    label: {...type(M3.type.label, weights.medium), color: c.textPrimary},
    subtitle: {
      ...type(M3.type.supporting, weights.normal),
      color: c.textSecondary,
    },
    destructiveWords: {color: destructiveText(a)},
    disabledWords: {color: c.textDisabled},
    sectionTitle: {
      ...type(M3.type.supporting, weights.medium),
      color: c.textSecondary,
      paddingHorizontal: M3.rowPaddingInline,
      paddingVertical: space.s2,
    },
    divider: {
      alignSelf: 'stretch',
      height: a.tokens.size.borderWidth,
      backgroundColor: a.border(),
      marginVertical: M3.dividerMarginBlock,
    },
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    outsideRows: {
      alignSelf: 'stretch',
      paddingHorizontal: M3.rowPaddingInline,
      paddingVertical: space.s1,
    },
  } satisfies DrawnMenuStyles;
});
