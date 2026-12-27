// Copyright (c) Meta Platforms, Inc. and affiliates.

// Toolbar styles (rn-library.md section 4; proposal B §2.2). Core builds Toolbar on Section: variants are Section's
// backgrounds (`section` = `color.backgroundSurface`, `muted` = `color.backgroundMuted`, `transparent` none); dividers
// are Section's 1 px `color.border` rules on logical edges (TOOLBAR_DIVIDER_WIDTH); padding is Section's default inline
// step (`space.s4`) and the toolbar's block padding (`space.s2` at every size). Height: core sizes the toolbar with its
// members, so the minimum is the theme's element height for the size (grown with the text size) plus that block padding
// above and below. Slot gaps are the `gap` spacing step (core default 1); the slots themselves are spread apart with no
// gap of their own (core: a space-between row or a 1fr auto 1fr grid).
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {ToolbarCoreProps} from './Toolbar.contract';

/** core Section `dividerStyles`: a literal `1px` rule (not the theme border width). */
export const TOOLBAR_DIVIDER_WIDTH = 1;

type Size = NonNullable<ToolbarCoreProps['size']>;

export const useToolbarStyles = createStyles(a => {
  const {space, size, color: c} = a.tokens;
  const height = (element: number): ViewStyle => ({
    minHeight: a.scaled(element) + 2 * space.s2,
  });
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      paddingHorizontal: space.s4,
      paddingVertical: space.s2,
    },
    size: {
      sm: height(size.elementSm),
      md: height(size.elementMd),
      lg: height(size.elementLg),
    } satisfies Record<Size, ViewStyle>,
    variant: {
      section: {backgroundColor: c.backgroundSurface},
      muted: {backgroundColor: c.backgroundMuted},
      transparent: {},
    },
    divider: {
      top: {borderTopColor: c.border, borderTopWidth: TOOLBAR_DIVIDER_WIDTH},
      bottom: {
        borderBottomColor: c.border,
        borderBottomWidth: TOOLBAR_DIVIDER_WIDTH,
      },
      start: {
        borderStartColor: c.border,
        borderStartWidth: TOOLBAR_DIVIDER_WIDTH,
      },
      end: {borderEndColor: c.border, borderEndWidth: TOOLBAR_DIVIDER_WIDTH},
    },
    slot: {flexDirection: 'row', alignItems: 'center', minWidth: 0},
    /** Large text: the slots wrap below one another (the end slot keeps its members at the end), `space.s2` apart. */
    wrapRoot: {flexWrap: 'wrap', rowGap: space.s2},
    /** Large text: a slot's members wrap too, each at its own width, and the end slot grows to keep them at the end. */
    wrapSlot: {flexWrap: 'wrap', flexGrow: 1, flexShrink: 0, maxWidth: '100%'},
    slots: {
      split: {
        start: {flexGrow: 1, flexShrink: 1, justifyContent: 'flex-start'},
        center: {},
        end: {flexShrink: 0, justifyContent: 'flex-end'},
      },
      // Equal sides from nothing (zero basis and width): under React Native's Yoga a side still started from its content's
      // width, so the wider side (Badge + More) took more of the row and pushed the centred title off the centre line
      // (device review). A side's members may overflow its half rather than move the centre.
      centered: {
        start: {
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 0,
          width: 0,
          justifyContent: 'flex-start',
        },
        center: {flexShrink: 0, justifyContent: 'center'},
        end: {
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 0,
          width: 0,
          justifyContent: 'flex-end',
        },
      },
    },
    /** Doc-site examples only. */
    sample: {
      title: {color: c.textPrimary},
      column: {gap: space.s4},
    },
  };
});
