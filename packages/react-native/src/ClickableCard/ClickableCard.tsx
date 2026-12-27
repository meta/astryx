// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ClickableCard — a whole card that navigates or acts when pressed (core ClickableCard).
 * @input label, onClick, href, isDisabled, children, padding, variant, elevation, onLongPress (gap
 *   wave 2: the shared press controller consumes the hold, so the release does not also activate; R1–R4); id/isHidden
 * @output one Pressable card read as a single element named by `label`: link with an accepted href, else button;
 *   disabled stays focusable and is announced as disabled
 * @position product tiles, dashboards, navigation grids
 * RN/system control: React Native `Pressable` with Card's token surface; no system card control exists in React Native
 *   core. The href opens through LinkProvider (useOpenURL) after onClick; a rejected href opens nothing.
 * Composition: children render inside the surface as given; nested press controls keep their own touches.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {useStrings} from '../i18n/strings';
import {PressableCard} from '../Card/internal/PressableCard';
import {useCardSurface} from '../Card/internal/surface';
import type {ClickableCardCoreProps} from './ClickableCard.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';

export type ClickableCardProps = ClickableCardCoreProps & RNBaseProps;

export function ClickableCard({
  label,
  onClick: onClickProp,
  onPress,
  href,
  isDisabled = false,
  children,
  padding,
  variant = 'default',
  elevation = 'none',
  onLongPress,
  ...base
}: ClickableCardProps): React.JSX.Element {
  useInspectable('ClickableCard', base, variant);
  const onClick = pressHandler(onPress, onClickProp);
  const strings = useStrings();
  const openURL = useOpenURL();
  const surface = useCardSurface({variant, elevation, padding});
  const accepted = href !== undefined && isAcceptedHref(href);
  return (
    <PressableCard
      component="ClickableCard"
      label={composeLabel(strings, [label])}
      role={accepted && !isDisabled ? 'link' : 'button'}
      state={{}}
      isDisabled={isDisabled}
      onActivate={() => {
        onClick?.();
        if (accepted) {
          openURL(href);
        }
      }}
      // a11y-alternative: PressableCard gives the card the standard `longpress` action running this same handler.
      onLongPress={onLongPress}
      baseProps={baseTargetProps(base)}
      frame={surface.frame}>
      {surface.content(children)}
    </PressableCard>
  );
}
