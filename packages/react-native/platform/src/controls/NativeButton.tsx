// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native Button host for the library's presentation seam: maps the library's NativeButtonProps onto the
 * AstryxNativeButton Fabric component (iOS: UIButton.Configuration, ios/controls/AstryxNativeButton.mm; Android: a
 * Material 3 MaterialButton, android/…/controls/AstryxNativeButtonManager.kt) and sizes the view with the control's
 * reported fitting size.
 *
 * - Icon: `symbolName` is the SF Symbol drawn before the label (iOS; the library resolves its icon names); Android draws none.
 * - Accessibility: iOS hands the element props (`accessible`, label, hint, link, selected, busy, value, language) to the
 *   UIButton (the element) as the spec's `ax*` props; Android's MaterialButton is the host view and takes the standard
 *   props. The host-level props (custom actions, escape, hidden, live region, modal) go to the host on both.
 * - Size: before the first report the view takes an estimate (the platform's control height, the label's rough width),
 *   then the reported size; a later mount of the same button (label, size, variant, style, icon, loading, text size)
 *   starts at the size it reported last. `width: fill` keeps the caller's stretch and only takes the height.
 * - Press: the control's own tracking decides (see the native files); every completed activation calls `onPress`.
 */
import React from 'react';
import {PixelRatio, Platform, StyleSheet} from 'react-native';
import type {HostComponent, ViewStyle} from 'react-native';
import {AstryxPlatform, usePlatformAppearance} from '../index';
import type {NativeButtonProps} from '../index';
import {
  NATIVE_BUTTON_NAME,
  PRESS_SLOP,
  registerTestingReset,
  useNativeAppearance,
  useReportNoNativeView,
} from '../host';
import {hostAccessibilityOf} from '../accessibilityForward';
import {tokenReaches} from '../theme/tokenReach';
import {controlsHandles} from './handles';
import type {
  IntrinsicSizeEvent,
  NativeProps as NativeButtonHostProps,
} from '../specs/controls/AstryxNativeButtonNativeComponent';

/** Whether the native button is linked here (iOS UIButton.Configuration; Android MaterialButton). */
export function isNativeButtonAvailable(): boolean {
  return (
    controlsHandles().NativeButton !== null &&
    AstryxPlatform.isRegistered(NATIVE_BUTTON_NAME)
  );
}

/**
 * The control's height before it reports one, at the default text size: UIButton.Configuration small / medium / large
 * measure 28 / 35 / 51 pt (rounded up, iOS 26–27 simulator); this package's Material buttons are 32 / 40 / 48 dp. It must
 * equal the reported height: a host whose height changes after its first layout reads, to a parent that measures its
 * child twice (the doc site's stage), as content that collapses when shrink-wrapped, and the stage then gave the button
 * its whole width (the Button page's hero drew the native button at the start). Scaled with the text size until the
 * report arrives.
 */
const ESTIMATED_HEIGHT: Readonly<
  Record<NonNullable<NativeButtonProps['size']>, number>
> = Platform.OS === 'ios' ? {sm: 28, md: 35, lg: 51} : {sm: 32, md: 40, lg: 48};

export function createNativeButton(
  Host: HostComponent<NativeButtonHostProps>,
): React.ComponentType<NativeButtonProps> {
  /**
   * The size each button reported, by what it depends on (`sizeKey`), for the next mount of the same button. Bounded:
   * past REPORTED_SIZES_MAX distinct keys the oldest is forgotten (a Map keeps insertion order), so a process that draws
   * many distinct labels does not grow it for its life.
   */
  const reportedSizes = new Map<string, {width: number; height: number}>();
  const REPORTED_SIZES_MAX = 256;
  const remember = (key: string, size: {width: number; height: number}) => {
    reportedSizes.delete(key);
    reportedSizes.set(key, size);
    if (reportedSizes.size > REPORTED_SIZES_MAX) {
      const oldest = reportedSizes.keys().next().value;
      if (oldest !== undefined) {
        reportedSizes.delete(oldest);
      }
    }
  };
  function NativeButtonInner({
    label,
    variant = 'primary',
    size = 'md',
    buttonStyle = 'standard',
    symbolName,
    isLoading = false,
    isDisabled = false,
    width = 'content',
    tint: tintProp,
    tintForeground,
    destructiveTint,
    colorScheme,
    cornerStyle = 'theme',
    onPress,
    accessibilityLabel = label,
    accessibilityHint,
    accessibilityRole = 'button',
    accessible = true,
    accessibilityState,
    accessibilityValue,
    accessibilityLanguage,
    testID,
    nativeID,
    style,
    ...rest
  }: NativeButtonProps): React.JSX.Element {
    // Defaults from the provider (principle 8): the tint is the app's accent, the scheme the provider's.
    const provided = usePlatformAppearance();
    const tint = tintProp ?? provided.accent;
    // Names and a mode across the bridge (README, "Appearance across the bridge"); `tint`/`dark` stay for older binaries.
    // `cornerStyle: 'system'` sends no radius (0: the platform's own shape on both sides) in place of the theme's.
    const themed = useNativeAppearance(colorScheme, tint);
    const appearance = React.useMemo(
      () =>
        cornerStyle === 'system' && themed.radius !== 0
          ? {...themed, radius: 0}
          : themed,
      [cornerStyle, themed],
    );
    // Exactly the tokens the map says reach this platform's button (theme/tokenReach.data.json): the destructive tint is
    // Android's (iOS draws UIKit's systemRed with the destructive role), so it is not sent where it cannot reach.
    const sendsDestructiveTint =
      destructiveTint !== undefined &&
      tokenReaches('NativeButton', 'color.error');
    const systemImage =
      symbolName !== undefined && Platform.OS === 'ios'
        ? symbolName
        : undefined;
    const fontScale = Platform.OS === 'ios' ? PixelRatio.getFontScale() : 1;
    const estimate = Math.ceil(ESTIMATED_HEIGHT[size] * fontScale);
    // What the control's size depends on. The size the control last reported for it is kept for every later mount of
    // the same button, so a button drawn again (a Default | Native switch, a list row coming back) starts at its exact
    // size instead of the estimate and does not settle a frame later.
    const sizeKey = `${label}|${size}|${variant}|${buttonStyle}|${systemImage ?? ''}|${isLoading ? 1 : 0}|${fontScale}`;
    const keyRef = React.useRef(sizeKey);
    keyRef.current = sizeKey;
    const [measured, setMeasured] = React.useState<{
      key: string;
      width: number;
      height: number;
    } | null>(null);
    const onIntrinsicSize = React.useCallback(
      (event: {nativeEvent: IntrinsicSizeEvent}) => {
        const {width: w, height: h} = event.nativeEvent;
        const key = keyRef.current;
        remember(key, {width: w, height: h});
        setMeasured(previous =>
          previous?.key === key && previous.width === w && previous.height === h
            ? previous
            : {key, width: w, height: h},
        );
      },
      [],
    );
    const known =
      measured !== null && measured.key === sizeKey
        ? measured
        : (reportedSizes.get(sizeKey) ?? measured);

    const sizing: ViewStyle = {
      height: known?.height ?? estimate,
      ...(width === 'content'
        ? {width: known?.width ?? estimate + label.length * 8, maxWidth: '100%'}
        : null),
    };
    return (
      <Host
        style={StyleSheet.flatten([style, sizing])}
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        title={label}
        variant={variant}
        size={size}
        buttonStyle={buttonStyle}
        {...(systemImage !== undefined ? {systemImage} : null)}
        loading={isLoading}
        enabled={!isDisabled}
        {...(tint !== undefined ? {tint} : null)}
        {...(tintForeground !== undefined ? {tintForeground} : null)}
        {...(sendsDestructiveTint ? {destructiveTint} : null)}
        dark={appearance.colorScheme === 'dark'}
        appearance={appearance}
        pressSlop={PRESS_SLOP}
        // The element props: the UIButton reads the spec's ax* props (revision 2 adds accessible, selected, value, language).
        axLabel={accessibilityLabel}
        {...(accessibilityHint !== undefined
          ? {axHint: accessibilityHint}
          : null)}
        axLink={accessibilityRole === 'link'}
        axBusy={isLoading || accessibilityState?.busy === true}
        axAccessible={accessible}
        axSelected={accessibilityState?.selected === true}
        axValue={accessibilityValue?.text ?? ''}
        axLanguage={accessibilityLanguage ?? ''}
        // Host-level props React Native applies to the host view itself (custom actions, escape, hidden, live region, modal).
        {...hostAccessibilityOf(rest)}
        // Android: the MaterialButton is the host view and the element, so the standard props land on it (iOS ignores
        // them: the host is not accessible there).
        {...(Platform.OS === 'android'
          ? {
              accessible,
              accessibilityRole,
              accessibilityLabel,
              ...(accessibilityHint !== undefined ? {accessibilityHint} : null),
              accessibilityState: {
                ...accessibilityState,
                disabled: isDisabled,
                busy: isLoading || accessibilityState?.busy === true,
              },
              ...(accessibilityValue !== undefined
                ? {accessibilityValue}
                : null),
              ...(accessibilityLanguage !== undefined
                ? {accessibilityLanguage}
                : null),
            }
          : null)}
        onNativePress={() => onPress()}
        onIntrinsicSize={onIntrinsicSize}
      />
    );
  }
  NativeButtonInner.displayName = 'AstryxNativeButton';
  return NativeButtonInner;
}

let ready: React.ComponentType<NativeButtonProps> | null | undefined;

/**
 * The native button over this binary's host view. Where the view is absent (the web, Jest, an app without the package)
 * it renders `fallback` (nothing by default) and reports `onError({reason: 'no-native-view'})` once (the absent-view
 * contract, core's result.ts); `isNativeButtonAvailable()` says which, so the library draws its own button instead.
 */
export function NativeButton(
  props: NativeButtonProps,
): React.JSX.Element | null {
  if (ready === undefined) {
    const Host = controlsHandles().NativeButton;
    ready = Host === null ? null : createNativeButton(Host);
  }
  const Component = ready;
  const isAbsent = Component === null || !isNativeButtonAvailable();
  useReportNoNativeView(
    isAbsent,
    props.onError,
    'button',
    undefined,
    'controls',
  );
  if (isAbsent) {
    return props.fallback === undefined ? null : <>{props.fallback}</>;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetNativeButtonForTesting(): void {
  ready = undefined;
}
registerTestingReset('NativeButton', resetNativeButtonForTesting);
