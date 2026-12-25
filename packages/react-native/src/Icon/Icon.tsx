// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Icon — a theme glyph by shared name (core Icon).
 * @input icon (a built-in or namespaced IconName), color, size, weight, label, scalesWithText; id/isHidden
 * @output the glyph drawn by the platform's vector view (`NativeVectorView`) in the icon colour at the icon size, or an
 *   app-registered image tinted the same way
 * @position alone, or in an owner's icon slot: Button, IconButton and Badge set its size and colour through
 *   SlotSizeContext and SurroundingTextContext
 * RN/system control: the platform's `AstryxVectorView` (iOS CoreGraphics, Android Canvas) for the built-in glyphs
 *   (the Lucide shapes as path data, one scene per glyph, colour and weight); React Native `Image` with `tintColor`
 *   for an app-registered asset. Platform symbols are opt-in: under an AstryxCapabilitiesProvider
 *   whose `iconSource` is `platform` for the current theme (or a theme asking for them), a built-in name with an SF
 *   Symbol (`SYMBOL_NAMES`) renders the platform's `SymbolView` at the same size, tint, mirroring and accessibility.
 * The vector view is a core view (always in the binary, like the host-process views), so an `AstryxCapabilitiesProvider`
 *   with `isPlatformEnabled={false}` still draws the glyphs: that switch turns off the opt-in native layer, not the icons.
 * Absent vector view (the web, a Jest run without the testing doubles, a binary without the platform): a built-in glyph
 *   draws nothing and one development warning names the view — the view is core, always linked, so its absence is a
 *   broken install, not a case to paper over with a raster.
 * Composition: decorative by default (hidden from screen readers); `label` makes it an image with that name. Inside an
 *   owner's fixed icon frame (IconFrameContext: TabList `layout="fill"` tab-bar tabs) it draws at the frame's side, not
 *   at its text-scaled size; an explicit `size` smaller than the frame still wins. `scalesWithText={false}` draws the
 *   size's nominal side at every text size (the same fixed glyph, for a fixed-size control that does not grow); a frame
 *   still decides inside one.
 */
import React from 'react';
import {Image, View} from 'react-native';
import type {ImageStyle} from 'react-native';
import {SymbolView} from '../../platform/src/symbols/SymbolView';
import {
  isNativeVectorViewAvailable,
  NativeVectorView,
} from '../../platform/src/vector/VectorView';
import {warnOnce} from '../../platform/src/warnings';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useIconFrame} from '../internal/iconFrame';
import {useLargeContentImage} from '../internal/largeContentImage';
import {useSlotSize} from '../internal/size';
import {glyphScene} from '../icons/glyphs';
import type {IconGlyph, IconWeight} from '../icons/glyphs';
import {isMirroredIcon} from '../icons/mirrored';
import {missingIconMessage} from '../icons/resolver';
import {useSurroundingText} from '../internal/surroundingText';
import {probe} from '../platform/capabilities/context';
import {useNativeIconView} from '../platform/capabilities/icons';
import {
  useIconSymbolName,
  useSymbolViewProps,
} from '../platform/capabilities/PlatformSymbol';
import {useAstryx} from '../theme/useAstryx';
import {useAstryxContextValue} from '../theme/internal/state';
import type {IconCoreProps} from './Icon.contract';
import {framedSquare, ICON_SIZE_DP, useIconStyles} from './Icon.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type IconProps = IconCoreProps & RNBaseProps;

const DECORATIVE = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;
const NO_VECTOR_VIEW =
  "Icon: the platform's vector view (AstryxVectorView) is not in this binary, so the built-in icons draw nothing. Every app with @astryxdesign/react-native's native platform has it; in a namespaced runtime, update the app (the host check names the missing view); in Jest, install it with installPlainVectorViewForTesting from @astryxdesign/react-native/testing.";

/** The glyph's scene for one colour and weight, memoised per glyph object (NativeVectorView serialises a scene once per object). */
function useGlyphScene(
  glyph: IconGlyph | null,
  color: unknown,
  weight: IconWeight,
) {
  return React.useMemo(
    () => (glyph === null ? null : glyphScene(glyph, color, weight)),
    [glyph, color, weight],
  );
}

export function Icon({
  icon,
  color = 'inherit',
  size,
  weight,
  label,
  scalesWithText = true,
  ...base
}: IconProps): React.JSX.Element | null {
  useInspectable('Icon', base, undefined, size);
  const a = useAstryx();
  const themeNative = useAstryxContextValue().inputs.theme.native;
  const s = useIconStyles();
  const surrounding = useSurroundingText();
  // An explicit size wins, then the owner's slot size (Button sm/md → sm, lg → md), then md.
  const slotSize = useSlotSize(undefined, 'md');
  // An owner's fixed icon frame (a tab bar) wins over the text-scaled slot size; an explicit size still draws smaller.
  const frame = useIconFrame();
  // Under a LargeContentGlyph: the glyph is also its control's Large Content Viewer image (iOS, src/internal/largeContent.tsx).
  const isLargeContentImage = useLargeContentImage();
  // `scalesWithText` false: the size's nominal side at every text size (a fixed-size control's glyph).
  const sizeStyle =
    frame !== null
      ? framedSquare(
          size === undefined
            ? frame
            : Math.min(a.scaled(ICON_SIZE_DP[size]), frame),
        )
      : scalesWithText
        ? s.size[size ?? slotSize]
        : framedSquare(ICON_SIZE_DP[size ?? slotSize]);
  const tint =
    color === 'inherit'
      ? surrounding.color !== undefined
        ? {tintColor: surrounding.color}
        : s.color.primary
      : s.color[color];
  const accessibility = label
    ? ({
        ...screenReaderElementProps(),
        accessibilityRole: 'image',
        accessibilityLabel: label,
      } as const)
    : DECORATIVE;
  const baseProps = baseTargetProps(base);
  const mirrored = isMirroredIcon(icon, a.isRTL);
  const symbolName = useIconSymbolName(icon, a.themeName);
  const symbolProps = useSymbolViewProps(
    {icon, size: sizeStyle.width, color: tint.tintColor, mirrored},
    symbolName ?? icon,
  );
  const IconView = useNativeIconView();
  const resolved = symbolName === null ? a.icons.resolve(icon) : undefined;
  // The stroke weight: the prop, else the theme's default, else Lucide's.
  const strokeWeight: IconWeight =
    weight ?? themeNative?.iconWeight ?? 'regular';
  const paint = tint.tintColor ?? a.tokens.color.textPrimary;
  const scene = useGlyphScene(
    resolved?.kind === 'glyph' ? resolved.glyph : null,
    paint,
    strokeWeight,
  );
  if (symbolName !== null) {
    return (
      <SymbolView
        {...accessibility}
        {...baseProps}
        {...symbolProps}
        style={[sizeStyle, baseProps.style]}
      />
    );
  }
  if (resolved === undefined) {
    // A namespaced key nothing registers renders nothing (core).
    if (icon.includes(':')) {
      return null;
    }
    // A missing name is a development error and renders nothing in release.
    if (__DEV__) {
      throw new Error(missingIconMessage(icon));
    }
    return null;
  }
  if (resolved.kind === 'glyph') {
    if (!probe(isNativeVectorViewAvailable)) {
      if (__DEV__) {
        warnOnce('icon:no-vector-view', NO_VECTOR_VIEW);
      }
      return null;
    }
    // A paint with no hex form (PlatformColor) draws nothing; `glyphScene` is null and the Vector rules say why.
    if (scene === null) {
      return (
        <View
          {...accessibility}
          {...baseProps}
          style={[sizeStyle, baseProps.style]}
        />
      );
    }
    return (
      <NativeVectorView
        {...accessibility}
        {...baseProps}
        scene={scene}
        {...(isLargeContentImage ? {isLargeContentImage: true} : null)}
        fallback={null}
        pointerEvents="none"
        style={[sizeStyle, mirrored && s.mirrored, baseProps.style]}
      />
    );
  }
  // An app-registered image: the platform's NativeIconView draws a cached, bundled or on-disk mask in its first frame
  // where it exists; otherwise Image, with no fade, so Android does not animate each icon in.
  if (IconView !== null) {
    const asset = Image.resolveAssetSource(resolved.source);
    if (asset?.uri) {
      return (
        <IconView
          {...accessibility}
          {...baseProps}
          uri={asset.uri}
          scale={asset.scale || 1}
          tint={paint}
          mirrored={mirrored}
          style={[sizeStyle, baseProps.style]}
        />
      );
    }
  }
  return (
    <Image
      {...accessibility}
      {...baseProps}
      source={resolved.source}
      resizeMode="contain"
      fadeDuration={0}
      // baseTargetProps' style is `display: 'none'` only, which an image style accepts.
      style={[
        sizeStyle,
        tint,
        mirrored && s.mirrored,
        baseProps.style as ImageStyle | undefined,
      ]}
    />
  );
}
