// Copyright (c) Meta Platforms, Inc. and affiliates.

// TableSelectionToolbar styles (rn-library.md section 4; proposal B §2.2). Core's TableSelectionToolbar is a Toolbar,
// which is a Section: the surface takes Section's variant colours (`section` = backgroundSurface, `muted` =
// backgroundMuted, `transparent` none) and no radius (Section is square); padding is Toolbar's `space.s2` block padding
// at every size and Section's default `space.s4` inline padding; members sit `space.s1` apart (Toolbar's default
// `gap={1}`). The member height follows `size` through the Buttons inside. The count is label text in textPrimary.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';
import type {TableSelectionToolbarCoreProps} from './TableSelectionToolbar.contract';

type Variant = NonNullable<TableSelectionToolbarCoreProps['variant']>;
type Size = NonNullable<TableSelectionToolbarCoreProps['size']>;

export const useTableSelectionToolbarStyles = createStyles(a => {
  const {space, color: c} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      alignSelf: 'stretch',
    },
    variant: {
      section: {backgroundColor: c.backgroundSurface},
      muted: {backgroundColor: c.backgroundMuted},
      transparent: {},
    } satisfies Record<Variant, ViewStyle>,
    size: {
      sm: {
        paddingVertical: space.s2,
        paddingHorizontal: space.s4,
        gap: space.s1,
      },
      md: {
        paddingVertical: space.s2,
        paddingHorizontal: space.s4,
        gap: space.s1,
      },
      lg: {
        paddingVertical: space.s2,
        paddingHorizontal: space.s4,
        gap: space.s1,
      },
    } satisfies Record<Size, ViewStyle>,
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space.s1,
    },
    spacer: {flexGrow: 1},
    count: {...textStyle(a, 'label'), color: c.textPrimary},
  };
});
