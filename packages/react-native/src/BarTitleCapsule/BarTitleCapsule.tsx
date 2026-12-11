// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarTitleCapsule — a navigation bar's title as a glass capsule with an optional leading picture, as Messages draws a
 * conversation's contact on iOS 26.
 * @input label, leading (an Avatar at `xsm`, a glyph: its own fixed size, decorative), accessibilityLabel,
 *   accessibilityHint, onClick / onPress (opens what the title names, such as contact details); id/isHidden on the root
 * @output iOS: a chrome-glass capsule (GlassSurface; interactive glass when it presses) 36 pt tall, centred in the bar's
 *   44 pt target, the leading picture then one line of words in the bar title's type at the default text size at every
 *   text size (UINavigationBar's title; a long press shows the large content viewer), truncated at the end. Under Reduce
 *   Transparency and Increase Contrast the glass paints the solid surface (Increase Contrast with its strong edge), as
 *   every chrome glass. Android: the same row with no glass (Material 3's top app bar title), a 48 dp target. With a
 *   press it is a button (named by `accessibilityLabel` ?? `label`, with the hint); without one, the screen's heading.
 * @position An AppHeader's title position (`titleContent`), or any drawn bar's centre
 * Composition: BarButton's press target (BarTarget: the whole 44 pt target around a smaller drawing, the pressed overlay
 *   on the drawing, the large content viewer) and GlassSurface. Inside the AppHeader's invisible measuring copy
 *   (BarTitleMeasureContext) it draws a plain stand-in of the same size, no glass and no press.
 */
import React from 'react';
import {Text as RNText, View, useWindowDimensions} from 'react-native';
import {BarTarget, HiddenWrapper} from '../BarButton/internal/target';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {BarTitleMeasureContext} from '../internal/barTitleMeasure';
import {LargeContentGlyph, largeContentProps} from '../internal/largeContent';
import {pressHandler} from '../internal/pressProps';
import {
  GlassSurface,
  glassEdgeWidth,
  useGlassPaint,
} from '../platform/capabilities/GlassSurface';
import {isIOS} from '../platform/constants';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {atDefaultTextSize, textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {BarTitleCapsuleCoreProps} from './BarTitleCapsule.contract';
import {
  BAR_TITLE_CAPSULE_HEIGHT,
  useBarTitleCapsuleStyles,
} from './BarTitleCapsule.styles';

/** @deprecated BarTitleCapsule is becoming AppHeader's internal capsule title, not a public component: pass it as AppHeader `titleContent` until the AppHeader title option replaces it. Removed in 0.8.0. */
export type BarTitleCapsuleProps = BarTitleCapsuleCoreProps & RNBaseProps;

/** @deprecated BarTitleCapsule is becoming AppHeader's internal capsule title, not a public component: pass it as AppHeader `titleContent` until the AppHeader title option replaces it. Removed in 0.8.0. */
export function BarTitleCapsule(
  props: BarTitleCapsuleProps,
): React.JSX.Element {
  const {
    label,
    leading,
    accessibilityLabel,
    accessibilityHint,
    onClick: onClickProp,
    onPress,
    ...base
  } = props;
  useInspectable('BarTitleCapsule', base);
  const a = useAstryx();
  const s = useBarTitleCapsuleStyles();
  const ios = isIOS();
  const {fontScale} = useWindowDimensions();
  const isMeasuring = React.useContext(BarTitleMeasureContext);
  const paintState = useGlassPaint();
  const onClick = pressHandler(onPress, onClickProp);
  const id = base.id;
  const name =
    accessibilityLabel !== undefined && accessibilityLabel !== ''
      ? accessibilityLabel
      : label;

  const row = (
    <View style={[s.row, leading === undefined && s.rowWords]}>
      {leading !== undefined ? (
        <View
          style={s.leading}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {/* A library Icon here is also the Large Content Viewer's image (iOS; one Icon: with several, the last wins). */}
          <LargeContentGlyph>{leading}</LargeContentGlyph>
        </View>
      ) : null}
      {/* iOS: the bar title's size at every text size (UINavigationBar's); Android's top app bar title grows (Material's). */}
      <RNText
        style={
          ios ? [s.title, atDefaultTextSize(a, s.title, fontScale)] : s.title
        }
        numberOfLines={1}
        {...(ios ? null : textRamp({heading: 3}))}>
        {label}
      </RNText>
    </View>
  );
  const drawing =
    ios && !isMeasuring ? (
      <GlassSurface
        paintState={paintState}
        isInteractive={onClick !== undefined}
        cornerRadius="capsule"
        style={s.capsule}
        {...(id !== undefined ? {testID: `${id}-glass`} : null)}>
        {row}
      </GlassSurface>
    ) : (
      // The measuring stand-in lays out like the glass it stands for, edge included (Reduce Transparency and Increase
      // Contrast draw a 1 pt edge on the solid paint), so the bar's centring and width cap match the drawn capsule.
      <View
        style={[
          s.capsule,
          ios && isMeasuring
            ? {
                borderWidth: glassEdgeWidth(
                  a,
                  paintState,
                  onClick !== undefined,
                ),
                borderColor: 'transparent',
              }
            : null,
        ]}>
        {row}
      </View>
    );

  const baseProps = baseTargetProps(base);
  const hidden = baseProps.accessibilityElementsHidden === true;
  if (isMeasuring) return <View style={s.target}>{drawing}</View>;
  if (onClick !== undefined) {
    return (
      <HiddenWrapper
        hidden={hidden}
        style={{...s.target, ...baseProps.style}}
        hostRef={baseProps.ref}>
        <BarTarget
          drawnSide={BAR_TITLE_CAPSULE_HEIGHT}
          drawnRadius={BAR_TITLE_CAPSULE_HEIGHT / 2}
          onClick={onClick}
          label={name}
          hint={accessibilityHint}
          largeContentTitle={label}
          id={id}
          nativeID={baseProps.nativeID}
          hasGlassResponse={paintState.paint === 'glass'}
          style={s.target}>
          {drawing}
        </BarTarget>
      </HiddenWrapper>
    );
  }
  return (
    <View
      {...baseProps}
      accessible
      accessibilityRole="header"
      accessibilityLabel={name}
      {...(ios ? largeContentProps(label) : null)}
      style={[s.target, baseProps.style]}>
      {drawing}
    </View>
  );
}
