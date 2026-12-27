// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Menu row styles (rn-library.md section 4; proposal B §2.2): the one table every menu row reads — DropdownMenuItem,
 * DropdownMenuCheckboxItem, DropdownMenuRadioItem and the DropdownMenuSubMenu trigger row (their `.styles.ts` re-export
 * it), plus the Back row of a drilled-in view. Densities: `sm`/`md`/`lg` are core's item sizes (ContextMenu `size`;
 * core DropdownMenuItem `itemSizeStyles` over Item's root): block padding `space.s1`/`s1_5`/`s2`, inline `space.s2`,
 * a `space.s2` gap, and a floor of the theme's element heights grown with the text size (core's rows reach exactly
 * those heights from padding plus one body line; React Native keeps them as a minHeight); `touch` is the spacious row
 * of the bottom-sheet presentation (core's touch action list: a spacious ListItem, whose density sets the inline inset
 * `--_item-inset-inline`): block and inline `space.s3`, Item's `space.s2` gap, over the lg height. Words: body text in `color.textPrimary` (core Item's label), description supporting text in
 * `color.textSecondary`; destructive rows draw both (and the icon, through SurroundingText) in `color.textError`;
 * disabled rows in `color.textDisabled` (a colour, never opacity). Anchored rows are rounded concentrically inside the
 * menu (core: `--_dropdown-menu-radius` − `--_dropdown-menu-padding`, `radius.container` − `space.s1`, never below 0);
 * touch rows by `radius.element` (core Item). The pressed and hovered fills are the platform press feedback
 * (`color.overlayPressed` / `overlayHover`).
 * Library additions (gap wave 4): a `glyph` (emoji or short text) is drawn at the icon's size (Icon `sm` in a list row,
 * `lg` in a row cell; as text it grows with the text size); a row cell (DropdownMenuGroup `layout="row"`) is an equal share of the row, `size.elementLg`
 * tall grown with the text size, rounded `radius.element`, holding only the icon or glyph.
 */
import {destructiveText, selectionRing} from '../theme/contrast';
import type {TextStyle, ViewStyle} from 'react-native';
import type {SlotSize} from '../internal/size';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {createStyles} from '../styles/createStyles';
import {selectionFill} from '../internal/selection';
import {textStyle} from '../theme/typography';

export type MenuRowDensity = 'sm' | 'md' | 'lg' | 'touch';

/** Start icons are core's Icon `sm` at every density (the touch action list renders them `sm` too). */
export const MENU_ROW_ICON_SLOT: Readonly<Record<MenuRowDensity, SlotSize>> = {
  sm: 'sm',
  md: 'sm',
  lg: 'sm',
  touch: 'sm',
};

/** The ring a checked row cell draws (dp); every cell reserves it. */
const SELECTED_RING_WIDTH = 2;

export const useDropdownMenuItemStyles = createStyles(a => {
  const {space, size, color: c, radius} = a.tokens;
  const label = textStyle(a, 'body');
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      borderRadius: Math.max(0, radius.container - space.s1),
    },
    density: {
      sm: {
        minHeight: a.scaled(size.elementSm),
        paddingVertical: space.s1,
        paddingHorizontal: space.s2,
        gap: space.s2,
      },
      md: {
        minHeight: a.scaled(size.elementMd),
        paddingVertical: space.s1_5,
        paddingHorizontal: space.s2,
        gap: space.s2,
      },
      lg: {
        minHeight: a.scaled(size.elementLg),
        paddingVertical: space.s2,
        paddingHorizontal: space.s2,
        gap: space.s2,
      },
      touch: {
        minHeight: a.scaled(size.elementLg),
        paddingVertical: space.s3,
        paddingHorizontal: space.s3,
        gap: space.s2,
        borderRadius: radius.element,
      },
    } satisfies Record<MenuRowDensity, ViewStyle>,
    /**
     * Checkbox and radio rows of an anchored menu: core draws them on Item's default `balanced` density, with no menu
     * size step (DropdownMenuCheckboxItem/RadioItem take only Item's root), so their block padding is `space.s2` at
     * every menu size. Not applied to `touch` (the touch action list's spacious rows).
     */
    checkRow: {paddingVertical: space.s2},
    /**
     * NavHeadingMenuItem rows (core NavHeadingMenuItem `styles.root` + `sizeStyles`): `radius.element`, a `space.s2`
     * gap and the nav sizes' padding (block/inline sm `s1`/`s2`, md `s2`/`s2`, lg `s3`/`s3`), over the density's
     * minHeight. Words are the shared label/description leaves (core: Text body and supporting). Not applied in the
     * sheet (`touch`).
     */
    nav: {
      sm: {
        paddingVertical: space.s1,
        paddingHorizontal: space.s2,
        gap: space.s2,
        borderRadius: radius.element,
      },
      md: {
        paddingVertical: space.s2,
        paddingHorizontal: space.s2,
        gap: space.s2,
        borderRadius: radius.element,
      },
      lg: {
        paddingVertical: space.s3,
        paddingHorizontal: space.s3,
        gap: space.s2,
        borderRadius: radius.element,
      },
    } satisfies Record<Exclude<MenuRowDensity, 'touch'>, ViewStyle>,
    /** A sub-menu trigger whose rows are shown (core DropdownMenuSubMenu `triggerStyles.open`). */
    open: {backgroundColor: c.overlayHover},
    slot: {flexShrink: 0, alignItems: 'center', justifyContent: 'center'},
    text: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    label: {...label, color: c.textPrimary},
    description: {...textStyle(a, 'supporting'), color: c.textSecondary},
    destructiveWords: {color: destructiveText(a)} satisfies TextStyle,
    disabledWords: {color: c.textDisabled} satisfies TextStyle,
    // Every cell has the selection ring's width (transparent until checked), so checking one moves nothing. At least as
    // wide as it is tall: with only a share of the row (flexBasis 0) seven reaction cells in a menu's minimum width were
    // narrower than an emoji at this size and clipped it; a minimum width lets the row widen the menu instead.
    cell: {
      flexGrow: 1,
      flexBasis: 0,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: a.scaled(size.elementLg),
      minHeight: a.scaled(size.elementLg),
      borderRadius: radius.element,
      borderWidth: SELECTED_RING_WIDTH,
      borderColor: 'transparent',
    } satisfies ViewStyle,
    /**
     * A checked row cell (a checkable reaction): the selection fill (a selected chip's) inside the accent ring
     * (theme/contrast selectionRing: `accent`, stepped to 3:1 on the menu's backdrops where a theme's accent is pale), the
     * non-text contrast a selected/unselected cue needs (a fill alone did not reach it).
     */
    cellSelected: {
      backgroundColor: selectionFill(a),
      borderColor: selectionRing(a),
    } satisfies ViewStyle,
    glyph: {
      color: c.textPrimary,
      fontSize: ICON_SIZE_DP.sm,
      lineHeight: ICON_SIZE_DP.sm * 1.25,
      textAlign: 'center',
    } satisfies TextStyle,
    cellGlyph: {
      fontSize: ICON_SIZE_DP.lg,
      lineHeight: ICON_SIZE_DP.lg * 1.25,
    } satisfies TextStyle,
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
