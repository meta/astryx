// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomAccessory — what a tab bar carries above itself (a mini player, a running task), on the chrome glass, as iOS
 * 26's UITabAccessory.
 * @input children, onClick, label; id/isHidden
 * @output iOS: expanded (above the bar), a 48 pt glass capsule spanning the bar's width; inline (TabBar minimized), a
 *   44 pt capsule between the bar's circles. The content lays itself out per placement (`useBottomAccessoryPlacement`).
 *   Those heights (and Android's 56 dp card) are minimums: taller content (large text sizes) grows the surface, which
 *   then keeps the default capsule's corner radius; the tab bar around it measures it.
 *   With the engine's GlassView the content sits inside the glass (interactive glass responds to its presses). Android:
 *   a Material 3 card above the navigation bar. With `onClick` the capsule is a button named by `label`; its own buttons
 *   stay separate elements.
 * @position TabBar's `bottomAccessory` (or alone over a screen's foot)
 * RN/system control: UITabAccessory belongs to a UITabBarController the system draws; a drawn tab bar draws its own.
 * Composition: the glass is GlassSurface; the press is the library's Pressable behind the content.
 */
import React from 'react';
import {View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  GlassSurface,
  useGlassPaint,
} from '../platform/capabilities/GlassSurface';
import {isIOS} from '../platform/constants';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {Pressable} from '../platform/Pressable';
import type {BottomAccessoryCoreProps} from './BottomAccessory.contract';
import {
  ACCESSORY_EXPANDED_HEIGHT,
  ACCESSORY_INLINE_HEIGHT,
  useBottomAccessoryStyles,
} from './BottomAccessory.styles';

export type BottomAccessoryProps = BottomAccessoryCoreProps & RNBaseProps;

/** Where a bottom accessory sits: above the bar (`expanded`) or beside the minimized bar (`inline`). */
export type BottomAccessoryPlacement = 'expanded' | 'inline';

/** Set by TabBar around its accessory. */
export const BottomAccessoryPlacementContext =
  React.createContext<BottomAccessoryPlacement>('expanded');
BottomAccessoryPlacementContext.displayName =
  'AstryxBottomAccessoryPlacementContext';

/** The accessory's placement, for content that lays itself out per placement (a mini player drops its title inline). */
export function useBottomAccessoryPlacement(): BottomAccessoryPlacement {
  return React.useContext(BottomAccessoryPlacementContext);
}

/** Taller than this past its default height, the surface counts as grown (sub-point layout rounding does not). */
const GROWN_TOLERANCE = 0.5;

/**
 * The glass corner as the surface grows: `'capsule'` at its default height, so the default paint is unchanged; taller
 * (large text sizes), half the default height, so it keeps the default capsule's radius instead of a semicircle.
 */
function useGrowingCorner(minHeight: number): {
  cornerRadius: number | 'capsule';
  onLayout: (event: LayoutChangeEvent) => void;
} {
  const [isGrown, setIsGrown] = React.useState(false);
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      const next =
        event.nativeEvent.layout.height > minHeight + GROWN_TOLERANCE;
      setIsGrown(previous => (previous === next ? previous : next));
    },
    [minHeight],
  );
  return {cornerRadius: isGrown ? minHeight / 2 : 'capsule', onLayout};
}

let warnedUnnamed = false;

/** One development warning: a pressable accessory with no name reads as an unnamed button. */
function warnUnnamedAccessory(): void {
  if (warnedUnnamed) {
    return;
  }
  warnedUnnamed = true;
  console.warn(
    'Astryx: BottomAccessory has `onClick` but no `label`, so screen readers read an unnamed button. Pass `label` ("Now playing, Song title").',
  );
}

export function BottomAccessory({
  children,
  onClick: onClickProp,
  onPress,
  label,
  ...base
}: BottomAccessoryProps): React.JSX.Element {
  useInspectable('BottomAccessory', base);
  const onClick = pressHandler(onPress, onClickProp);
  const s = useBottomAccessoryStyles();
  const ios = isIOS();
  const placement = useBottomAccessoryPlacement();
  const paintState = useGlassPaint();
  const baseProps = baseTargetProps(base);
  const id = base.id;
  const corner = useGrowingCorner(
    placement === 'inline'
      ? ACCESSORY_INLINE_HEIGHT
      : ACCESSORY_EXPANDED_HEIGHT,
  );
  if (
    __DEV__ &&
    onClick !== undefined &&
    (label === undefined || label === '')
  ) {
    warnUnnamedAccessory();
  }
  const press =
    onClick !== undefined ? (
      <Pressable
        onPress={onClick}
        accessibilityRole="button"
        {...(label !== undefined ? {accessibilityLabel: label} : null)}
        {...(id !== undefined ? {testID: `${id}-press`} : null)}
        style={s.press}
      />
    ) : null;
  const content = (
    <View pointerEvents="box-none" style={s.content}>
      {children}
    </View>
  );
  if (!ios) {
    return (
      <View {...baseProps} style={[s.root, s.m3, baseProps.style]}>
        {press}
        {content}
      </View>
    );
  }
  return (
    <GlassSurface
      {...baseProps}
      onLayout={corner.onLayout}
      paintState={paintState}
      isInteractive
      cornerRadius={corner.cornerRadius}
      style={[
        s.root,
        placement === 'inline' ? s.inline : s.expanded,
        baseProps.style,
      ]}>
      {press}
      {content}
    </GlassSurface>
  );
}

BottomAccessory.astryxPart = 'BottomAccessory';
