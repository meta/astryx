// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Material for the library's floating surfaces (research §2 row 7: Toast, ChatLayout dock and scroll button, floating
 * toolbars, the showcase nub — the "controls layer" Apple reserves glass for, never content cards).
 *
 * A surface asks `useSurfaceMaterial()` how to paint, given the provider's `surfaceMaterial` and the platform's
 * `MaterialView` (`@astryxdesign/react-native`: UIKit glass or blur on iOS; absent on Android, in Jest,
 * on the web and under the provider's `isPlatformEnabled={false}`):
 *   opaque       the surface keeps its own token fill (default; always under Reduce Transparency and Increase Contrast)
 *   translucent  the surface drops its fill and puts a MaterialBackdrop (its fill at a lower alpha) behind its content
 *   native       the surface drops its fill and puts a MaterialBackdrop that renders the platform's glass or blur view
 * `MaterialSurface` is the same as a wrapping View, for app surfaces and the doc site's demo cards.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {ColorValue, ViewProps, ViewStyle} from 'react-native';
import {
  GlassContainerView,
  isGlassContainerViewAvailable,
} from '../../../platform/src/material/GlassContainerView';
import {
  isMaterialViewAvailable,
  MaterialView,
} from '../../../platform/src/material/MaterialView';
import type {
  MaterialIntensity,
  MaterialVariant,
} from '../../../platform/src/index';
import {useAstryx} from '../../theme/useAstryx';
import {STACK_AT_TEXT_SCALE} from '../useSystemSettings';
import {probe, useCapabilities, usePlatformEnabled} from './context';
import {
  MATERIAL_TRANSLUCENT_ALPHA,
  translucentFill,
} from './MaterialSurface.styles';
import {DrawnGlass27, isIOS27DrawnGlass} from './glass27';
import type {SurfaceMaterial} from './types';
import {isIOSAtLeast} from '../constants';

export type SurfacePaint = 'opaque' | 'translucent' | 'native';

export interface SurfaceMaterialOptions {
  /** Override the provider's `surfaceMaterial` for this surface. */
  readonly material?: SurfaceMaterial;
  /** Default `glass`. */
  readonly variant?: MaterialVariant;
}

/** How this surface paints (see the file comment). */
export function useSurfaceMaterial({
  material,
  variant = 'glass',
}: SurfaceMaterialOptions = {}): SurfacePaint {
  const a = useAstryx();
  const state = useCapabilities();
  const preference = material ?? state.surfaceMaterial;
  // Increase Contrast paints solid too, as GlassSurface does.
  if (
    preference === 'opaque' ||
    a.isReduceTransparency ||
    a.isIncreaseContrast
  ) {
    return 'opaque';
  }
  if (preference === 'translucent') {
    return 'translucent';
  }
  if (!state.isPlatformEnabled || !probe(isMaterialViewAvailable)) {
    return 'translucent';
  }
  return probe(() => MaterialView.supports(variant)) ? 'native' : 'translucent';
}

export interface MaterialBackdropProps {
  readonly paint: SurfacePaint;
  /** The surface's opaque token fill (the translucent fallback lowers its alpha). */
  readonly fill: ColorValue;
  readonly variant?: MaterialVariant;
  readonly intensity?: MaterialIntensity;
  readonly cornerRadius?: number;
  readonly tint?: ColorValue;
  readonly interactive?: boolean;
  readonly testID?: string;
}

/** Internal: the backdrop with the iOS 27 drawn glass's edge left out (GlassSurface under Show Borders draws its own edge). */
interface BackdropLayerProps extends MaterialBackdropProps {
  readonly hasEdge: boolean;
}

/** The layer behind a surface's content: nothing for `opaque`, else an absolutely filled translucent or native layer. */
export function MaterialBackdrop(
  props: MaterialBackdropProps,
): React.JSX.Element | null {
  return <MaterialBackdropLayer {...props} hasEdge />;
}

/** Internal (GlassSurface): MaterialBackdrop with `hasEdge`. Not exported from the package. */
export function MaterialBackdropLayer({
  paint,
  fill,
  variant = 'glass',
  intensity = 'regular',
  cornerRadius,
  tint,
  interactive,
  testID,
  hasEdge,
}: BackdropLayerProps): React.JSX.Element | null {
  const a = useAstryx();
  if (paint === 'opaque') {
    return null;
  }
  const corners =
    cornerRadius !== undefined ? {borderRadius: cornerRadius} : null;
  if (paint === 'translucent') {
    const backgroundColor = translucentFill(
      fill,
      MATERIAL_TRANSLUCENT_ALPHA[intensity],
    );
    if (isIOS27DrawnGlass() && variant !== 'blur') {
      // iOS 27 (glass27.tsx): the curved ends' edge and the specular rim at the outer top and bottom.
      return (
        <DrawnGlass27
          mode={a.mode}
          backgroundColor={backgroundColor}
          hasEdge={hasEdge}
          {...(cornerRadius !== undefined ? {cornerRadius} : null)}
          {...(testID !== undefined ? {testID} : null)}
        />
      );
    }
    return (
      <View
        pointerEvents="none"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        {...(testID !== undefined ? {testID} : null)}
        style={[StyleSheet.absoluteFill, corners, {backgroundColor}]}
      />
    );
  }
  return (
    <MaterialView
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      {...(testID !== undefined ? {testID} : null)}
      variant={variant}
      intensity={intensity}
      colorScheme={a.mode}
      {...(tint !== undefined ? {tint} : null)}
      {...(interactive !== undefined ? {interactive} : null)}
      {...(cornerRadius !== undefined ? {cornerRadius} : null)}
      style={[StyleSheet.absoluteFill, corners]}
    />
  );
}

export interface MaterialGroupProps {
  /** The paint of the surfaces inside (`useSurfaceMaterial`): only the platform's own glass groups. */
  readonly paint: SurfacePaint;
  /** How close two glass shapes come before they blend (pt). */
  readonly spacing: number;
  readonly style?: ViewProps['style'];
  readonly pointerEvents?: ViewProps['pointerEvents'];
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

/**
 * Glass surfaces that read as one group (a tab bar's pill and the circle beside it): with the platform's native glass
 * and its container (`GlassContainerView`, iOS 26 UIGlassContainerEffect), their glass blends where they come within
 * `spacing`, as SwiftUI's GlassEffectContainer; otherwise (opaque or translucent paint, the platform off, no container
 * view in this binary) a plain View.
 */
export function MaterialGroup({
  paint,
  spacing,
  style,
  pointerEvents,
  testID,
  children,
}: MaterialGroupProps): React.JSX.Element {
  const isPlatformEnabled = usePlatformEnabled();
  const common = {
    ...(style !== undefined ? {style} : null),
    ...(pointerEvents !== undefined ? {pointerEvents} : null),
    ...(testID !== undefined ? {testID} : null),
  };
  if (
    paint === 'native' &&
    isPlatformEnabled &&
    probe(isGlassContainerViewAvailable)
  ) {
    return (
      <GlassContainerView spacing={spacing} {...common}>
        {children}
      </GlassContainerView>
    );
  }
  return <View {...common}>{children}</View>;
}

export interface MaterialSurfaceProps
  extends ViewProps, Omit<MaterialBackdropProps, 'paint' | 'testID'> {
  readonly material?: SurfaceMaterial;
  readonly children?: React.ReactNode;
}

/** A View painted as a material surface: its fill when opaque, else the backdrop behind its children. */
export function MaterialSurface({
  material,
  fill,
  variant = 'glass',
  intensity,
  cornerRadius,
  tint,
  interactive,
  style,
  children,
  ...props
}: MaterialSurfaceProps): React.JSX.Element {
  const paint = useSurfaceMaterial({
    ...(material !== undefined ? {material} : null),
    variant,
  });
  const corners =
    cornerRadius !== undefined ? {borderRadius: cornerRadius} : null;
  return (
    <View
      {...props}
      style={[
        corners,
        paint === 'opaque' ? {backgroundColor: fill} : null,
        style,
      ]}>
      <MaterialBackdrop
        paint={paint}
        fill={fill}
        variant={variant}
        {...(intensity !== undefined ? {intensity} : null)}
        {...(cornerRadius !== undefined ? {cornerRadius} : null)}
        {...(tint !== undefined ? {tint} : null)}
        {...(interactive !== undefined ? {interactive} : null)}
        {...(props.testID !== undefined
          ? {testID: `${props.testID}-material`}
          : null)}
      />
      {children}
    </View>
  );
}

/**
 * The overlay surfaces the library draws where iOS draws its own counterpart in glass — the drawn menus (DropdownMenu,
 * ContextMenu, MoreMenu and the Selector's picker: UIMenu), Popover (UIPopoverPresentationController), BottomSheet below
 * its largest detent and InlineSheet (UISheetPresentationController), AlertDialog (UIAlertController) and Dialog (a
 * centred form sheet). Only the fill changes: on iOS 26 and later, with the platform on and its MaterialView linked, the
 * surface drops its opaque token fill and puts the platform's glass behind its content (`OverlayBackdrop`); anywhere else
 * (below iOS 26, Android, the web, Jest without the view, the platform off, Reduce Transparency, or an app's explicit
 * `surfaceMaterial="opaque"`) it paints its opaque token fill. Never a hand-made translucent fill: that would not follow
 * the system's material or its transparency settings. Tooltip is deliberately not one of them (iPhone UIKit has no
 * tooltip, and glass would change its inverse colours, not only its fill).
 */
export type OverlayPaint = 'opaque' | 'native';

/** The first iOS whose overlay counterparts are glass. */
export const OVERLAY_GLASS_MIN_IOS = 26;

function isOverlayGlassOS(): boolean {
  return isIOSAtLeast(OVERLAY_GLASS_MIN_IOS);
}

/** How an overlay surface paints (see `OverlayPaint`). */
export function useOverlayMaterial(): OverlayPaint {
  const a = useAstryx();
  const state = useCapabilities();
  if (a.isReduceTransparency || !state.isPlatformEnabled) {
    return 'opaque';
  }
  if (
    state.isSurfaceMaterialSet === true &&
    state.surfaceMaterial === 'opaque'
  ) {
    return 'opaque';
  }
  if (!isOverlayGlassOS() || !probe(isMaterialViewAvailable)) {
    return 'opaque';
  }
  return probe(() => MaterialView.supports('glass')) ? 'native' : 'opaque';
}

/**
 * True at the accessibility text sizes, where a drawn menu or the Selector's picker keeps its opaque fill instead of the
 * glass (on device the large text read through the glass to the labels behind it). The threshold is the library's one
 * for the accessibility range of Dynamic Type, `STACK_AT_TEXT_SCALE` (AX1's body is 28 pt against Large's 17 pt; the
 * largest non-accessibility size is 1.35×), on the rendered size `textScale` (already the app's override when it sets
 * one, else the system's scale; as `useStackAtLargeText`).
 */
export function isAccessibilityTextScale(a: {
  readonly textScale: number;
}): boolean {
  return a.textScale >= STACK_AT_TEXT_SCALE;
}

/**
 * A non-modal sheet's paint (InlineSheet, a no-scrim BottomSheet): opaque while it rests on the app's bottom chrome (a
 * tab bar or a bottom accessory; the caller knows: the larger of its InsetsProvider `chrome` and its LayerProvider's
 * merged chrome), because glass edge to edge with another glass or material draws UIKit's rim highlight along the seam.
 * Otherwise as `useOverlayMaterial`.
 */
export function useSheetOverlayMaterial(restsOnChrome: boolean): OverlayPaint {
  const paint = useOverlayMaterial();
  return restsOnChrome ? 'opaque' : paint;
}

/**
 * The surface's own style additions for its paint: nothing when opaque (the surface's styles are untouched); with glass
 * a transparent fill, and under Increase Contrast the hairline edge iOS draws around its glass in that setting.
 */
export function useOverlayPaintStyle(paint: OverlayPaint): {
  backgroundColor: string;
  borderWidth?: number;
  borderColor?: ColorValue;
} | null {
  const a = useAstryx();
  if (paint === 'opaque') {
    return null;
  }
  return a.isIncreaseContrast
    ? {
        backgroundColor: 'transparent',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: a.border(),
      }
    : {backgroundColor: 'transparent'};
}

export interface OverlayBackdropProps {
  readonly paint: OverlayPaint;
  /** The surface's corner radius (top corners only for a sheet: give `corners`). */
  readonly cornerRadius?: number;
  /** A sheet's top-only corners (the backdrop is clipped by the surface; this keeps the glass shape in step). */
  readonly corners?: {
    readonly borderTopLeftRadius: number;
    readonly borderTopRightRadius: number;
  };
  readonly testID?: string;
}

/** The platform's glass behind an overlay surface's content (nothing when opaque). */
export function OverlayBackdrop({
  paint,
  cornerRadius,
  corners,
  testID,
}: OverlayBackdropProps): React.JSX.Element | null {
  if (paint === 'opaque') {
    return null;
  }
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        corners ??
          (cornerRadius !== undefined ? {borderRadius: cornerRadius} : null),
        {overflow: 'hidden'},
      ]}>
      <MaterialBackdrop
        paint="native"
        fill="transparent"
        variant="glass"
        intensity="regular"
        {...(corners === undefined && cornerRadius !== undefined
          ? {cornerRadius}
          : null)}
        {...(testID !== undefined ? {testID} : null)}
      />
    </View>
  );
}

/** A surface style's corner radius when it is a number (the glass behind it takes the same corners). */
export function overlayRadius(style: unknown): number | undefined {
  const radius = (StyleSheet.flatten(style as never) as ViewStyle | undefined)
    ?.borderRadius;
  return typeof radius === 'number' ? radius : undefined;
}
