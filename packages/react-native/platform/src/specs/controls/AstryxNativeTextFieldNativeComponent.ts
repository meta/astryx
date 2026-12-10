// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the native TextInput box (ios/controls/AstryxNativeTextField.mm: a UITextField in the system rounded
 * style; android/…/controls/AstryxNativeTextFieldManager.kt: a Material 3 TextInputLayout + TextInputEditText). The
 * library's TextInput renders it when its `presentation` resolves to native (src/controls/NativeTextInput.tsx maps the
 * props); Astryx keeps the label above and the description and status below.
 *
 * - Controlled text: `text` with `mostRecentEventCount` (React Native's TextInput scheme): the field applies `text` only
 *   when it has seen every change it sent, so a keystroke in flight is never overwritten by an older value.
 * - `status`: the box's border (and, for `error`, the caret) takes `statusTint`; the message stays the library's, below.
 * - `startSystemImage`: an SF Symbol at the start of the box (iOS leftView); Android draws none.
 * - `onIntrinsicSize`: the box's height for the current size and font; the wrapper takes it.
 * - Commands: focus, blur (TextInput's InputHandle).
 * - Accessibility (the inner UITextField / EditText is the element): `axAccessible`, `axLabel`, `axHint`, and on iOS
 *   `axSelected`, `axLanguage` and the accessibilityActions; the role and value are the field's own (its text). On
 *   Android the accessibilityActions stay on the host view (TalkBack offers them there, not on the EditText).
 * - Android ignores (accepts and drops): `axSelected`, `axLanguage`, `startSystemImage`, `fieldStyle`, `fill`, `cornerRadius`, `insetX` (the Material
 *   box draws its own; the wrapper does not send the filled box there — src/theme/tokenReach.data.json), and `spellCheck`
 *   (Android's spell checker follows the suggestions flag, `autoCorrect`).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-06. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {
  CodegenTypes,
  ColorValue,
  HostComponent,
  ViewProps,
} from 'react-native';

export type TextFieldChangeEvent = Readonly<{
  text: string;
  eventCount: CodegenTypes.Int32;
}>;
export type TextFieldFocusEvent = Readonly<{focused: boolean}>;
export type TextFieldSubmitEvent = Readonly<{text: string}>;
export type TextFieldSizeEvent = Readonly<{
  width: CodegenTypes.Float;
  height: CodegenTypes.Float;
}>;

export interface NativeProps extends ViewProps {
  text?: string;
  mostRecentEventCount?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  placeholder?: string;
  size?: CodegenTypes.WithDefault<'sm' | 'md' | 'lg', 'md'>;
  secure?: CodegenTypes.WithDefault<boolean, false>;
  keyboard?: CodegenTypes.WithDefault<
    'default' | 'email' | 'numeric' | 'decimal' | 'phone' | 'url' | 'search',
    'default'
  >;
  contentType?: CodegenTypes.WithDefault<
    'none' | 'password' | 'emailAddress',
    'none'
  >;
  returnKey?: CodegenTypes.WithDefault<
    | 'default'
    | 'enter'
    | 'done'
    | 'go'
    | 'next'
    | 'previous'
    | 'search'
    | 'send',
    'default'
  >;
  capitalize?: CodegenTypes.WithDefault<
    'none' | 'sentences' | 'words' | 'characters',
    'sentences'
  >;
  autoCorrect?: CodegenTypes.WithDefault<boolean, true>;
  spellCheck?: CodegenTypes.WithDefault<'default' | 'yes' | 'no', 'default'>;
  clearButton?: CodegenTypes.WithDefault<boolean, false>;
  startSystemImage?: string;
  loading?: CodegenTypes.WithDefault<boolean, false>;
  editable?: CodegenTypes.WithDefault<boolean, true>;
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  status?: CodegenTypes.WithDefault<
    'none' | 'error' | 'warning' | 'success',
    'none'
  >;
  autoFocus?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * The Astryx appearance (README, "Appearance across the bridge"): the mode (`light`, `dark`; '' = not given), the
   * theme's name and the accent — the one token colour that crosses — plus the theme's element radius (the filled
   * box's corners on iOS; README "Theme tokens that reach the native views"). Native resolves its own chrome from them
   * and prefers them, when `colorScheme` is set, over the legacy colour props, which stay for an older JavaScript.
   */
  appearance?: Readonly<{
    colorScheme?: string;
    themeName?: string;
    accent?: ColorValue;
    radius?: CodegenTypes.Float;
  }>;
  tint?: ColorValue;
  statusTint?: ColorValue;
  /**
   * iOS: `bordered` is UITextField's rounded rect; `filled` (a theme's filled field boxes) draws no border, `fill` behind
   * the text, continuous `cornerRadius` corners and `insetX` text insets, the status border while a status is set and the
   * `tint` border while focused. Android keeps Material's outlined field.
   */
  fieldStyle?: CodegenTypes.WithDefault<'bordered' | 'filled', 'bordered'>;
  /**
   * The system search field (the named feature `search-field`; SearchInput's `presentation` native), over `fieldStyle`:
   * iOS UISearchTextField (its own fill, magnifier and clear button; `startSystemImage`, `fill`, `cornerRadius` and
   * `insetX` do not apply; the field is replaced when this changes, the text carrying over), Android Material's filled
   * search box (a full-round filled TextInputLayout with no stroke but a status one, the magnifier at the start, the
   * clear-text icon at the end, 56 dp at every size). A binary without the feature ignores it (the bordered field).
   */
  search?: CodegenTypes.WithDefault<boolean, false>;
  fill?: ColorValue;
  cornerRadius?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  insetX?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  dark?: CodegenTypes.WithDefault<boolean, false>;
  /**
   * The UITextField (iOS) / EditText (Android) is the accessibility element and takes these (the host view keeps React
   * Native's own host-level props: actions, escape, hidden, live region). Revision 2 adds `axAccessible`
   * (`isAccessibilityElement` / `importantForAccessibility`), `axSelected` (the Selected trait) and `axLanguage`
   * (`accessibilityLanguage`; '' the app's). The field's value is its text, read by the OS itself.
   */
  axLabel?: string;
  axHint?: string;
  axAccessible?: CodegenTypes.WithDefault<boolean, true>;
  axSelected?: CodegenTypes.WithDefault<boolean, false>;
  axLanguage?: CodegenTypes.WithDefault<string, ''>;
  onTextChange?: CodegenTypes.DirectEventHandler<TextFieldChangeEvent>;
  onFocusChange?: CodegenTypes.DirectEventHandler<TextFieldFocusEvent>;
  onReturn?: CodegenTypes.DirectEventHandler<TextFieldSubmitEvent>;
  onIntrinsicSize?: CodegenTypes.DirectEventHandler<TextFieldSizeEvent>;
}

type NativeTextFieldType = HostComponent<NativeProps>;

interface NativeCommands {
  focus: (viewRef: React.ElementRef<NativeTextFieldType>) => void;
  blur: (viewRef: React.ElementRef<NativeTextFieldType>) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['focus', 'blur'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxNativeTextField',
) as NativeTextFieldType;
