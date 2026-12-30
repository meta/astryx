// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Native control presentation: the seam by which a component draws the operating system's own control (UIKit's
 * UIButton or UITextField, a Material 3 MaterialButton or TextInputLayout, a system date picker) instead of the Astryx
 * control this library draws, with its API unchanged. The vocabulary is core's (`packages/core/src/utils/
 * inputPresentation.ts`: DateInput/DateTimeInput/TimeInput `presentation`), where `native` and
 * `adaptive-native` name the OS surface:
 *
 *   <Button label="Save" presentation="native" />                                   one control
 *   <AstryxCapabilitiesProvider nativePresentation={{Button: 'adaptive-native'}}>   a subtree's default
 *   <AstryxCapabilitiesProvider nativePresentation="all">                           every control with a host
 *
 * - `presentation` on Button and TextInput (an RN addition; core's Button and TextInput have none):
 *   `default` the Astryx control; `native` always the OS control, falling back to default with one development warning
 *   per control when no host is available; `adaptive-native` the OS control when the platform host is present (a touch
 *   phone with the platform package), else default, silently. Omitted: the provider decides, else `default`.
 * - Controls whose core counterpart has `presentation` (DateInput, TimeInput, DateTimeInput) keep core's union; the
 *   seam reads its `native` and `adaptive-native` values and treats every other value (`popover`, `bottom-sheet`,
 *   `adaptive-bottom-sheet`, `text-input`) as the component's own surface.
 * - BottomSheet and the menus keep their own rule (`selectPresentation`, presentationHost.tsx) and are not in this seam.
 * - The native controls are the platform's (`@astryxdesign/react-native/controls`, read through
 *   `AstryxPlatform.capability('controls')` in hosts/controls.tsx) on iOS and Android. Without them — Jest, the web, an
 *   app that did not install the package, a control the platform has no equivalent for, the provider's
 *   `isPlatformEnabled={false}` — the control draws its default.
 * - The component maps its own props onto the native control's props below (labels, press, disabled, loading, icons,
 *   accessibility); the theme's accent is the native tint. What the native control looks like is the platform's.
 *
 * Lab code, not a stable API: these types may change without notice. A control joining the seam has its name
 * in NATIVE_CONTROL_NAMES (already listed), adds its host props to NativeControlPropsMap and its platform control to
 * hosts/controls.tsx.
 */
import type React from 'react';
import type {
  AccessibilityValue,
  ColorValue,
  StyleProp,
  ViewStyle,
} from 'react-native';
import type {
  NativeDatePickerProps,
  NativeDateRangePickerProps,
} from './pickers';

/**
 * `presentation` on an inline control with no core `presentation` (Button, TextInput): core's date-input vocabulary
 * narrowed to the values that apply. `default`: the Astryx control.
 */
export type ControlPresentation = 'default' | 'native' | 'adaptive-native';

/**
 * Every value the seam reads: ControlPresentation plus the surfaces of core's `InputPresentation` (DateInput,
 * DateTimeInput, TimeInput), which all resolve to the component's own surface.
 */
export type SeamPresentation =
  | ControlPresentation
  | 'text-input'
  | 'popover'
  | 'bottom-sheet'
  | 'adaptive-bottom-sheet';

/** Every control the seam knows. A name with no host props yet still takes the provider opt-in and `presentation`. */
export type NativeControlName =
  | 'Button'
  | 'TextInput'
  | 'DateInput'
  | 'TimeInput'
  | 'DateTimeInput'
  | 'DateRangeInput'
  | 'Switch'
  | 'Slider'
  | 'SegmentedControl'
  | 'Stepper';

export const NATIVE_CONTROL_NAMES: readonly NativeControlName[] = [
  'Button',
  'TextInput',
  'DateInput',
  'TimeInput',
  'DateTimeInput',
  'DateRangeInput',
  'Switch',
  'Slider',
  'SegmentedControl',
  'Stepper',
];

/**
 * The provider default for an omitted `presentation`: `'all'` (every control `adaptive-native`: the OS control where a
 * host exists, silently default elsewhere), `'none'` (every control `default`, over a component's own default too; a
 * nested provider's reset), or a map naming controls (`{Button: 'adaptive-native', TextInput: 'native'}`). A nested map
 * adds to its parent's choice.
 */
export type NativePresentationPreference =
  | 'all'
  | 'none'
  | Readonly<Partial<Record<NativeControlName, ControlPresentation>>>;

/** What a component's `presentation` resolves to: the OS control, or the component's own (default) surface. */
export type ResolvedPresentation = 'native' | 'default';

// ---------------------------------------------------------------------------------------------------------------
// Host props: what a component hands the platform's native control
// ---------------------------------------------------------------------------------------------------------------

// The light/dark appearance the native control should take and the touch keyboard a native text field asks for: the
// platform's types (one declaration each).
import type {
  NativeColorScheme,
  NativeKeyboardType,
} from '../../../platform/src/controls/types';
export type {NativeColorScheme, NativeKeyboardType};

/**
 * Button's native control (the host props; the platform's own `NativeButtonProps` is the app-facing view's). `variant` and `size` are Astryx's; the platform maps them to its system styles (iOS:
 * UIButton.Configuration filled / tinted / plain, a destructive red; Android: Material 3 filled / tonal / text).
 */
export interface NativeButtonHostProps {
  readonly label: string;
  readonly variant: 'primary' | 'secondary' | 'ghost' | 'destructive';
  readonly size: 'sm' | 'md' | 'lg';
  /**
   * `standard`, or a floating button (Button `elevation` other than `none`): iOS 26+ draws it in Liquid Glass
   * (`.prominentGlass()` for primary and destructive, `.glass()` otherwise); elsewhere it is `standard`.
   */
  readonly buttonStyle: 'standard' | 'glass';
  /** An Astryx icon name before the label; drawn as its SF Symbol where the name has one, else omitted. */
  readonly icon?: string;
  readonly isLoading: boolean;
  readonly isDisabled: boolean;
  readonly width: 'content' | 'fill';
  /** The theme's accent: the filled background, the tinted/plain foreground. */
  readonly tint: ColorValue;
  /** The theme's ink on the accent (`onAccent`): the label of a filled (primary) button, so a light accent stays legible. */
  readonly tintForeground: ColorValue;
  /** The theme's error colour, for `destructive`. */
  readonly destructiveTint: ColorValue;
  readonly colorScheme: NativeColorScheme;
  /** The theme's `native.buttonShape`: `theme` takes its element radius, `system` keeps the platform's own corners. */
  readonly cornerStyle: 'theme' | 'system';
  /** A completed activation (the control's own touch tracking decided it; see the platform's notes). */
  readonly onPress: () => void;
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string;
  readonly accessibilityRole: 'button' | 'link';
  /** The element's value: the busy word while `isLoading` (the platform carries no words of its own). */
  readonly accessibilityValue?: AccessibilityValue;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/**
 * Slider's native control (iOS UISlider): the thumb is the platform's; `onChange` hears its throttled value while it
 * moves, `onChangeEnd` the committed one (release, or one accessibility step). The component keeps its label block and
 * status (FieldShell) around it and draws its own slider for the shapes the platform control lacks.
 */
export interface NativeSliderHostProps {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly onChange: (value: number) => void;
  readonly onChangeEnd: (value: number) => void;
  /** True when a touch takes the thumb, false just before that touch's `onChangeEnd`; an accessibility step sends none. */
  readonly onSlidingChange: (isSliding: boolean) => void;
  readonly isDisabled: boolean;
  readonly isRTL: boolean;
  /** Android: Material's value indicator (Slider `valueDisplay: 'tooltip'`); iOS has none. */
  readonly showsValueIndicator: boolean;
  readonly colorScheme: NativeColorScheme;
  /** The filled track (the theme's accent); omitted under a theme that prefers the platform's own controls. */
  readonly minimumTrackTint?: ColorValue;
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string;
  readonly accessibilityValueText: string;
  readonly accessibilityStep: number;
}

/**
 * SegmentedControl's native control (iOS UISegmentedControl): the segments in order with the selected one's index; a tap
 * calls `onSelect` with its index. The component keeps its VisuallyHidden name before it and draws its own segments
 * wherever the native one would cut a title (large text, or `onFittingSize` wider than its room).
 */
export interface NativeSegmentedControlHostProps {
  readonly items: readonly {
    readonly label: string;
    readonly isLabelHidden: boolean;
    readonly icon?: string;
    readonly isDisabled: boolean;
  }[];
  readonly selectedIndex: number;
  readonly onSelect: (index: number) => void;
  readonly layout: 'hug' | 'fill';
  readonly size: 'sm' | 'md' | 'lg';
  readonly isDisabled: boolean;
  readonly colorScheme: NativeColorScheme;
  /** The control's fitting size, whenever it changes. */
  readonly onFittingSize: (size: {width: number; height: number}) => void;
  readonly testID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/** Focus control of a native text field (TextInput's InputHandle forwards to it). */
export interface NativeTextInputHandle {
  focus(): void;
  blur(): void;
  isFocused(): boolean;
}

/**
 * TextInput's native control: the text box only. The component keeps Astryx's label above it and its status and
 * description below (FieldShell), so a form mixing default and native fields lines up.
 */
export interface NativeTextInputProps {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly placeholder?: string;
  readonly size: 'sm' | 'md' | 'lg';
  readonly secureTextEntry: boolean;
  readonly keyboardType: NativeKeyboardType;
  /** UITextContentType / Android autofill hint: `password`, `emailAddress`, or none. */
  readonly textContentType: 'none' | 'password' | 'emailAddress';
  readonly returnKey?:
    'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
  readonly autoCapitalize: 'none' | 'sentences' | 'words' | 'characters';
  readonly autoCorrect: boolean;
  readonly spellCheck?: boolean;
  /** The platform's clear button while the field has text (UITextField `.whileEditing`; Material's clear-text end icon). */
  readonly hasClear: boolean;
  /** An Astryx icon name at the start of the box, drawn as its SF Symbol where the name has one. */
  readonly startIcon?: string;
  readonly isLoading: boolean;
  readonly editable: boolean;
  readonly isDisabled: boolean;
  /** The status colour of the box (error: red border and tint). The message is the component's, below the box. */
  readonly status?: 'error' | 'warning' | 'success';
  readonly autoFocus: boolean;
  readonly tint: ColorValue;
  readonly statusTint?: ColorValue;
  /**
   * The box: `bordered` (omitted) is the platform's own field; `filled` (a theme's `native.textField`, iOS Default) draws
   * no border, `fill` behind the text, `cornerRadius` continuous corners and `insetX` text insets, the status border
   * only while a status is set and the accent border while focused (iOS; Android keeps Material's field). `search` (TextInput
   * `type="search"`): the system search field, UISearchTextField on iOS (its own fill, magnifier and clear button),
   * Material's filled search box on Android (a full-round filled box with the magnifier and the clear-text icon).
   */
  readonly fieldStyle?: 'bordered' | 'filled' | 'search';
  readonly fill?: ColorValue;
  readonly cornerRadius?: number;
  readonly insetX?: number;
  readonly colorScheme: NativeColorScheme;
  readonly onFocus: () => void;
  readonly onBlur: () => void;
  readonly onSubmit: () => void;
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string;
  /** The field's handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeTextInputHandle>;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

/** Host props per control. A control joins the seam by adding its entry here (DateInput: its picker's props). */
export interface NativeControlPropsMap {
  readonly Button: NativeButtonHostProps;
  readonly TextInput: NativeTextInputProps;
  readonly Slider: NativeSliderHostProps;
  readonly SegmentedControl: NativeSegmentedControlHostProps;
  /** The date family's native pickers (pickers.ts): one picker type for the three single-value inputs. */
  readonly DateInput: NativeDatePickerProps;
  readonly TimeInput: NativeDatePickerProps;
  readonly DateTimeInput: NativeDatePickerProps;
  readonly DateRangeInput: NativeDateRangePickerProps;
}

/** The library's components over the platform's controls, by control name (hosts/controls.tsx builds them). */
export type NativeControlComponents = {
  readonly [K in keyof NativeControlPropsMap]?: React.ComponentType<
    NativeControlPropsMap[K]
  >;
};
