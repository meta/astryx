// Copyright (c) Meta Platforms, Inc. and affiliates.

// ButtonGroup styles (rn-library.md section 4; proposal B §2.2). Shared by ToggleButtonGroup (its `spaced` row, below).
// The group is one surface: rounded with the buttons' `radius.element`, clipped so only its outer corners are round, members joined
// with no gap and a `size.borderWidth` seam (each later member's leading border) in the theme border colour (Increase Contrast: emphasized) between
// them. A group's elevation is one shadow under the whole surface (core: "lifts them as a unit").
import type {ViewStyle} from 'react-native';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import type {ButtonGroupCoreProps} from './ButtonGroup.contract';

type Elevation = NonNullable<ButtonGroupCoreProps['elevation']>;

export const useButtonGroupStyles = createStyles(a => {
  const radius = a.tokens.radius.element;
  const line = a.tokens.size.borderWidth;
  return {
    root: {maxWidth: '100%', borderRadius: radius},
    surface: {borderRadius: radius, overflow: 'hidden'},
    orientation: {
      horizontal: {flexDirection: 'row'},
      vertical: {flexDirection: 'column', alignItems: 'stretch'},
    } satisfies Record<'horizontal' | 'vertical', ViewStyle>,
    // Core draws the seam as each later member's leading border (`groupStyles.horizontal`: `borderInlineStart`, vertical:
    // `borderBlockStart`, `size.borderWidth` in `color.border`); each member draws it from these values (GroupFrame's
    // context, `connectedSeamStyle`), so it is as tall as the member, not the row.
    divider: {
      horizontal: {
        alignSelf: 'stretch',
        borderStartWidth: line,
        borderStartColor: a.border(),
      },
      vertical: {
        alignSelf: 'stretch',
        borderTopWidth: line,
        borderTopColor: a.border(),
      },
    } satisfies Record<'horizontal' | 'vertical', ViewStyle>,
    /** Core `groupStyles.onSolidHorizontal/Vertical`: the seam before a primary or destructive member. */
    dividerOnSolid: {
      horizontal: {borderStartColor: a.tokens.color.onAccent},
      vertical: {borderTopColor: a.tokens.color.onAccent},
    } satisfies Record<'horizontal' | 'vertical', ViewStyle>,
    // ToggleButtonGroup (core ToggleButtonGroup `styles.group` / `styles.vertical`): no surface, members `spacing-1` apart.
    spacedRoot: {maxWidth: '100%'},
    spaced: {
      horizontal: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: a.tokens.space.s1,
      },
      vertical: {
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: a.tokens.space.s1,
      },
    } satisfies Record<'horizontal' | 'vertical', ViewStyle>,
    // Large text (AX1 and up): a spaced row wraps, so a toggle that does not fit starts a new line instead of every label
    // being squeezed to a few letters ("Descrip…", "Co…"), as SegmentedControl's track wraps.
    spacedWrap: {flexWrap: 'wrap'} satisfies ViewStyle,
    shadow: {
      none: {},
      low: shadowStyle(a.tokens.shadow.low),
      med: shadowStyle(a.tokens.shadow.med),
      high: shadowStyle(a.tokens.shadow.high),
    } satisfies Record<Elevation, ViewStyle>,
  };
});
