// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenu styles (rn-library.md section 4; proposal B §2.2): the trigger's chevron, the open menu's inside and
 * its anchored surface metrics. The trigger reuses B03's Button tables (one press-control look) and the anchored box
 * is B09's floating surface (`color.backgroundPopover`, `radius.container`, `shadow.low`, no border). Core values:
 * the menu padding is `space.s1` (`--_dropdown-menu-padding`), its rows `space.s0_5` apart (core `dropdown`/`menu`
 * gap; the touch list's List gap too); with core's look the popover rows stop at 300 dp unless
 * `menuMaxHeight` lifts it (a platform look — UIMenu, Material 3 — grows to the room beside the anchor instead,
 * internal/MenuSurface); the popover is at least as wide as its trigger (core default) and a sub-menu flyout at
 * least 160 dp (DropdownMenuSubMenu `menuWidth` default), the same minimum ContextMenu's 160px `menuWidth` default
 * gives. The sheet heading is label text, semibold, in `color.textSecondary`.
 */
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const MENU_METRICS = {
  maxHeight: 300,
  flyoutMinWidth: 160,
  contextMinWidth: 160,
} as const;

export const useDropdownMenuStyles = createStyles(a => {
  const {space, color: c} = a.tokens;
  return {
    surfacePadding: {padding: space.s1},
    level: {},
    hiddenLevel: {display: 'none'},
    rows: {alignSelf: 'stretch', gap: space.s0_5},
    rowsContent: {flexGrow: 1},
    /** The anchored rows' scroll view does not grow (internal/MenuViews HuggingScroll sets its height to the rows'). */
    rowsScroll: {flexGrow: 0},
    sheetTitle: {
      ...textStyle(a, 'label'),
      ...fontWeights(a).body.semibold,
      color: c.textSecondary,
      paddingHorizontal: space.s3,
      paddingBottom: space.s2,
    },
    chevron: {flexShrink: 0},
    /**
     * TitleMenu's trigger (library addition): a navigation title that opens a menu, as
     * UIKit's `titleMenu` draws it — the title words with a small chevron after them, no fill or border; the press
     * feedback is the row overlay. Inline: the navigation bar's title (heading 4, the `headline` ramp); large: the large
     * title (heading 1). The chevron is the secondary ink.
     */
    titleTrigger: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      minHeight: a.scaled(MIN_TOUCH_TARGET),
      paddingHorizontal: space.s1,
      borderRadius: a.tokens.radius.element,
      maxWidth: '100%',
    },
    titleWords: {
      inline: {
        ...textStyle(a, {heading: 4}),
        color: c.textPrimary,
        flexShrink: 1,
      },
      large: {
        ...textStyle(a, {heading: 1}),
        color: c.textPrimary,
        flexShrink: 1,
      },
    },
    titleChevron: {flexShrink: 0, color: c.textSecondary},
    /** Doc-site examples only. */
    sample: {
      row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space.s3,
        paddingVertical: space.s4,
      },
      column: {gap: space.s2},
      field: {
        ...textStyle(a, 'supporting'),
        color: c.textSecondary,
        paddingHorizontal: space.s3,
        paddingVertical: space.s2,
      },
    },
  };
});
