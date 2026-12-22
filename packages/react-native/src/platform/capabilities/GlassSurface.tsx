// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * GlassSurface and GlassGroup: the glass every piece of the library's nav chrome stands on ("even
 * if the app draw their own nav they can use the Liquid Glass"). An app drawing its own bar, header or button uses them
 * the same way the library's TabBar, AppHeader and IconButton do.
 *
 * `useGlassPaint()` decides how a chrome surface paints:
 *   glass        the platform's glass view (glassEngine.tsx): the content sits inside the glass, so interactive glass
 *                responds to it; materialize, layout springs and the shape morph are UIKit's
 *   native       the platform's material view draws glass but there is no glass view: the MaterialView behind the content
 *                (a leaf; no response)
 *   translucent  no glass here (the platform off, Android, Jest, an older binary): the fill at a lower alpha
 *   opaque       Reduce Transparency, Increase Contrast, or `material="opaque"`: the solid surface with an edge
 *                (GlassSurface.styles.ts, after the reference app's glass modifier)
 * The system settings drawn paints follow (the platform's glass view is the system's; what it does under each is
 * Simulator evidence): Reduce Transparency and Increase Contrast paint opaque; Show Borders gives an interactive drawn
 * surface the outline the system draws on glass under it (iOS 26.2 Simulator); Reduce Bright Effects makes a drawn glass button's press
 * dim instead of brighten (ButtonFrame). Liquid Glass's Clear / Tinted appearance has
 * no public API, so drawn glass keeps the app's chosen variant and tint.
 * Chrome asks for the material whatever the provider's default surface paint (`material` defaults to `'material'`, as
 * IconButton's glass always has): the glass is the point of the look. Glass and native paints carry the chrome tint
 * (the surface at 0.6) unless a tint is given.
 *
 * `GlassGroup` is a set of glass shapes that read as one (a tab bar's pill and the circle beside it; a header's button
 * group): the platform's `GlassContainerView` (iOS 26 `UIGlassContainerEffect`, SwiftUI's GlassEffectContainer) under the glass
 * and native paints, so shapes within `spacing` blend; a plain View otherwise.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {
  ColorValue,
  LayoutChangeEvent,
  StyleProp,
  ViewProps,
  ViewStyle,
} from 'react-native';
import {useAstryx, type Astryx} from '../../theme/useAstryx';
import {
  useGlassContainer,
  useGlassView,
  type ChromeGlassProps,
} from './glassEngine';
import {
  SHOW_BORDERS_EDGE_WIDTH,
  chromeGlassTint,
  useGlassSurfaceStyles,
} from './GlassSurface.styles';
import {MaterialBackdropLayer, useSurfaceMaterial} from './MaterialSurface';
import {isIOS27DrawnGlass} from './glass27';
import type {SurfaceMaterial} from './types';

export type GlassPaint = 'glass' | 'native' | 'translucent' | 'opaque';

/** Why a surface paints opaque (its edge follows): a system setting, or the app's choice. */
export type GlassOpaqueReason =
  'increaseContrast' | 'reduceTransparency' | 'choice';

export interface GlassPaintState {
  readonly paint: GlassPaint;
  /** Set when `paint` is `opaque`. */
  readonly opaqueReason: GlassOpaqueReason | null;
}

export interface GlassPaintOptions {
  /** Default `'material'` (chrome asks for glass); `'opaque'` or `'translucent'` force those paints. */
  readonly material?: SurfaceMaterial;
  /** Default `regular`. */
  readonly variant?: 'regular' | 'clear';
}

/** How a chrome surface paints here (see the file comment). */
export function useGlassPaint({
  material = 'material',
  variant = 'regular',
}: GlassPaintOptions = {}): GlassPaintState {
  const a = useAstryx();
  const GlassView = useGlassView();
  const surface = useSurfaceMaterial({
    material,
    variant: variant === 'clear' ? 'glassClear' : 'glass',
  });
  if (a.isIncreaseContrast) {
    return {paint: 'opaque', opaqueReason: 'increaseContrast'};
  }
  if (a.isReduceTransparency) {
    return {paint: 'opaque', opaqueReason: 'reduceTransparency'};
  }
  if (surface === 'opaque') {
    return {paint: 'opaque', opaqueReason: 'choice'};
  }
  if (surface === 'translucent') {
    return {paint: 'translucent', opaqueReason: null};
  }
  return {paint: GlassView !== null ? 'glass' : 'native', opaqueReason: null};
}

export interface GlassSurfaceProps
  extends
    ViewProps,
    Pick<
      ChromeGlassProps,
      'isMaterialized' | 'animatesLayout' | 'morph' | 'progress' | 'intensity'
    > {
  /** Default `'material'`: the glass wherever it exists (see `useGlassPaint`). */
  readonly material?: SurfaceMaterial;
  /** `regular` (default) or `clear` glass. */
  readonly variant?: 'regular' | 'clear';
  /** The glass tint; default the chrome tint (`backgroundSurface` at 0.6). `null` leaves the glass untinted. */
  readonly tint?: ColorValue | null;
  /** The glass responds to presses on the content (press, stretch, shimmer). Default false. */
  readonly isInteractive?: boolean;
  /** Corner radius in pt, or `'capsule'` (half the short side, kept as the surface resizes). */
  readonly cornerRadius?: number | 'capsule';
  /** The solid and translucent paints' colour. Default `backgroundSurface`. */
  readonly fill?: ColorValue;
  /** Extra style under the opaque paint only (a shadow a floating bar keeps when solid). */
  readonly opaqueStyle?: StyleProp<ViewStyle>;
  /** Paint chosen by the caller (`useGlassPaint()`), so a component that branches on it does not resolve it twice. */
  readonly paintState?: GlassPaintState;
  readonly children?: React.ReactNode;
}

/**
 * The edge width (pt) a materialized GlassSurface draws for a paint, as its render below does: the opaque paint's edge
 * (Increase Contrast, Reduce Transparency, a hairline by choice; Show Borders' on an interactive one), the translucent
 * hairline (none where iOS 27 draws its own edge), Show Borders' edge on the native material; none on the platform's glass.
 * For a stand-in that must lay out to the same size without drawing the surface (the AppHeader's title measuring copy).
 */
export function glassEdgeWidth(
  a: Pick<Astryx, 'tokens' | 'isShowBorders'>,
  paintState: Pick<GlassPaintState, 'paint' | 'opaqueReason'>,
  isInteractive = false,
): number {
  const bordered = a.isShowBorders && isInteractive;
  const width = a.tokens.size.borderWidth;
  if (paintState.paint === 'glass') {
    return 0;
  }
  if (paintState.paint === 'opaque') {
    return paintState.opaqueReason === 'increaseContrast' ||
      paintState.opaqueReason === 'reduceTransparency' ||
      !bordered
      ? width
      : SHOW_BORDERS_EDGE_WIDTH;
  }
  if (bordered) {
    return SHOW_BORDERS_EDGE_WIDTH;
  }
  return paintState.paint === 'translucent' && !isIOS27DrawnGlass() ? width : 0;
}

/**
 * A View painted as chrome glass. With the platform's glass view the view IS the glass and its children sit inside it;
 * otherwise a View with the material layer (or solid fill) behind its children. Layout, accessibility and touch props
 * apply to the outer view in every paint.
 */
export function GlassSurface({
  material,
  variant = 'regular',
  tint,
  isInteractive = false,
  cornerRadius,
  fill,
  opaqueStyle,
  paintState,
  isMaterialized = true,
  animatesLayout,
  morph,
  progress,
  intensity,
  style,
  onLayout,
  children,
  ...props
}: GlassSurfaceProps): React.JSX.Element {
  const a = useAstryx();
  const s = useGlassSurfaceStyles();
  const resolved = useGlassPaint({
    ...(material !== undefined ? {material} : null),
    variant,
  });
  const {paint, opaqueReason} = paintState ?? resolved;
  const GlassView = useGlassView();
  const surfaceFill = fill ?? a.tokens.color.backgroundSurface;
  const glassTint = tint === null ? undefined : (tint ?? chromeGlassTint(a));
  // Show Borders: a drawn button's glass keeps the system's glass outline (the platform's glass view draws its own).
  const bordered = a.isShowBorders && isInteractive;

  // A capsule's radius in the drawn paints comes from the measured size (the native glass keeps it itself).
  const [size, setSize] = React.useState<{
    width: number;
    height: number;
  } | null>(null);
  const isCapsule = cornerRadius === 'capsule';
  const measure = React.useCallback(
    (event: LayoutChangeEvent) => {
      if (isCapsule) {
        const {width, height} = event.nativeEvent.layout;
        setSize(previous =>
          previous !== null &&
          previous.width === width &&
          previous.height === height
            ? previous
            : {width, height},
        );
      }
      onLayout?.(event);
    },
    [isCapsule, onLayout],
  );
  const radius = isCapsule
    ? size !== null
      ? Math.min(size.width, size.height) / 2
      : undefined
    : cornerRadius;
  const corners =
    radius !== undefined
      ? {borderRadius: radius}
      : isCapsule
        ? styles.capsule
        : null;
  const measuring =
    isCapsule || onLayout !== undefined ? {onLayout: measure} : null;

  if (paint === 'glass' && GlassView !== null) {
    // The library's props; the seam (glassEngine.tsx) maps them onto the platform's GlassView.
    return (
      <GlassView
        {...props}
        {...measuring}
        variant={variant}
        appearance={a.mode}
        isInteractive={isInteractive}
        isMaterialized={isMaterialized}
        {...(glassTint !== undefined ? {tint: glassTint} : null)}
        {...(cornerRadius !== undefined ? {cornerRadius} : null)}
        {...(animatesLayout !== undefined ? {animatesLayout} : null)}
        {...(morph !== undefined ? {morph} : null)}
        {...(intensity !== undefined ? {intensity} : null)}
        {...(progress !== undefined ? {progress} : null)}
        style={[corners, style]}>
        {children}
      </GlassView>
    );
  }
  if (paint === 'opaque') {
    const edge =
      opaqueReason === 'increaseContrast'
        ? s.contrastEdge
        : opaqueReason === 'reduceTransparency'
          ? s.transparencyEdge
          : bordered
            ? s.bordersEdge
            : s.hairlineEdge;
    return (
      <View
        {...props}
        {...measuring}
        style={[
          corners,
          isMaterialized
            ? [{backgroundColor: surfaceFill}, edge, opaqueStyle]
            : null,
          style,
        ]}>
        {children}
      </View>
    );
  }
  return (
    // Translucent (no glass here): the reference app's below-26 material carries a hairline edge; on iOS 27 the backdrop
    // draws the darkened edge itself (glass27.ts); Show Borders, a visible one.
    <View
      {...props}
      {...measuring}
      style={[
        corners,
        isMaterialized && bordered
          ? s.bordersEdge
          : paint === 'translucent' && isMaterialized && !isIOS27DrawnGlass()
            ? s.hairlineEdge
            : null,
        style,
      ]}>
      {isMaterialized ? (
        <MaterialBackdropLayer
          paint={paint === 'translucent' ? 'translucent' : 'native'}
          fill={surfaceFill}
          variant={variant === 'clear' ? 'glassClear' : 'glass'}
          interactive={isInteractive}
          {...(intensity !== undefined ? {intensity} : null)}
          {...(paint === 'native' && glassTint !== undefined
            ? {tint: glassTint}
            : null)}
          {...(radius !== undefined ? {cornerRadius: radius} : null)}
          {...(props.testID !== undefined
            ? {testID: `${props.testID}-material`}
            : null)}
          // Show Borders' visible edge wins over the iOS 27 drawn edge: never both.
          hasEdge={!bordered}
        />
      ) : null}
      {children}
    </View>
  );
}

export interface GlassGroupProps {
  /** How close two glass shapes come before they blend (pt). Default `space.s2` (the reference tab bar's). */
  readonly spacing?: number;
  /** The paint of the surfaces inside, when the caller resolved it; else resolved here with `material`. */
  readonly paintState?: GlassPaintState;
  readonly material?: SurfaceMaterial;
  readonly style?: ViewProps['style'];
  readonly pointerEvents?: ViewProps['pointerEvents'];
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

/** Glass surfaces that read as one group (see the file comment). */
export function GlassGroup({
  spacing,
  paintState,
  material,
  style,
  pointerEvents,
  testID,
  children,
}: GlassGroupProps): React.JSX.Element {
  const a = useAstryx();
  const container = useGlassContainer();
  const resolved = useGlassPaint(material !== undefined ? {material} : {});
  const {paint} = paintState ?? resolved;
  const Container =
    (paint === 'glass' || paint === 'native') && container !== null
      ? container
      : undefined;
  const common = {
    ...(style !== undefined ? {style} : null),
    ...(pointerEvents !== undefined ? {pointerEvents} : null),
    ...(testID !== undefined ? {testID} : null),
  };
  if (Container !== undefined) {
    return (
      <Container spacing={spacing ?? a.tokens.space.s2} {...common}>
        {children}
      </Container>
    );
  }
  return <View {...common}>{children}</View>;
}

const styles = StyleSheet.create({
  /** A capsule before it is measured (the drawn paints only). */
  capsule: {borderRadius: 9999},
});
