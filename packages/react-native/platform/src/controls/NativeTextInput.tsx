// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native TextInput host for the library's presentation seam: maps the library's NativeTextInputProps onto the
 * AstryxNativeTextField Fabric component (iOS: UITextField in the rounded style, ios/controls/AstryxNativeTextField.mm;
 * Android: a Material 3 outlined TextInputLayout, android/…/controls/AstryxNativeTextFieldManager.kt); `fieldStyle`
 * `search` sends the host's `search` prop: the system search field on both (UISearchTextField; Material's filled
 * search box).
 *
 * - Controlled text: every change the field reports carries its count; the wrapper sends the count of the latest it has
 *   seen back with `text`, so the field ignores a value older than what the person typed (React Native's scheme).
 * - Handle: focus/blur go to the field's commands; isFocused follows its focus events.
 * - Size: the field reports its height for the current size and font; until then the platform's standard height.
 * - Icon: the start icon resolves to its SF Symbol (iOS); Android draws none.
 * - Accessibility: the element props (`accessible`, label, hint, selected, language) reach the UITextField / EditText as
 *   the spec's `ax*` props; the host-level props (custom actions, escape, hidden, live region, modal) stay on the host.
 */
import React from 'react';
import {PixelRatio, Platform, StyleSheet} from 'react-native';
import type {HostComponent} from 'react-native';
import {AstryxPlatform, usePlatformAppearance} from '../index';
import type {NativeTextFieldProps as NativeTextInputProps} from '../index';
import {
  NATIVE_TEXT_FIELD_NAME,
  registerTestingReset,
  useNativeAppearance,
  useReportNoNativeView,
} from '../host';
import {hostAccessibilityOf} from '../accessibilityForward';
import {tokenReaches} from '../theme/tokenReach';
import {controlsHandles} from './handles';
import type {
  NativeProps as NativeTextFieldHostProps,
  TextFieldChangeEvent,
  TextFieldFocusEvent,
  TextFieldSizeEvent,
} from '../specs/controls/AstryxNativeTextFieldNativeComponent';
import {reportUnsupportedNames} from '../unsupportedNames';

/**
 * The field's height before it reports one, at the default text size (see NativeButton's ESTIMATED_HEIGHT for why it
 * must equal the report): the iOS field is its line plus 7 pt above and below (subheadline / body / title3: 32 / 35 /
 * 38 pt); this package's Material boxes are 40 / 48 / 56 dp.
 */

/** Whether the native text field is linked here (iOS UITextField; Android TextInputLayout). */
export function isNativeTextFieldAvailable(): boolean {
  return (
    controlsHandles().NativeTextField !== null &&
    controlsHandles().NativeTextFieldCommands !== null &&
    AstryxPlatform.isRegistered(NATIVE_TEXT_FIELD_NAME)
  );
}

const ESTIMATED_HEIGHT: Readonly<
  Record<NonNullable<NativeTextInputProps['size']>, number>
> = Platform.OS === 'ios' ? {sm: 32, md: 35, lg: 38} : {sm: 40, md: 48, lg: 56};

type HostInstance = React.ElementRef<HostComponent<NativeTextFieldHostProps>>;

export interface NativeTextFieldCommands {
  focus(view: HostInstance): void;
  blur(view: HostInstance): void;
}

export function createNativeTextInput(
  Host: HostComponent<NativeTextFieldHostProps>,
  commands: NativeTextFieldCommands,
): React.ComponentType<NativeTextInputProps> {
  function NativeTextInput(props: NativeTextInputProps): React.JSX.Element {
    reportUnsupportedNames('NativeTextFieldProps', props);
    const {
      value,
      onChangeText,
      placeholder,
      size = 'md',
      secureTextEntry = false,
      keyboardType = 'default',
      textContentType = 'none',
      returnKey,
      autoCapitalize = 'sentences',
      autoCorrect = true,
      spellCheck,
      hasClear = false,
      startSymbolName,
      isLoading = false,
      editable = true,
      isDisabled = false,
      status,
      autoFocus = false,
      tint: tintProp,
      statusTint,
      fieldStyle,
      fill,
      cornerRadius,
      insetX,
      colorScheme,
      onFocus,
      onBlur,
      onSubmit,
      accessibilityLabel = placeholder ?? '',
      accessibilityHint,
      accessible = true,
      accessibilityState,
      accessibilityLanguage,
      ref,
      testID,
      nativeID,
      style,
      ...rest
    } = props;
    // Defaults from the provider (principle 8): the tint is the app's accent, the scheme the provider's.
    const provided = usePlatformAppearance();
    const tint = tintProp ?? provided.accent;
    // Names and a mode across the bridge (README, "Appearance across the bridge"); `tint`, `cornerRadius` and `dark` stay
    // for older binaries. `fill` is the theme's own fill colour (absent when the theme asks for the system's fill).
    const appearance = useNativeAppearance(colorScheme, tint);
    // Exactly the tokens the map says reach this platform's field (theme/tokenReach.data.json): the filled box — `fieldStyle`,
    // `fill` (color.neutral), `cornerRadius` (radius.element) and `insetX` (space.s2) — is the iOS field's; Material's
    // outlined field cannot take it, so none of it is sent there.
    const sendsFilledBox = tokenReaches('NativeTextField', 'color.neutral');
    const host = React.useRef<HostInstance>(null);
    const focused = React.useRef(false);
    const [eventCount, setEventCount] = React.useState(0);
    const [height, setHeight] = React.useState<number | null>(null);
    // The handle comes through `ref` (React 19: a prop).
    let handle = ref;
    React.useImperativeHandle(
      handle,
      () => ({
        focus: () => {
          if (host.current) {
            commands.focus(host.current);
          }
        },
        blur: () => {
          if (host.current) {
            commands.blur(host.current);
          }
        },
        isFocused: () => focused.current,
      }),
      [],
    );
    const onTextChange = (event: {nativeEvent: TextFieldChangeEvent}) => {
      setEventCount(event.nativeEvent.eventCount);
      onChangeText(event.nativeEvent.text);
    };
    const onFocusChange = (event: {nativeEvent: TextFieldFocusEvent}) => {
      focused.current = event.nativeEvent.focused;
      if (event.nativeEvent.focused) {
        onFocus?.();
      } else {
        onBlur?.();
      }
    };
    const onIntrinsicSize = (event: {nativeEvent: TextFieldSizeEvent}) =>
      setHeight(event.nativeEvent.height);
    const startSystemImage =
      startSymbolName !== undefined && Platform.OS === 'ios'
        ? startSymbolName
        : undefined;
    return (
      <Host
        ref={host}
        style={StyleSheet.flatten([
          style,
          {
            height:
              height ??
              Math.ceil(
                ESTIMATED_HEIGHT[size] *
                  (Platform.OS === 'ios' ? PixelRatio.getFontScale() : 1),
              ),
          },
        ])}
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        text={value}
        mostRecentEventCount={eventCount}
        {...(placeholder !== undefined ? {placeholder} : null)}
        size={size}
        secure={secureTextEntry}
        keyboard={keyboardType}
        contentType={textContentType}
        returnKey={returnKey ?? 'default'}
        capitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        spellCheck={
          spellCheck === undefined ? 'default' : spellCheck ? 'yes' : 'no'
        }
        clearButton={hasClear}
        {...(startSystemImage !== undefined ? {startSystemImage} : null)}
        loading={isLoading}
        editable={editable}
        enabled={!isDisabled}
        status={status ?? 'none'}
        autoFocus={autoFocus}
        {...(tint !== undefined ? {tint} : null)}
        {...(statusTint !== undefined ? {statusTint} : null)}
        // The search field is both platforms' own (its own prop: a shipped union never grows); the filled box only the iOS
        // field's.
        fieldStyle={
          fieldStyle !== 'search' && sendsFilledBox
            ? (fieldStyle ?? 'bordered')
            : 'bordered'
        }
        search={fieldStyle === 'search'}
        {...(sendsFilledBox && fill !== undefined ? {fill} : null)}
        {...(sendsFilledBox && cornerRadius !== undefined
          ? {cornerRadius}
          : null)}
        {...(sendsFilledBox && insetX !== undefined ? {insetX} : null)}
        dark={appearance.colorScheme === 'dark'}
        appearance={appearance}
        // The element props: the field reads the spec's ax* props (revision 2 adds accessible, selected, language).
        axLabel={accessibilityLabel}
        {...(accessibilityHint !== undefined
          ? {axHint: accessibilityHint}
          : null)}
        axAccessible={accessible}
        axSelected={accessibilityState?.selected === true}
        axLanguage={accessibilityLanguage ?? ''}
        // Host-level props React Native applies to the host view itself.
        {...hostAccessibilityOf(rest)}
        onTextChange={onTextChange}
        onFocusChange={onFocusChange}
        onReturn={() => onSubmit?.()}
        onIntrinsicSize={onIntrinsicSize}
      />
    );
  }
  NativeTextInput.displayName = 'AstryxNativeTextInput';
  return NativeTextInput;
}

let ready: React.ComponentType<NativeTextInputProps> | null | undefined;

/**
 * The native text field over this binary's host view and commands. Where the view is absent (the web, Jest, an app
 * without the package) it renders `fallback` (nothing by default) and reports `onError({reason: 'no-native-view'})` once
 * (the absent-view contract, core's result.ts); `isNativeTextFieldAvailable()` says which, so the library draws its own.
 */
export function NativeTextField(
  props: NativeTextInputProps,
): React.JSX.Element | null {
  if (ready === undefined) {
    const Host = controlsHandles().NativeTextField;
    const commands = controlsHandles().NativeTextFieldCommands;
    ready =
      Host === null || commands === null
        ? null
        : createNativeTextInput(Host, commands);
  }
  // Before the absent check, so a dropped prop reports where the field draws its fallback too (once per name: the host
  // reports again for callers of createNativeTextInput).
  reportUnsupportedNames('NativeTextFieldProps', props);
  const Component = ready;
  const isAbsent = Component === null || !isNativeTextFieldAvailable();
  useReportNoNativeView(
    isAbsent,
    props.onError,
    'text field',
    undefined,
    'controls',
  );
  if (isAbsent) {
    return props.fallback === undefined ? null : <>{props.fallback}</>;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetNativeTextFieldForTesting(): void {
  ready = undefined;
}
registerTestingReset('NativeTextField', resetNativeTextFieldForTesting);
