// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Calendar/internal/presentation.ts
 * @input A date-family component's `presentation` / legacy `nativePicker` props, its calendar system, whether the
 *   native picker can express its props, the pointer kind, and the provider's state (platform switch + presentation default)
 * @output The surface the component draws: `native` (the platform's picker), `bottom-sheet`, `popover` or `text-input`
 *   (the Astryx surfaces), and whether an explicit `native` that cannot be honoured deserves a development warning
 * @position TimeInput, DateTimeInput and DateRangeInput call `useDatePresentation`; DateInput draws only the Astryx
 *   surfaces (`drawnDateInputSurface`, `useIgnoredDateInputPresentationWarning`); the pure
 *   `resolveDatePresentation` is what the tests and the doc site read. Core's vocabulary (utils/inputPresentation.ts)
 *   on React Native, with the library's own default (Astryx draws by default; native only where
 *   a theme or the app opts in):
 *   - `adaptive-bottom-sheet` (the library default; core's is `adaptive-native`): the bottom sheet on touch, the
 *     popover on a fine pointer. A theme's `native.presentation` (iOS Default: `'all'`) or the provider's
 *     `nativePresentation` (`'all'`, `{TimeInput: 'adaptive-native'}`) replaces it for an omitted prop.
 *   - `adaptive-native`: the native picker on touch (a phone is always touch) when the platform has a host
 *     for the control, else the bottom sheet; on a fine pointer (a mouse or trackpad seen on the field) the popover.
 *   - `native`: the native picker on every pointer; without a host the bottom sheet (touch) or popover (fine pointer),
 *     with the seam's one development warning per control.
 *   - `bottom-sheet`, `popover`, `text-input` (TimeInput): that Astryx surface on every pointer.
 *   - `nativePicker` (core's legacy prop): `touch` → `adaptive-native`, `always` → `native`, `never` → `adaptive-bottom-sheet`
 *     (TimeInput: `text-input`); `presentation` wins when both are set.
 *   - A calendar other than gregory/iso8601, or props the native picker cannot express (seconds, an increment it cannot
 *     step by, presets or span limits): never native; an explicit `native` warns in development.
 *   The native-host decision itself is the seam's (`usePresentation`, platform/presentation).
 */
import React from 'react';
import {useCapabilities} from '../../platform/capabilities/context';
import {isIOS} from '../../platform/constants';
import type {
  NativeControlName,
  SeamPresentation,
} from '../../platform/presentation/controls';
import type {NativePresentationState} from '../../platform/presentation/state';
import {providerPresentation} from '../../platform/presentation/state';
import {
  resolvePresentation,
  useNativePresentationState,
  usePresentation,
} from '../../platform/presentation/usePresentation';

/** Core `PickerPresentation`: DateInput, DateTimeInput (and the RN DateRangeInput extension). */
export type PickerPresentation =
  | 'popover'
  | 'bottom-sheet'
  | 'native'
  | 'adaptive-bottom-sheet'
  | 'adaptive-native';
/** Core `InputPresentation`: TimeInput adds the typed-only surface. */
export type InputPresentation = PickerPresentation | 'text-input';
/** Core `LegacyNativePicker` (`nativePicker`). */
export type LegacyNativePicker = 'touch' | 'always' | 'never';
/** What a date-family component draws. */
export type PickerSurface =
  'native' | 'bottom-sheet' | 'popover' | 'text-input';
/** Touch (`coarse`, every phone) or a mouse/trackpad (`fine`). */
export type PointerKind = 'coarse' | 'fine';

/**
 * The date family's default for an omitted `presentation` with no theme or provider opt-in: the Astryx picker (bottom
 * sheet on touch, popover on a fine pointer). A library default (contracts' `libraryDefaults`): core's
 * `DEFAULT_INPUT_PRESENTATION` is `adaptive-native`, but here Astryx draws unless a theme or the app asks for native.
 */
export const DEFAULT_PICKER_PRESENTATION: PickerPresentation =
  'adaptive-bottom-sheet';

/** Core `presentationFromNativePicker`. */
export function presentationFromNativePicker(
  nativePicker: LegacyNativePicker,
  component: 'date' | 'time',
): InputPresentation {
  if (nativePicker === 'touch') {
    return 'adaptive-native';
  }
  if (nativePicker === 'always') {
    return 'native';
  }
  return component === 'time' ? 'text-input' : 'adaptive-bottom-sheet';
}

/**
 * The minute step the native time picker can take for an increment, or null when it cannot (as in core: native only
 * where it can express the value). iOS UIDatePicker `minuteInterval` takes divisors of 60 up to 30; Android's
 * MaterialTimePicker has no step, so only 1.
 */
export function nativeMinuteInterval(increment: number): number | null {
  if (!Number.isInteger(increment) || increment < 1) {
    return null;
  }
  if (increment === 1) {
    return 1;
  }
  return isIOS() && increment <= 30 && 60 % increment === 0 ? increment : null;
}

/**
 * Whether the native time picker can honour a time min/max (as for the increment): iOS UIDatePicker bounds
 * its wheels and pill; Android's MaterialTimePicker takes no bounds, so a pick outside them could only be dropped, and
 * a TimeInput with min or max keeps the Astryx typed field there.
 */
export function nativeTimeBounds(
  min: string | undefined,
  max: string | undefined,
): boolean {
  return isIOS() || (!min && !max);
}

/** The calendars the native pickers show (core: the native date control is Gregorian). */
export function isNativeCalendar(calendar: string | undefined): boolean {
  return (
    calendar === undefined || calendar === 'gregory' || calendar === 'iso8601'
  );
}

export interface DatePresentationInput {
  readonly control: NativeControlName;
  readonly presentation?: InputPresentation | undefined;
  readonly nativePicker?: LegacyNativePicker | undefined;
  readonly kind: 'date' | 'time';
  readonly calendar?: string | undefined;
  /** The native picker can show what the props ask for (no seconds, a usable increment, no presets …). */
  readonly canExpress: boolean;
  readonly pointer: PointerKind;
}

export interface DatePresentationResolution {
  readonly surface: PickerSurface;
  /** The value after the prop, the legacy `nativePicker`, the provider and the default. */
  readonly effective: SeamPresentation;
  /** What the component hands the seam (`bottom-sheet` when the calendar or the props rule native out). */
  readonly passed: SeamPresentation;
  /** An explicit `native` that the calendar or the props ruled out: the component's development warning. */
  readonly warnsBlocked: boolean;
  /** `native` asked for and no host: the seam's development warning. */
  readonly warnsNoHost: boolean;
}

/** The drawn surface for an effective value on a pointer. */
function drawnSurface(
  effective: SeamPresentation,
  pointer: PointerKind,
): PickerSurface {
  if (
    effective === 'text-input' ||
    effective === 'popover' ||
    effective === 'bottom-sheet'
  ) {
    return effective;
  }
  return pointer === 'fine' ? 'popover' : 'bottom-sheet';
}

/** What a component's `presentation` asks for once `nativePicker` is folded in (undefined: the provider decides). */
export function requestedPresentation(
  presentation: InputPresentation | undefined,
  nativePicker: LegacyNativePicker | undefined,
  kind: 'date' | 'time',
): InputPresentation | undefined {
  return (
    presentation ??
    (nativePicker !== undefined
      ? presentationFromNativePicker(nativePicker, kind)
      : undefined)
  );
}

export interface DatePresentationOptions {
  /** The provider's `isPlatformEnabled` (default true). */
  readonly isPlatformEnabled?: boolean;
}

/** The pure resolution behind useDatePresentation (see the file comment). */
export function resolveDatePresentation(
  input: DatePresentationInput,
  state: NativePresentationState,
  {isPlatformEnabled = true}: DatePresentationOptions = {},
): DatePresentationResolution {
  const requested = requestedPresentation(
    input.presentation,
    input.nativePicker,
    input.kind,
  );
  const effective: SeamPresentation =
    requested ??
    providerPresentation(state, input.control) ??
    DEFAULT_PICKER_PRESENTATION;
  const wantsNative = effective === 'native' || effective === 'adaptive-native';
  const isBlocked = !isNativeCalendar(input.calendar) || !input.canExpress;
  // `adaptive-native` means native on touch only; a fine pointer keeps core's popover.
  const isFineAdaptive =
    effective === 'adaptive-native' && input.pointer === 'fine';
  const passed: SeamPresentation =
    wantsNative && !isBlocked && !isFineAdaptive ? effective : 'bottom-sheet';
  const seam = resolvePresentation(input.control, passed, state, {
    isPlatformEnabled,
    componentDefault: DEFAULT_PICKER_PRESENTATION,
  });
  const surface: PickerSurface =
    seam.presentation === 'native'
      ? 'native'
      : drawnSurface(effective, input.pointer);
  return {
    surface,
    effective,
    passed,
    warnsBlocked: effective === 'native' && isBlocked,
    warnsNoHost: seam.warns,
  };
}

const warnedBlocked = new Set<NativeControlName>();
let warnedIgnoredDateInput = false;

/** Test seam: let every control warn again about a blocked `native`, and DateInput about an ignored opt-in. */
export function resetDatePresentationWarnings(): void {
  warnedBlocked.clear();
  warnedIgnoredDateInput = false;
}

/**
 * DateInput's surface: it draws only the Astryx picker. `popover` and `bottom-sheet` force that surface; otherwise
 * (`adaptive-bottom-sheet`, unset) the popover once a mouse or trackpad is used on the field, else the bottom sheet.
 */
export function drawnDateInputSurface(
  presentation:
    'popover' | 'bottom-sheet' | 'adaptive-bottom-sheet' | undefined,
  pointer: PointerKind,
): 'popover' | 'bottom-sheet' {
  if (presentation === 'popover' || presentation === 'bottom-sheet') {
    return presentation;
  }
  return pointer === 'fine' ? 'popover' : 'bottom-sheet';
}

/** Whether a theme's or the provider's native presentation names DateInput itself (an `'all'` names no control). */
export function namesDateInput(state: NativePresentationState): boolean {
  return state.named.DateInput !== undefined;
}

/**
 * Development only: one warning when a theme's `native.presentation` or the provider's `nativePresentation` names
 * DateInput, which DateInput ignores (an `'all'` names no control and stays quiet). Logged once while rendering.
 */
export function useIgnoredDateInputPresentationWarning(): void {
  const state = useNativePresentationState();
  if (__DEV__ && !warnedIgnoredDateInput && namesDateInput(state)) {
    warnedIgnoredDateInput = true;
    console.warn(
      'Astryx: DateInput always draws the Astryx picker; nativePresentation for DateInput is ignored.',
    );
  }
}

/** The surface a date-family component draws in this subtree (see the file comment). */
export function useDatePresentation(
  input: DatePresentationInput,
): PickerSurface {
  const {isPlatformEnabled} = useCapabilities();
  const nativePresentation = useNativePresentationState();
  const resolution = resolveDatePresentation(input, nativePresentation, {
    isPlatformEnabled,
  });
  // The seam's own hook: it warns once per control when `native` has no host.
  usePresentation(
    input.control,
    resolution.passed,
    DEFAULT_PICKER_PRESENTATION,
  );
  const {control, calendar} = input;
  React.useEffect(() => {
    if (!__DEV__ || !resolution.warnsBlocked || warnedBlocked.has(control)) {
      return;
    }
    warnedBlocked.add(control);
    const why = isNativeCalendar(calendar)
      ? 'its props ask for what the native picker cannot show (seconds, an increment it cannot step by, a time min/max on Android, presets or span limits, or an InputGroup)'
      : `the native picker is Gregorian and calendar is '${String(calendar)}'`;
    console.warn(
      `Astryx: ${control} asked for presentation 'native', but ${why}; showing the Astryx picker instead.`,
    );
  }, [control, calendar, resolution.warnsBlocked]);
  return resolution.surface;
}

/**
 * Touch until a mouse or trackpad touches the field (iPad with a pointer, Mac Catalyst): `onPointerDown` goes on the
 * field's press target. Kept for the component's life (core decides per opening; a field rarely changes hands).
 */
export function usePointerKind(): {
  pointer: PointerKind;
  onPointerDown: (event: {nativeEvent: {pointerType?: string}}) => void;
} {
  const [pointer, setPointer] = React.useState<PointerKind>('coarse');
  const onPointerDown = React.useCallback(
    (event: {nativeEvent: {pointerType?: string}}) => {
      if (event.nativeEvent.pointerType === 'mouse') {
        setPointer('fine');
      }
    },
    [],
  );
  return {pointer, onPointerDown};
}
