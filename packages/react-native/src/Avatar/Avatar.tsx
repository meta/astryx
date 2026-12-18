// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Avatar — a person or team as a photo, initials or a default silhouette (core Avatar).
 * @input src, fallbackSrc, name, alt, size, shape, status, tooltip (omitted: the name, but none in an Item or List row),
 *   href, onClick; id/isHidden
 * @output a sized frame: the photo (src, then fallbackSrc on a load error), else initials of `name`, else a
 *   silhouette; the status slot in the corner; a link or button when href/onClick are set
 * @position comment headers, lists, chat rows, profile headers; inside AvatarGroup the group's size/shape win
 * RN/system control: RN `Image` for the photo (its `onError` drives the fallback chain); `Pressable` when interactive
 *   or when a tooltip needs the long press. No platform avatar view exists.
 * Composition: the status slot is wrapped in AvatarSlotContext (size, shape, label report); in a group the position
 *   comes from PositionContext (withPositions) and size/shape from AvatarGroupContext; initials of an avatar the next
 *   one covers centre in its uncovered part, so every visible avatar's letters stay whole. With no photo the frame
 *   takes the fallback fill and ring (Avatar.styles.ts), so initials sit in a visible circle on any surface.
 */
import React from 'react';
import {Image, Text as RNText, View, useWindowDimensions} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {isAcceptedHref} from '../internal/href';
import {ItemLineMarkContext} from '../internal/itemLineMark';
import {useOpenURL} from '../internal/link';
import {useTooltipTrigger} from '../internal/tooltip';
import {useStrings} from '../i18n/strings';
import {useExpandedAccessibility} from '../internal/expandedTrigger';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import type {AvatarCoreProps} from './Avatar.contract';
import {AVATAR_SIZE_DP, useAvatarStyles} from './Avatar.styles';
import {
  AvatarSlotContext,
  useAvatarGroup,
  type AvatarSlotValue,
} from './internal/context';
import {initialsAtTextSize, initialsOf} from './internal/initials';
import {warnUnnamed} from './internal/warnings';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {withInspectRef} from '../platform/inspect/registry';

export type AvatarProps = AvatarCoreProps & RNBaseProps;

const NO_FAILURES: ReadonlySet<string> = new Set();
const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

export function Avatar({
  src,
  fallbackSrc,
  name,
  alt,
  size: ownSize = 'md',
  shape: ownShape = 'circle',
  status,
  tooltip: ownTooltip,
  href,
  onClick: onClickProp,
  onPress: onPressProp,
  initials: givenInitials,
  color = 'gray',
  ...base
}: AvatarProps): React.JSX.Element {
  useInspectable('Avatar', base, undefined, ownSize);
  const onClick = pressHandler(onPressProp, onClickProp);
  const s = useAvatarStyles();
  const {fontScale} = useWindowDimensions();
  const strings = useStrings();
  const group = useAvatarGroup();
  const position = usePosition();
  const openURL = useOpenURL();
  const size = group?.size ?? ownSize;
  const shape = group?.shape ?? ownShape;

  // Photo chain: src → fallbackSrc → initials → silhouette. A source that failed is not tried again until it changes.
  const sources = `${src ?? ''}\n${fallbackSrc ?? ''}`;
  const [failures, setFailures] = React.useState<{
    sources: string;
    uris: ReadonlySet<string>;
  }>({sources, uris: new Set()});
  const failed = failures.sources === sources ? failures.uris : NO_FAILURES;
  const photo = [src, fallbackSrc].find(
    (uri): uri is string => uri !== undefined && uri !== '' && !failed.has(uri),
  );
  const onPhotoError = (uri: string) =>
    setFailures(prev => ({
      sources,
      uris: new Set(prev.sources === sources ? prev.uris : NO_FAILURES).add(
        uri,
      ),
    }));
  const initials =
    givenInitials !== undefined && givenInitials.trim() !== ''
      ? givenInitials.trim()
      : initialsOf(name, strings.locale);
  // The fallback's palette pairing (LIBRARY ADDITION `color`): gray is the core look.
  const palette = color === 'gray' ? null : s.palette[color];

  const [statusLabel, setStatusLabel] = React.useState<string | undefined>(
    undefined,
  );
  const slot = React.useMemo<AvatarSlotValue>(
    () => ({size, shape, report: setStatusLabel}),
    [size, shape],
  );

  const accessibleName = alt ?? name;
  // Given initials with no name or alt draw letters nothing reads (development warning, as for an interactive avatar).
  const unnamedInitials =
    givenInitials !== undefined &&
    givenInitials.trim() !== '' &&
    (accessibleName === undefined || accessibleName === '');
  React.useEffect(() => {
    if (__DEV__ && unnamedInitials) {
      console.warn(
        'Astryx: Avatar has initials but no name or alt, so screen readers get no name; pass name (or alt).',
      );
    }
  }, [unnamedInitials]);
  const label = composeLabel(strings, [accessibleName, statusLabel]);
  // A destination the navigation rule rejects is inert (src/internal/href.ts): no link role, nothing opens.
  const link = href !== undefined && isAcceptedHref(href) ? href : undefined;
  const isInteractive = link !== undefined || onClick !== undefined;
  if (isInteractive && !accessibleName) {
    warnUnnamed(link !== undefined ? 'href' : 'onClick');
  }

  // An omitted tooltip is the name, except in an Item or List row: there the row names the person already and owns the
  // press and long press, and a second press target per row (the tooltip's long press, measured for its hit slop on
  // every render) only competes with the row's. `tooltip` given explicitly is honoured anywhere.
  const inRow = React.useContext(ItemLineMarkContext) !== null;
  const tooltip = ownTooltip ?? !inRow;
  const words =
    tooltip === false ? undefined : tooltip === true ? name : tooltip;
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  const tooltipTrigger = useTooltipTrigger(words || undefined, ref, {
    hasAction: isInteractive,
  });
  const feedback = usePressFeedback(
    shape === 'circle' ? AVATAR_SIZE_DP[size] / 2 : 0,
  );
  const [isFocused, setFocused] = React.useState(false);
  const isPressTarget =
    isInteractive || tooltipTrigger.onLongPress !== undefined;
  // Only a press target is audited; a plain image hands the audit a ref that never holds a view.
  useTargetAudit(isPressTarget ? ref : NO_TARGET, {
    component: 'Avatar',
    hitSlop,
  });

  const baseProps = baseTargetProps(base);
  // In a group every avatar but the last is covered at its end edge by the next one: its initials centre in the rest.
  const isCovered =
    group !== null && position !== null && position.index < position.count - 1;
  const frameStyle = [
    s.frame,
    s.radius[shape],
    photo === undefined && s.fallbackRing,
    photo === undefined && palette !== null && palette.fill,
    isCovered && photo === undefined && initials
      ? s.coveredInitials[size]
      : null,
  ];
  const content = (
    <>
      <View style={frameStyle}>
        {photo !== undefined ? (
          <Image
            source={{uri: photo}}
            style={s.image}
            resizeMode="cover"
            accessible={false}
            onError={() => onPhotoError(photo)}
          />
        ) : initials ? (
          <RNText
            style={[
              s.initials[size],
              initialsAtTextSize(s.initials[size], fontScale),
              palette !== null && palette.text,
            ]}
            numberOfLines={1}>
            {initials}
          </RNText>
        ) : (
          <View style={s.silhouette}>
            <View
              style={[s.silhouetteHead[size], palette !== null && palette.icon]}
            />
            <View
              style={[s.silhouetteBody[size], palette !== null && palette.icon]}
            />
          </View>
        )}
      </View>
      {status !== undefined && status !== null ? (
        <View style={s.status[shape][size]} pointerEvents="none">
          <AvatarSlotContext.Provider value={slot}>
            {status}
          </AvatarSlotContext.Provider>
        </View>
      ) : null}
    </>
  );
  const rootStyle = [
    s.root,
    s.size[size],
    s.radius[shape],
    group !== null && position !== null && s.grouped[size],
    isFocused && s.focusRing,
    baseProps.style,
  ];
  // As a DropdownMenu's custom trigger it says the menu's open state and, with no tooltip words, the menu word.
  const expanded = useExpandedAccessibility(undefined, strings);
  const hint =
    words && words !== accessibleName
      ? tooltipTrigger.accessibilityHint
      : onClick !== undefined
        ? expanded.hint
        : undefined;

  if (!isPressTarget) {
    return (
      <View
        {...(label
          ? {
              accessible: true,
              accessibilityRole: 'image' as const,
              accessibilityLabel: label,
            }
          : {
              accessible: false,
              accessibilityElementsHidden: true,
              importantForAccessibility: 'no-hide-descendants' as const,
            })}
        {...baseProps}
        style={rootStyle}>
        {content}
      </View>
    );
  }

  const onPress = () => {
    onClick?.();
    if (link !== undefined) {
      openURL(link);
    }
  };
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      {...(isInteractive
        ? {onPress, android_ripple: feedback.androidRipple}
        : null)}
      onLongPress={tooltipTrigger.onLongPress}
      onPressOut={tooltipTrigger.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole={
        link !== undefined ? 'link' : onClick !== undefined ? 'button' : 'image'
      }
      accessibilityLabel={label}
      {...(hint ? {accessibilityHint: hint} : null)}
      {...(onClick !== undefined && link === undefined
        ? {
            accessibilityState: expanded.accessibilityState,
            ...(expanded.accessibilityValue !== undefined
              ? {accessibilityValue: expanded.accessibilityValue}
              : null),
          }
        : null)}
      style={rootStyle}>
      {state => (
        <>
          {content}
          {isInteractive ? (
            <View style={[frameStyle, s.overlayHost]} pointerEvents="none">
              {feedback.overlay(state)}
            </View>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

Avatar.astryxPart = 'Avatar';

/** The palette pairings Avatar's `color` takes, in hue order (red at 0°). */
const HUE_COLORS: ReadonlyArray<
  readonly [number, NonNullable<AvatarProps['color']>]
> = [
  [0, 'red'],
  [28, 'orange'],
  [52, 'yellow'],
  [130, 'green'],
  [172, 'teal'],
  [192, 'cyan'],
  [222, 'blue'],
  [272, 'purple'],
  [325, 'pink'],
  [360, 'red'],
];

/**
 * The Avatar palette colour nearest a hue in degrees (a data source's per-person hue): the theme's pairing, never a raw
 * colour. Non-finite hues get 'gray'.
 */
export function avatarColorForHue(
  hue: number,
): NonNullable<AvatarProps['color']> {
  if (!Number.isFinite(hue)) {
    return 'gray';
  }
  const h = ((hue % 360) + 360) % 360;
  let best = HUE_COLORS[0]!;
  for (const entry of HUE_COLORS) {
    if (Math.abs(entry[0] - h) < Math.abs(best[0] - h)) {
      best = entry;
    }
  }
  return best[1];
}
