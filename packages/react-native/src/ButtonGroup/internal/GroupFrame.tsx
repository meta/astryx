// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/ButtonGroup/internal/GroupFrame.tsx
 * @input A connected group's label, orientation, size, disabled flag, elevation and members
 * @output The group surface shared by ButtonGroup and ToggleButtonGroup
 * @position X5 group pattern (A §4.2, B04's VisuallyHidden GroupSample): the root is not an element; the group name is a
 *   leading VisuallyHidden read first; members stay their own elements. On iOS the root is also a container named by
 *   the label (`role="group"`, `accessibilityLabel`, `accessible={false}`; A2 asked for the group label on iOS);
 *   React Native 0.88 sets no UIAccessibility container type, so whether VoiceOver announces that container name was
 *   not heard: the leading text stays the reachable name. Android keeps the root unlabelled. Members get
 *   their position through withPositions (never cloneElement), the default size through SlotSizeContext, a row or
 *   column StackContext (so B03's Button shrinks in a narrow row) and, when the group owns elevation,
 *   ButtonElevationOwnerContext (B03: buttons drop their own shadow inside a ButtonGroup). Connected members touch, so
 *   each gets a 0 gap toward its neighbours (withNeighbourGaps) and pads no touch area into them.
 * Members: `connected` (ButtonGroup) joins them in one clipped surface with seams; each later member draws its seam
 *   as its own leading border from the group context (`connectedSeamStyle`, core's `borderInlineStart`), so a seam is
 *   as tall as its member, not the row; before a primary or destructive member it is `color.onAccent` (core
 *   `groupStyles.onSolid*`), read from the member's own `variant`. `spaced` (ToggleButtonGroup; core: a plain row of separate toggles `spacing-1` apart; at large text a horizontal row wraps) draws
 *   no surface or seams and provides no connected group (members keep their own corners); the group's disabled flag
 *   reaches toggles through ToggleButtonGroupContext instead.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {ButtonElevationOwnerContext} from '../../Button/internal/group';
import type {RNBaseProps} from '../../contract/base';
import {baseTargetProps} from '../../internal/base';
import {withPositions} from '../../internal/composition';
import {
  ConnectedGroupContext,
  ConnectedGroupReset,
  type ConnectedGroupValue,
} from '../../internal/connectedGroup';
import {withNeighbourGaps} from '../../internal/neighbourGap';
import {SlotSizeContext, type SlotSize} from '../../internal/size';
import {useAstryx} from '../../theme/useAstryx';
import {
  StackContext,
  type StackContextValue,
} from '../../Stack/internal/StackFrame';
import {useContentAlignSelf} from '../../Stack/internal/selfAlign';
import {VisuallyHidden} from '../../VisuallyHidden/VisuallyHidden';
import {useButtonGroupStyles} from '../ButtonGroup.styles';
import {useStackAtLargeText} from '../../platform/useSystemSettings';

const NO_PADDING = {start: 0, end: 0, top: 0, bottom: 0} as const;
const ROW: StackContextValue = {
  flow: 'row',
  alignItems: 'stretch',
  padding: NO_PADDING,
};
const COLUMN: StackContextValue = {
  flow: 'column',
  alignItems: 'stretch',
  padding: NO_PADDING,
};

export interface GroupFrameProps {
  label: string;
  orientation: 'horizontal' | 'vertical';
  size: SlotSize;
  isDisabled: boolean;
  elevation: 'none' | 'low' | 'med' | 'high';
  /** ButtonGroup owns its members' elevation; ToggleButtonGroup members keep their own (core). */
  ownsElevation: boolean;
  /** ToggleButtonGroup members shrink on press; ButtonGroup members do not (core; ConnectedGroupValue). */
  isMemberPressScaled: boolean;
  /** `connected`: one surface with seams (ButtonGroup); `spaced`: separate members `spacing-1` apart (ToggleButtonGroup). */
  members?: 'connected' | 'spaced';
  base: RNBaseProps;
  children: React.ReactNode;
}

export function GroupFrame({
  label,
  orientation,
  size,
  isDisabled,
  elevation,
  ownsElevation,
  isMemberPressScaled,
  members: layout = 'connected',
  base,
  children,
}: GroupFrameProps): React.JSX.Element {
  const s = useButtonGroupStyles();
  const a = useAstryx();
  // Core draws the seam as each later member's leading border; the members draw it from these values
  // (connectedSeamStyle), so a seam is as tall as its member, not the row (a shorter icon button beside a taller one).
  const seamWidth = Number(s.divider.horizontal.borderStartWidth);
  const seamColor = s.divider.horizontal.borderStartColor!;
  const seamSolidColor = s.dividerOnSolid.horizontal.borderStartColor!;
  const group = React.useMemo<ConnectedGroupValue>(
    () => ({
      orientation,
      isDisabled,
      join: 'corners',
      isMemberPressScaled,
      seam: {width: seamWidth, color: seamColor, solidColor: seamSolidColor},
    }),
    [
      orientation,
      isDisabled,
      isMemberPressScaled,
      seamWidth,
      seamColor,
      seamSolidColor,
    ],
  );
  const items = React.Children.toArray(children);
  const members = React.Children.toArray(withPositions(items));
  const selfAlign = useContentAlignSelf();
  const baseProps = baseTargetProps(base);
  const container = Platform.select({
    ios: {role: 'group' as const, accessibilityLabel: label},
    default: null,
  });
  const isConnected = layout === 'connected';
  const wrapsAtLargeText = useStackAtLargeText();
  const content = (
    <SlotSizeContext.Provider value={size}>
      <ButtonElevationOwnerContext.Provider value={ownsElevation}>
        <StackContext.Provider
          value={orientation === 'horizontal' ? ROW : COLUMN}>
          {isConnected
            ? withNeighbourGaps(
                members,
                {
                  flow: orientation === 'horizontal' ? 'row' : 'column',
                  gap: 0,
                  wraps: false,
                  isRTL: a.isRTL,
                },
                true,
              )
            : members}
        </StackContext.Provider>
      </ButtonElevationOwnerContext.Provider>
    </SlotSizeContext.Provider>
  );
  return (
    <View
      accessible={false}
      {...container}
      {...baseProps}
      style={[
        isConnected ? s.root : s.spacedRoot,
        selfAlign,
        s.shadow[elevation],
        baseProps.style,
      ]}>
      <VisuallyHidden>{label}</VisuallyHidden>
      {isConnected ? (
        <View style={[s.surface, s.orientation[orientation]]}>
          <ConnectedGroupContext.Provider value={group}>
            {content}
          </ConnectedGroupContext.Provider>
        </View>
      ) : (
        <View
          style={[
            s.spaced[orientation],
            orientation === 'horizontal' && wrapsAtLargeText && s.spacedWrap,
          ]}>
          <ConnectedGroupReset>{content}</ConnectedGroupReset>
        </View>
      )}
    </View>
  );
}
