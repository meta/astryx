// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SelectableCard — a card that toggles between selected and unselected (core SelectableCard).
 * @input label, isSelected, onChange, isDisabled, children, padding, variant, elevation; id/isHidden
 * @output one Pressable card read as a checkbox named by `label` with its checked/disabled state; selected draws an
 *   accent ring over the elevation shadow and B06's CheckIndicator in the top-end corner
 * @position plan pickers, option grids; use ClickableCard to navigate
 * RN/system control: React Native `Pressable` with Card's token surface. RN `Switch` was considered and rejected: a
 *   card is the whole target and carries content, and a switch is a setting control with its own look.
 * Composition: children render inside the surface; the check is decorative (the state is on the element).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useStrings} from '../i18n/strings';
import {CheckIndicator} from '../Indicator/CheckIndicator';
import {PressableCard} from '../Card/internal/PressableCard';
import {useCardSurface} from '../Card/internal/surface';
import type {SelectableCardCoreProps} from './SelectableCard.contract';
import {useSelectableCardStyles} from './SelectableCard.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type SelectableCardProps = SelectableCardCoreProps & RNBaseProps;

export function SelectableCard({
  label,
  isSelected,
  onChange,
  isDisabled = false,
  children,
  padding,
  variant = 'default',
  elevation = 'none',
  ...base
}: SelectableCardProps): React.JSX.Element {
  useInspectable('SelectableCard', base, variant);
  const s = useSelectableCardStyles();
  const strings = useStrings();
  const surface = useCardSurface({variant, elevation, padding, isSelected});
  return (
    <PressableCard
      component="SelectableCard"
      label={composeLabel(strings, [label])}
      role="checkbox"
      state={{checked: isSelected}}
      isDisabled={isDisabled}
      onActivate={() => onChange(!isSelected)}
      baseProps={baseTargetProps(base)}
      frame={surface.frame}>
      {surface.content(children)}
      <View style={s.check} pointerEvents="none">
        <CheckIndicator
          state={isSelected ? 'checked' : 'unchecked'}
          isDisabled={isDisabled}
        />
      </View>
    </PressableCard>
  );
}
