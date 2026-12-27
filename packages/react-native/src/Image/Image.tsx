// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Image — a themed picture in a frame: fit, position, aspect ratio, a placeholder while it loads, a fallback when it fails.
 * @input src, alt, fit, position, ratio, radius, placeholder, fallback, transition, priority, cachePolicy, autoplay,
 *   onLoad, onError; id/isHidden
 * @output a clipped frame (`ratio`, or its parent's size) holding the picture; the placeholder under it until the
 *   picture has faded in; the fallback instead of it when the source fails or is empty
 * @position feeds, cards, galleries, pager pages, list rows
 * RN/system control: the platform's image view (AstryxImageView: memory and disk caches, a decode at the frame's pixel
 *   size, a cross-fade, request priority, animated GIF / APNG / WebP) on iOS and Android; React Native's `Image`
 *   elsewhere (the web, tests, a binary without the view, a source the view does not load, a namespaced runtime), where
 *   `position` is not applied, `scale-down` fits like `contain` and `none` centres.
 * Composition: the frame View is the one accessible element (role image, named by `alt`); the picture, placeholder
 *   and fallback inside it are hidden. An empty `alt` hides the whole frame from screen readers (decorative).
 */
import React from 'react';
import {Image as RNImage, View} from 'react-native';
import {
  NativeImageView,
  nativeImageViewHashPlaceholders,
  nativeImageViewLoads,
} from '../../platform/src/images/ImageView';
import type {
  NativeImageError,
  NativeImageLoad,
} from '../../platform/src/images/ImageView';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useStrings} from '../i18n/strings';
import type {ImageCoreProps, ImageHashPlaceholder} from './Image.contract';
import {
  CACHE_POLICY,
  NATIVE_FIT,
  RESIZE_MODE,
  positionFractions,
  useImageStyles,
} from './Image.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type ImageProps = ImageCoreProps & RNBaseProps;

/** `loaded` keeps the placeholder under the picture until its fade has run (`settled`). */
type Phase = 'loading' | 'loaded' | 'settled' | 'error';

function initialPhase(src: string): Phase {
  return src.trim() === '' ? 'error' : 'loading';
}

/** The placeholder as a hash (blurhash / thumbhash), or null when it is content. */
function hashOf(
  placeholder: ImageCoreProps['placeholder'],
): ImageHashPlaceholder | null {
  if (
    placeholder === null ||
    typeof placeholder !== 'object' ||
    Array.isArray(placeholder) ||
    React.isValidElement(placeholder)
  ) {
    return null;
  }
  const fields = placeholder as {
    readonly blurhash?: unknown;
    readonly thumbhash?: unknown;
  };
  return typeof fields.blurhash === 'string' ||
    typeof fields.thumbhash === 'string'
    ? (placeholder as ImageHashPlaceholder)
    : null;
}

function DefaultFallback(): React.JSX.Element {
  const s = useImageStyles();
  return (
    <View style={s.fallback}>
      <View style={s.glyphFrame}>
        <View style={s.glyphSun} />
      </View>
    </View>
  );
}

export function Image({
  src,
  alt,
  fit = 'cover',
  position = 'center',
  ratio,
  radius = 'none',
  placeholder,
  fallback,
  transition = 200,
  priority = 'normal',
  cachePolicy = 'memory-disk',
  autoplay = true,
  onLoad,
  onError,
  ...base
}: ImageProps): React.JSX.Element {
  useInspectable('Image', base);
  const s = useImageStyles();
  const strings = useStrings();
  // A new source starts over: loading again, or failed at once when it is empty. `native` is whether the platform's
  // view draws it; a namespaced runtime answers `not-allowed` once, and the source moves to React Native's Image.
  const [state, setState] = React.useState<{
    src: string;
    phase: Phase;
    native: boolean;
  }>(() => ({
    src,
    phase: initialPhase(src),
    native: nativeImageViewLoads(src),
  }));
  const current =
    state.src === src
      ? state
      : {src, phase: initialPhase(src), native: nativeImageViewLoads(src)};
  if (current !== state) {
    setState(current);
  }
  const {phase, native} = current;
  const settle = (next: Phase) =>
    setState(previous =>
      previous.src === src ? {...previous, phase: next} : previous,
    );

  // The placeholder stays under the picture for its fade, then goes (a transparent picture never shows it through).
  React.useEffect(
    () => {
      if (phase !== 'loaded') {
        return undefined;
      }
      const timer = setTimeout(
        () => settle('settled'),
        Math.max(0, transition),
      );
      return () => clearTimeout(timer);
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- `settle` is keyed by src, which the phase already tracks
    [phase, transition],
  );

  const isDecorative = alt.trim() === '';
  const a11y = isDecorative
    ? {
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      }
    : {
        ...screenReaderElementProps(),
        accessibilityRole: 'image' as const,
        accessibilityLabel: alt,
        accessibilityState: {busy: phase === 'loading'},
        ...(phase === 'error'
          ? {accessibilityHint: strings.imageUnavailable}
          : null),
      };
  const baseProps = baseTargetProps(base);
  // A hash placeholder is drawn by the platform's image view where it can (in the picture's own frame, faded over by
  // the picture); anywhere else it is the skeleton.
  const hash = hashOf(placeholder);
  const nativeHash =
    native && hash !== null && nativeImageViewHashPlaceholders();
  const content = hash === null ? (placeholder as React.ReactNode) : null;
  const placeholderLayer =
    content == null ? (
      <View style={s.placeholder} />
    ) : (
      <View style={s.layer}>{content}</View>
    );
  const hashProps =
    nativeHash && hash !== null
      ? typeof hash.blurhash === 'string'
        ? {blurhash: hash.blurhash}
        : {thumbhash: hash.thumbhash ?? ''}
      : null;

  let picture: React.ReactNode = null;
  if (phase !== 'error' && native) {
    const [positionX, positionY] = positionFractions(position);
    picture = (
      <NativeImageView
        uri={src}
        fit={NATIVE_FIT[fit]}
        positionX={positionX}
        positionY={positionY}
        transitionDuration={transition}
        priority={priority}
        cachePolicy={CACHE_POLICY[cachePolicy]}
        autoplay={autoplay}
        {...hashProps}
        style={s.image}
        accessible={false}
        onLoad={(load: NativeImageLoad) => {
          settle(
            load.cacheType === 'memory' || transition <= 0
              ? 'settled'
              : 'loaded',
          );
          onLoad?.(load);
        }}
        onError={(error: NativeImageError) => {
          if (error.reason === 'not-allowed') {
            setState(previous =>
              previous.src === src ? {...previous, native: false} : previous,
            );
            return;
          }
          settle('error');
          onError?.({reason: error.reason, message: error.message});
        }}
      />
    );
  } else if (phase !== 'error') {
    picture = (
      <RNImage
        source={{uri: src}}
        resizeMode={RESIZE_MODE[fit]}
        style={s.image}
        accessible={false}
        onLoad={event => {
          settle('settled');
          const loaded = event?.nativeEvent?.source;
          onLoad?.({
            width: loaded?.width ?? 0,
            height: loaded?.height ?? 0,
            isAnimated: false,
            cacheType: 'unknown',
          });
        }}
        onError={event => {
          settle('error');
          const error: unknown = event?.nativeEvent?.error;
          onError?.({
            reason: 'network',
            message: typeof error === 'string' ? error : '',
          });
        }}
      />
    );
  }

  return (
    <View
      {...a11y}
      {...baseProps}
      style={[
        s.root,
        ratio !== undefined ? {aspectRatio: ratio} : s.fillParent,
        s.radius[radius],
        baseProps.style,
      ]}>
      {native && !nativeHash && (phase === 'loading' || phase === 'loaded')
        ? placeholderLayer
        : null}
      {picture}
      {!native && phase === 'loading' ? placeholderLayer : null}
      {phase === 'error' ? (
        fallback == null ? (
          <DefaultFallback />
        ) : (
          <View style={s.layer}>{fallback}</View>
        )
      ) : null}
    </View>
  );
}
