// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Thumbnail — a compact square preview of an image attachment (core Thumbnail).
 * @input src, alt, label, onRemove, onClick, isLoading, isDisabled, showRemoveOn, fileName; id/isHidden
 * @output the image (cover), a placeholder with no src, a pulsing skeleton (loading, no src) or a spinner over a
 *   scrim (loading with src); an overlaid remove button with onRemove; a button with onClick; with no src and a
 *   `fileName`, a file tile (the file glyph over the name's extension, filling the frame) in place of the picture placeholder
 * @position chat composers, upload lists; next to other thumbnails in a row
 * RN/system control: RN `Image` for the preview; `Pressable` for the press surface and the remove button. No
 *   platform attachment chip exists.
 * Composition: a container View (not an element) holds the press surface and the remove button as siblings, so a
 *   screen reader reaches both (an accessible parent would swallow the button). `showRemoveOn="hover"` shows the
 *   button at rest on a touch device, as core does; both values therefore draw it here.
 */
import React from 'react';
import {
  Animated,
  Image,
  Text as RNText,
  View,
  useAnimatedValue,
} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {useTooltipTrigger} from '../internal/tooltip';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {Spinner} from '../Spinner/Spinner';
import {useAstryx} from '../theme/useAstryx';
import type {ThumbnailCoreProps} from './Thumbnail.contract';
import {
  SKELETON_PULSE_LOW,
  skeletonPulseDuration,
  useThumbnailStyles,
} from './Thumbnail.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {untrustedImageSource} from '../../platform/src/network/untrusted';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type ThumbnailProps = ThumbnailCoreProps & RNBaseProps;

const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

function Skeleton(): React.JSX.Element {
  const s = useThumbnailStyles();
  const a = useAstryx();
  const {isReduceMotion} = a;
  const duration = skeletonPulseDuration(a);
  const strength = useAnimatedValue(1);
  React.useEffect(() => {
    if (isReduceMotion) {
      strength.setValue(1);
      return undefined;
    }
    const half = duration / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(strength, {
          toValue: SKELETON_PULSE_LOW,
          duration: half,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(strength, {
          toValue: 1,
          duration: half,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isReduceMotion, duration, strength]);
  return <Animated.View style={[s.skeleton, {opacity: strength}]} />;
}

/** The extension of a file name, upper-cased for the file tile ("brief.pdf" → "PDF"); empty when it has none. */
function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 && dot < name.length - 1
    ? name.slice(dot + 1).toUpperCase()
    : '';
}

export function Thumbnail({
  src,
  alt,
  label,
  onRemove,
  onClick: onClickProp,
  onPress,
  isLoading = false,
  isDisabled = false,
  showRemoveOn = 'hover',
  fileName,
  ...base
}: ThumbnailProps): React.JSX.Element {
  useInspectable('Thumbnail', base);
  const onClick = pressHandler(onPress, onClickProp);
  const s = useThumbnailStyles();
  const strings = useStrings();
  const surfaceRef = React.useRef<HostInstance>(null);
  const removeRef = React.useRef<HostInstance>(null);
  const surfaceHitSlop = useHitSlop(surfaceRef);
  const removeHitSlop = useHitSlop(removeRef);
  const hasSurfacePress = onClick !== undefined;
  const tooltip = useTooltipTrigger(label || undefined, surfaceRef, {
    hasAction: hasSurfacePress && !isDisabled,
  });
  const isSurfaceTarget = hasSurfacePress || tooltip.onLongPress !== undefined;
  useTargetAudit(isSurfaceTarget ? surfaceRef : NO_TARGET, {
    component: 'Thumbnail',
    hitSlop: surfaceHitSlop,
  });
  useTargetAudit(onRemove !== undefined ? removeRef : NO_TARGET, {
    component: 'Thumbnail',
    part: 'remove',
    hitSlop: removeHitSlop,
  });
  const feedback = usePressFeedback(useAstryx().tokens.radius.inner);
  const [isFocused, setFocused] = React.useState(false);

  // Touch platforms have no hover: `hover` keeps the button visible on any touch-capable device (core), as `always` does.
  const showsRemove =
    onRemove !== undefined &&
    (showRemoveOn === 'always' || showRemoveOn === 'hover');
  const hasImage = src !== undefined && src !== '';
  const name = composeLabel(strings, [label ?? alt]);
  const baseProps = baseTargetProps(base);

  const picture = (
    <>
      {hasImage ? (
        <Image
          source={untrustedImageSource(src)}
          style={s.image}
          resizeMode="cover"
          accessible={false}
        />
      ) : isLoading ? null : fileName !== undefined && fileName !== '' ? (
        <View style={s.fileTile}>
          <Icon icon="file" size="md" color="secondary" />
          {fileExtension(fileName) !== '' ? (
            <RNText
              style={s.fileExtension}
              numberOfLines={1}
              accessible={false}>
              {fileExtension(fileName)}
            </RNText>
          ) : null}
        </View>
      ) : (
        <View style={s.placeholderFrame}>
          <View style={s.placeholderSun} />
        </View>
      )}
      {isLoading && !hasImage ? <Skeleton /> : null}
      {isLoading && hasImage ? (
        <View style={s.uploadOverlay}>
          {/* Spinner's root aligns itself to the start (a lone ring sits at the start of a column, as inline core does), which
              overrides the overlay's centring; this box is as wide as the ring, so the overlay centres it instead. */}
          <View style={s.spinnerBox}>
            <Spinner size="sm" shade="onMedia" />
          </View>
        </View>
      ) : null}
    </>
  );

  // The image is described only when it has alt or label; otherwise it is decorative (core: alt="" + aria-hidden).
  const surfaceA11y = name
    ? {
        // A press target stays accessible (a keyboard stop); a described picture is a screen-reader element only.
        ...(hasSurfacePress ? {accessible: true} : screenReaderElementProps()),
        accessibilityLabel: name,
        accessibilityRole: hasSurfacePress
          ? ('button' as const)
          : ('image' as const),
      }
    : hasSurfacePress
      ? {accessible: true, accessibilityRole: 'button' as const}
      : {
          accessible: false,
          accessibilityElementsHidden: true,
          importantForAccessibility: 'no-hide-descendants' as const,
        };
  const state = {disabled: isDisabled, busy: isLoading};
  const hint = label && alt && label !== alt ? alt : undefined;

  const surface = isSurfaceTarget ? (
    <Pressable
      ref={surfaceRef}
      hitSlop={surfaceHitSlop}
      {...surfaceA11y}
      accessibilityState={state}
      {...(hint ? {accessibilityHint: hint} : null)}
      {...(hasSurfacePress
        ? {onPress: () => (isDisabled ? undefined : onClick())}
        : null)}
      {...(hasSurfacePress && !isDisabled
        ? {android_ripple: feedback.androidRipple}
        : null)}
      {...(isDisabled && hasSurfacePress ? {disabled: true} : null)}
      onLongPress={tooltip.onLongPress}
      onPressOut={tooltip.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[s.surface, isFocused && s.focusRing]}>
      {pressState => (
        <>
          {picture}
          {hasSurfacePress && !isDisabled ? feedback.overlay(pressState) : null}
        </>
      )}
    </Pressable>
  ) : (
    <View
      {...surfaceA11y}
      {...(name ? {accessibilityState: state} : null)}
      style={s.surface}>
      {picture}
    </View>
  );

  return (
    <View accessible={false} {...baseProps} style={[s.root, baseProps.style]}>
      {surface}
      {showsRemove ? (
        <Pressable
          ref={removeRef}
          hitSlop={removeHitSlop}
          onPress={() => (isDisabled ? undefined : onRemove())}
          {...(isDisabled ? {disabled: true} : null)}
          accessibilityRole="button"
          accessibilityLabel={composeLabel(strings, [
            strings.remove,
            label ?? alt,
          ])}
          accessibilityState={{disabled: isDisabled}}
          style={s.remove}>
          <SurroundingText
            color={
              isDisabled ? s.removeGlyphDisabled.color : s.removeGlyph.color
            }>
            <Icon icon="close" size="xsm" />
          </SurroundingText>
        </Pressable>
      ) : null}
    </View>
  );
}
