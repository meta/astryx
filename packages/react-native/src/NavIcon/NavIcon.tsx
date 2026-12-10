// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NavIcon — a circular accent badge around an icon that identifies a section or app (core NavIcon).
 * @input icon (an Icon or similarly sized node); id/isHidden
 * @output A View circle in the accent colour holding the icon, drawn in `onAccent` at the small slot size
 * @position In navigation headings (SideNavHeading, TopNavHeading, PageNavHeader)
 * RN/system control: none fits: a plain `View` (no system "app icon badge" view); display only, never a press target
 *   (core: not a button). Decorative: the icon is hidden from screen readers unless it carries its own label.
 * Composition: publishes `onAccent` through SurroundingText and the slot size through SlotSizeContext, so a child
 *   Icon with no colour or size of its own reads them.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import type {NavIconCoreProps} from './NavIcon.contract';
import {NAV_ICON_SLOT, useNavIconStyles} from './NavIcon.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type NavIconProps = NavIconCoreProps & RNBaseProps;

export function NavIcon({icon, ...base}: NavIconProps): React.JSX.Element {
  useInspectable('NavIcon', base);
  const s = useNavIconStyles();
  const baseProps = baseTargetProps(base);
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <SlotSizeContext.Provider value={NAV_ICON_SLOT}>
        <SurroundingText color={s.ink.color}>{icon}</SurroundingText>
      </SlotSizeContext.Provider>
    </View>
  );
}
