// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The floating map controls, top trailing: one capsule of two buttons — locate (a toggle: the map follows your position
 * until you pan it; one name, its state as `selected`, the glyph in the accent colour while following) and map type
 * (a Popover holding a RadioList of Standard, Toned and Transit). Drawn as the FloatingControls recipe (G31b): a capsule with the medium shadow, divided buttons at the
 * platform touch-target size, the library's press feedback and the library's `location` and `layers` icons. The capsule
 * is the floating controls layer Apple reserves glass for, so it paints as a library material surface
 * (`useSurfaceMaterial` + `MaterialBackdrop`: the engine's glass where available, a translucent popover fill otherwise,
 * the opaque popover fill under Reduce Transparency or when the app keeps surfaces opaque). On a phone the map-type
 * choice presents as a sheet, on a regular width as a popover (`presentation="adaptive"`; rulebook R14).
 *
 * Hidden while the sheet is at its full detent (it covers this band) and while navigating (the banner holds it).
 * No compass: the map never rotates.
 *
 * The capsule and its glyphs keep their size at every text size (as the system Maps' controls do), so each button
 * carries the iOS Large Content Viewer (a long press at an accessibility text size shows its glyph and name enlarged).
 */
import React from 'react';
import {Animated, I18nManager, View} from 'react-native';
import {
  Icon,
  MaterialBackdrop,
  Popover,
  RadioList,
  RadioListItem,
  useAstryx,
  useInsets,
  useSurfaceMaterial,
} from '@astryxdesign/react-native';
import {largeContentProps} from '@astryxdesign/react-native';
import {
  FLOATING_CONTROL_DP,
  Pressable,
  useMotion,
  usePressFeedback,
} from '@astryxdesign/react-native';
import type {Rect} from './geo';
import type {MapType} from './state';
import {STRINGS} from './strings';
import {useMapsStyles} from './styles';

const MAP_TYPES: readonly MapType[] = ['standard', 'toned', 'transit'];

/** Where the controls' capsule stands on screen (top trailing, two buttons and a divider): the map keeps results clear of it. */
export function controlsFrame(
  a: ReturnType<typeof useAstryx>,
  insetTop: number,
  viewportWidth: number,
): Rect {
  const {space, size} = a.tokens;
  const x = I18nManager.isRTL
    ? space.s4
    : viewportWidth - space.s4 - FLOATING_CONTROL_DP;
  return {
    x,
    y: insetTop + space.s3,
    width: FLOATING_CONTROL_DP,
    height: FLOATING_CONTROL_DP * 2 + size.borderWidth,
  };
}

export interface MapControlsProps {
  isVisible: boolean;
  isFollowing: boolean;
  mapType: MapType;
  onLocate: () => void;
  onMapType: (type: MapType) => void;
}

function ControlButton({
  label,
  isSelected,
  onPress,
  children,
  testID,
}: {
  label: string;
  isSelected?: boolean;
  onPress?: () => void;
  children: React.ReactNode;
  testID: string;
}): React.JSX.Element {
  const s = useMapsStyles();
  const feedback = usePressFeedback(s.controlStack.borderRadius as number);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...largeContentProps(label)}
      accessibilityState={
        isSelected === undefined ? undefined : {selected: isSelected}
      }
      android_ripple={feedback.androidRipple}
      onPress={onPress}
      style={s.controlButton}>
      {state => (
        <>
          {children}
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

export function MapControls({
  isVisible,
  isFollowing,
  mapType,
  onLocate,
  onMapType,
}: MapControlsProps): React.JSX.Element {
  const a = useAstryx();
  const s = useMapsStyles();
  const insets = useInsets();
  const motion = useMotion();
  const paint = useSurfaceMaterial();
  const [isMenuOpen, setMenuOpen] = React.useState(false);
  const [opacity] = React.useState(() => new Animated.Value(isVisible ? 1 : 0));
  React.useEffect(() => {
    Animated.timing(opacity, {
      toValue: isVisible ? 1 : 0,
      duration: motion.fast,
      easing: motion.easing,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
    if (!isVisible) {
      setMenuOpen(false);
    }
  }, [isVisible, opacity, motion.fast, motion.easing]);
  return (
    <Animated.View
      pointerEvents={isVisible ? 'box-none' : 'none'}
      accessibilityElementsHidden={!isVisible}
      importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
      style={[s.controls, {top: controlsFrame(a, insets.top, 0).y, opacity}]}
      testID="maps-controls">
      <View
        style={[s.controlStack, paint === 'opaque' ? s.controlStackFill : null]}
        accessibilityLabel={STRINGS.controlsLabel}
        testID="maps-controls-capsule">
        <MaterialBackdrop
          paint={paint}
          fill={a.tokens.color.backgroundPopover}
          cornerRadius={s.controlStack.borderRadius as number}
          testID="maps-controls-material"
        />
        <ControlButton
          testID="maps-locate"
          label={STRINGS.locate}
          isSelected={isFollowing}
          onPress={onLocate}>
          <Icon
            icon="location"
            color={isFollowing ? 'accent' : 'primary'}
            size="md"
            scalesWithText={false}
          />
        </ControlButton>
        <View style={s.controlDivider} />
        <Popover
          label={STRINGS.mapTypeTitle}
          isOpen={isMenuOpen}
          onOpenChange={setMenuOpen}
          placement="start"
          alignment="start"
          presentation="adaptive"
          content={
            <RadioList
              label={STRINGS.mapTypeTitle}
              value={mapType}
              onChange={value => {
                onMapType(value as MapType);
                setMenuOpen(false);
              }}>
              {MAP_TYPES.map(type => (
                <RadioListItem
                  key={type}
                  value={type}
                  label={STRINGS.mapTypes[type]}
                  description={STRINGS.mapTypeDescriptions[type]}
                />
              ))}
            </RadioList>
          }>
          <ControlButton testID="maps-map-type" label={STRINGS.mapType}>
            <Icon
              icon="layers"
              color="primary"
              size="md"
              scalesWithText={false}
            />
          </ControlButton>
        </Popover>
      </View>
    </Animated.View>
  );
}
