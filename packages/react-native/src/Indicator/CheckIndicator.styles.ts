// Copyright (c) Meta Platforms, Inc. and affiliates.

// CheckIndicator styles (rn-library.md section 4; proposal B §2.2). Core (CheckIndicator.tsx at the pinned checkout):
// the glyph is Icon `check` at size sm for both indicator sizes, coloured `accent` (disabled: Icon's `disabled`);
// the children slot is a box of that icon size so a Spinner standing in for the mark does not move the row.
import type {TextStyle} from 'react-native';
import type {IconProps} from '../Icon/Icon';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {createStyles} from '../styles/createStyles';
import type {IndicatorSize} from './CheckboxIndicator.styles';

/** Core `iconSizeForIndicator`. */
export const CHECK_ICON_SIZE: Readonly<
  Record<IndicatorSize, NonNullable<IconProps['size']>>
> = {sm: 'sm', md: 'sm'};

export const useCheckIndicatorStyles = createStyles(a => ({
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: a.scaled(ICON_SIZE_DP.sm),
    height: a.scaled(ICON_SIZE_DP.sm),
  },
  ink: {
    enabled: {color: a.tokens.color.accent},
    disabled: {color: a.tokens.color.iconDisabled},
  } satisfies Record<string, TextStyle>,
}));
