// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native controls' props (the Astryx design language for native controls: variants, sizes and statuses are the
 * library's vocabulary, which these controls draw with UIKit and Material). Icons cross as symbol names: the iOS SF
 * Symbol for `symbolName`; the library maps its icon names to them (`PlatformSymbol`).
 *
 * Naming: `is*` / `has*` are for result fields, hook state and module methods; boolean
 * **view props** follow React Native's verb-phrase convention (`editable`, `autoFocus`, `secureTextEntry`,
 * `autoCorrect`, `spellCheck` are `TextInput`'s own names, principle 9), and a view stays internally consistent — these
 * two controls shipped with `isLoading` / `isDisabled` / `hasClear` and keep them. Vocabularies: the controls'
 * `keyboardType`, `returnKey` and `textContentType` values are Astryx's (`email`, `phone`, `decimal`; `done`, `go`, …;
 * `none`, `password`, `emailAddress`), not core's spellings; only the core-named props above take core's values.
 * `onSubmit()` is the field's return key (core's `onSubmitEditing`); the text is `value`. Handles arrive through `ref`
 * (React 19: a prop).
 */
import type React from 'react';
import type {ColorValue, StyleProp, ViewStyle} from 'react-native';
import type {AbsentViewProps} from '../absentView';
import type {AccessibilityProps} from '../accessibility';

export type NativeColorScheme = 'light' | 'dark';

/** One segment of the native segmented control. */
export interface NativeSegment {
  readonly title: string;
  /** Draw only the image (`systemImage`), named by `accessibilityLabel` (default false). */
  readonly isTitleHidden?: boolean;
  /** The SF Symbol drawn for a hidden title (iOS; UIKit draws a title or an image in a segment, not both). */
  readonly symbolName?: string;
  /** Default false. */
  readonly isDisabled?: boolean;
  /** Default: `title`. */
  readonly accessibilityLabel?: string;
}

/**
 * The native segmented control's props (iOS: UISegmentedControl; Android has no host). `selectedIndex` is controlled (-1
 * none); a tap calls `onChange` with the segment's index and the control shows it at once. `layout` `hug` sizes segments
 * to their content, `fill` makes them equal; `size` sets the height (28 / 32 / 40 pt at the default text size, scaled with
 * Dynamic Type, as the titles are). `onFittingSize` reports the control's own fitting size, so a caller can tell when the
 * titles no longer fit its room (UIKit would truncate them).
 */
export interface NativeSegmentedControlProps extends AbsentViewProps {
  readonly segments: readonly NativeSegment[];
  readonly selectedIndex: number;
  readonly onChange: (index: number) => void;
  /** Default `hug`. */
  readonly layout?: 'hug' | 'fill';
  /** Default `md`. */
  readonly size?: 'sm' | 'md' | 'lg';
  /** Default false. */
  readonly isDisabled?: boolean;
  /** Default: the `PlatformAppearanceProvider`'s scheme. */
  readonly colorScheme?: NativeColorScheme;
  /** The selected segment's fill and title colour; default UIKit's own. */
  readonly selectedTint?: ColorValue;
  readonly selectedForeground?: ColorValue;
  /** The control's name, read before its segments. */
  readonly accessibilityLabel?: string;
  /** The control's fitting size (its content's own width; the height for `size`), reported whenever it changes. */
  readonly onFittingSize?: (size: {width: number; height: number}) => void;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/** What the system paste control pastes: plain text, a URL, an image. */
export type NativePasteType = 'text' | 'url' | 'image';

/**
 * One paste through the system paste control: `text` (the plain text), `url` (the absolute URL as a string) or `image`
 * (`uri` a PNG file the platform wrote under the app's temporary folder, valid until the next launch: the app copies what it keeps; `width` and
 * `height` in pixels).
 */
export type NativePasteValue =
  | {readonly type: 'text'; readonly text: string}
  | {readonly type: 'url'; readonly url: string}
  | {
      readonly type: 'image';
      readonly uri: string;
      readonly width: number;
      readonly height: number;
    };

/**
 * The system paste control's props (iOS 16+: UIPasteControl; Android and older iOS: none). The person taps the system's
 * own control, so iOS shows no paste prompt; what was pasted reaches JavaScript only through `onPaste`. UIKit enables the
 * control only while the pasteboard holds one of `acceptedTypes` (default text). The words and glyph are the system's;
 * the colours and corner radius are the configuration's, when sent. Inside a Preview project's window nothing is
 * delivered (fail-closed).
 */
/** What the system paste control shows: its glyph and word, or the word only. */
export type NativePasteDisplayMode = 'iconAndLabel' | 'label';

export interface NativePasteControlProps extends AbsentViewProps {
  readonly onPaste: (value: NativePasteValue) => void;
  /** Default `['text']`. */
  readonly acceptedTypes?: ReadonlyArray<NativePasteType>;
  /** Default false. */
  readonly isDisabled?: boolean;
  /** The words and glyph; default UIKit's. */
  readonly foregroundTint?: ColorValue;
  /** The fill; default UIKit's. */
  readonly backgroundTint?: ColorValue;
  /** A fixed corner radius; default UIKit's capsule. */
  readonly cornerRadius?: number;
  /**
   * `iconAndLabel` (default): the system's glyph and word; `label`: the word only (UIPasteControl's labelOnly; AstryxPasteControl
   * revision 2 — an older binary keeps icon and label, and the view is still sized by that binary's own report).
   */
  readonly displayMode?: NativePasteDisplayMode;
  /** Default: the `PlatformAppearanceProvider`'s scheme. */
  readonly colorScheme?: NativeColorScheme;
  /** What pasting does, spoken after the system's name ("Paste", which is not overridable: a secure control's words). */
  readonly accessibilityHint?: string;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * The native slider's props (iOS: UISlider; Android: none yet). The thumb is the platform's: `onChange` hears the value at
 * most once per `changeInterval` ms (default 100) while the thumb moves, `onChangeEnd` the value on release and after each
 * accessibility increment or decrement; a `value` that arrives mid-drag waits for the release. A controlled value that
 * does not follow a release snaps the thumb back. `isRTL` mirrors it (minimum on the right).
 */
export interface NativeSliderProps extends AbsentViewProps {
  readonly value: number;
  /** Default 0. */
  readonly min?: number;
  /** Default 1. */
  readonly max?: number;
  /** Default 0 (continuous). */
  readonly step?: number;
  readonly onChange?: (value: number) => void;
  readonly onChangeEnd?: (value: number) => void;
  readonly onSlidingChange?: (sliding: boolean) => void;
  /** Default 100. */
  readonly changeInterval?: number;
  /** Default false. */
  readonly isDisabled?: boolean;
  /** Default false. */
  readonly isRTL?: boolean;
  /** Android: Material's value indicator while dragging (the value words); iOS has none. Default false. */
  readonly showsValueIndicator?: boolean;
  /** Default: the `PlatformAppearanceProvider`'s scheme. */
  readonly colorScheme?: NativeColorScheme;
  /** The filled (minimum) track, the rest of the track and the thumb; default UIKit's own. */
  readonly minimumTrackTint?: ColorValue;
  readonly maximumTrackTint?: ColorValue;
  readonly thumbTint?: ColorValue;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  /** The value's words (a time, a price); default UIKit's percentage. */
  readonly accessibilityValueText?: string;
  /** One increment or decrement; default `step`, else a tenth of the range. */
  readonly accessibilityStep?: number;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * The native button's props. Every styling prop has a default (principle 8: `<NativeButton label="Save" onPress={…} />`
 * is the hello world): `variant` primary, `size` md, `buttonStyle` standard, `width` content, the tints from the
 * `PlatformAppearanceProvider`'s accent (else the platform's own), `colorScheme` from the provider, the accessible name
 * from `label`.
 *
 * Accessibility (`AccessibilityProps`): the element is the control itself — iOS's UIButton takes `accessible`,
 * `accessibilityLabel`, `accessibilityHint`, the role (`button` or `link`), `accessibilityState.selected` / `.busy`,
 * `accessibilityValue.text` and `accessibilityLanguage` through the spec's `ax*` props; Android's MaterialButton is the
 * host view and takes the standard props. `accessibilityState.disabled` is `isDisabled` (the control is disabled for
 * real); `checked` and `expanded` are ignored (a native button is neither checkable nor a disclosure). Custom actions,
 * escape, `accessibilityElementsHidden`, `importantForAccessibility`, `accessibilityViewIsModal` and the live region are
 * the host view's. While `isLoading`, pass the busy word as `accessibilityValue.text` (the binary carries no words).
 */
export interface NativeButtonProps extends AbsentViewProps, AccessibilityProps {
  readonly label: string;
  /** Default `primary`. */
  readonly variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  /** Default `md`. */
  readonly size?: 'sm' | 'md' | 'lg';
  /** Default `standard`. */
  readonly buttonStyle?: 'standard' | 'glass';
  /** The SF Symbol drawn before the label (iOS; Android draws no icon). */
  readonly symbolName?: string;
  /** Default false. */
  readonly isLoading?: boolean;
  /** Default false. */
  readonly isDisabled?: boolean;
  /** Default `content`. */
  readonly width?: 'content' | 'fill';
  /** The button's tint; default: the `PlatformAppearanceProvider`'s accent, else the platform's own. */
  readonly tint?: ColorValue;
  /** The label colour on a filled button; default: the platform's own. */
  readonly tintForeground?: ColorValue;
  /**
   * The destructive variant's tint on Android (Material has no destructive style of its own); default: the platform's
   * own. iOS keeps the system's destructive red by design and ignores it, so a destructive button reads as every other
   * iOS app's. @platform android
   */
  readonly destructiveTint?: ColorValue;
  /** Default: the `PlatformAppearanceProvider`'s scheme. */
  readonly colorScheme?: NativeColorScheme;
  /**
   * The button's corners: `theme` (default) takes the `PlatformAppearanceProvider`'s element radius (a fixed corner
   * style on iOS, MaterialButton's cornerRadius on Android; glass keeps its capsule); `system` keeps the platform's own
   * shape (UIKit's dynamic corners, Material's shape) whatever the provider's radius.
   */
  readonly cornerStyle?: 'theme' | 'system';
  readonly onPress: () => void;
  /** Default: `label`. */
  readonly accessibilityLabel?: string;
  /** Default `button`; the control honours `button` and `link` (any other role reads as `button`). */
  readonly accessibilityRole?: 'button' | 'link';
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

export type NativeKeyboardType =
  'default' | 'email' | 'numeric' | 'decimal' | 'phone' | 'url' | 'search';

export interface NativeTextFieldHandle {
  focus(): void;
  blur(): void;
  isFocused(): boolean;
}

/**
 * The native text field's props. Every option has a default (`<NativeTextField value={v} onChangeText={set} />` is the
 * hello world): `size` md, React Native core's `TextInput` defaults for the core-named props (`autoCapitalize`
 * sentences, `autoCorrect` true, `editable` true, `secureTextEntry` false, `autoFocus` false), `keyboardType` default,
 * `textContentType` none, no clear button, the tint from the `PlatformAppearanceProvider`'s accent (else the
 * platform's own), `colorScheme` from the provider, the accessible name from `placeholder`.
 *
 * Accessibility (`AccessibilityProps`): the element is the field itself (UITextField / EditText), which takes
 * `accessible`, `accessibilityLabel`, `accessibilityHint`, `accessibilityState.selected` and `accessibilityLanguage`
 * through the spec's `ax*` props; its role is a text field's and its value is its text (both the OS's own:
 * `accessibilityRole`, `accessibilityValue`, `accessibilityState.checked` / `.expanded` / `.busy` are accepted and
 * ignored); `accessibilityState.disabled` is `isDisabled`. Custom actions, escape, `accessibilityElementsHidden`,
 * `importantForAccessibility`, `accessibilityViewIsModal` and the live region are the host view's.
 */
export interface NativeTextFieldProps
  extends AbsentViewProps, AccessibilityProps {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly placeholder?: string;
  /** Default `md`. */
  readonly size?: 'sm' | 'md' | 'lg';
  /** Default false (core's). */
  readonly secureTextEntry?: boolean;
  /** Default `default`. */
  readonly keyboardType?: NativeKeyboardType;
  /** Default `none`. */
  readonly textContentType?: 'none' | 'password' | 'emailAddress';
  readonly returnKey?:
    'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
  /** Default `sentences` (core's). */
  readonly autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Default true (core's). */
  readonly autoCorrect?: boolean;
  readonly spellCheck?: boolean;
  /** Default false. */
  readonly hasClear?: boolean;
  /** The SF Symbol at the field's start (iOS). */
  readonly startSymbolName?: string;
  /** Default false. */
  readonly isLoading?: boolean;
  /** Default true (core's). */
  readonly editable?: boolean;
  /** Default false. */
  readonly isDisabled?: boolean;
  readonly status?: 'error' | 'warning' | 'success';
  /** Default false (core's). */
  readonly autoFocus?: boolean;
  /** The field's tint; default: the `PlatformAppearanceProvider`'s accent, else the platform's own. */
  readonly tint?: ColorValue;
  readonly statusTint?: ColorValue;
  /** `search`: the system search field (iOS UISearchTextField; Android Material's filled search box). */
  readonly fieldStyle?: 'bordered' | 'filled' | 'search';
  readonly fill?: ColorValue;
  readonly cornerRadius?: number;
  readonly insetX?: number;
  /** Default: the `PlatformAppearanceProvider`'s scheme. */
  readonly colorScheme?: NativeColorScheme;
  readonly onFocus?: () => void;
  readonly onBlur?: () => void;
  readonly onSubmit?: () => void;
  /** Default: `placeholder`. */
  readonly accessibilityLabel?: string;
  /** The field's handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeTextFieldHandle>;
  /** @deprecated Use `ref`. Removed in 0.8.0. */
  readonly handleRef?: React.Ref<NativeTextFieldHandle>;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}
