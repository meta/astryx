// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TimeInput/internal/TimeSegment.tsx
 * @input The resolved state of one time field: its accessible name/hint, value (ISO `HH:MM[:SS]`), bounds, seconds,
 *   hour cycle, step, placeholder, size, status, disabled/loading, clear, the RN TextInput ref and base props
 * @output The bordered control box with a leading clock glyph and an RN TextInput (type a time), adjustable by the step
 * @position TimeInput draws one inside its field shell; DateTimeInput draws one beside its date segment.
 *   Typing is never intercepted: the draft commits on blur or Enter when it reads as a time (`intl.ts`
 *   parseTimeText: 24-hour, the locale's day periods or a/p, compact digits) inside min/max; an empty draft clears
 *   (`''`); anything else reverts. Without `hasSeconds` typed seconds are dropped.
 */
import React from 'react';
import {TextInput as RNTextInput} from 'react-native';
import type {AccessibilityActionEvent, TextInputInstance} from 'react-native';
import {
  formatTime,
  parseISOTime,
  parseTimeText,
  secondsToTime,
  timeToSeconds,
  toISOTime,
  type TimeParts,
} from '../../Calendar/internal/intl';
import {useFieldStyles, type FieldSize} from '../../Field/Field.styles';
import {InputClearButton} from '../../Field/InputClearButton';
import {ControlBox} from '../../Field/internal/ControlBox';
import {useEditableTextName} from '../../Field/internal/textFieldName';
import type {FieldStatusValue} from '../../Field/internal/fieldA11y';
import {useStrings} from '../../i18n/strings';
import {composeLabel} from '../../internal/a11y';
import type {BaseTargetProps} from '../../internal/base';
import {useFormInteraction} from '../../internal/interaction';
import {TIME_ICON} from '../TimeInput.styles';

export interface TimeSegmentProps {
  readonly component: string;
  /** Names the clear button ("Clear, <label>"). */
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string | undefined;
  readonly value: string;
  readonly onCommit: (value: string) => void;
  readonly min?: string | undefined;
  readonly max?: string | undefined;
  readonly hasSeconds: boolean;
  readonly isTwelveHour: boolean;
  /** Minutes per increment/decrement; a fractional value leaves the time unchanged (core). */
  readonly increment: number;
  readonly placeholder: string;
  readonly size: FieldSize;
  readonly status?: FieldStatusValue | undefined;
  readonly statusVariant: 'attached' | 'detached' | 'tooltip';
  readonly isGrouped: boolean;
  readonly isDisabled: boolean;
  readonly disabledMessage?: string | undefined;
  readonly isLoading: boolean;
  readonly hasClear: boolean;
  /** What the clear button clears (DateTimeInput: the whole date and time); default: this time. */
  readonly onClear?: (() => void) | undefined;
  readonly inputRef: React.RefObject<TextInputInstance | null>;
  readonly control: BaseTargetProps;
  readonly onFocusChange?: ((isFocused: boolean) => void) | undefined;
}

/** Seconds since midnight inside [min, max] (either may be absent). */
function withinBounds(
  seconds: number,
  min: string | undefined,
  max: string | undefined,
): boolean {
  const low = parseISOTime(min);
  const high = parseISOTime(max);
  return (
    (low === null || seconds >= timeToSeconds(low)) &&
    (high === null || seconds <= timeToSeconds(high))
  );
}

function clampSeconds(
  seconds: number,
  min: string | undefined,
  max: string | undefined,
): number {
  const low = parseISOTime(min);
  const high = parseISOTime(max);
  if (low !== null && seconds < timeToSeconds(low)) {
    return timeToSeconds(low);
  }
  if (high !== null && seconds > timeToSeconds(high)) {
    return timeToSeconds(high);
  }
  return seconds;
}

export function TimeSegment(props: TimeSegmentProps): React.JSX.Element {
  const {
    component,
    label,
    accessibilityLabel,
    accessibilityHint,
    value,
    onCommit,
    min,
    max,
    hasSeconds,
    isTwelveHour,
    increment,
    placeholder,
    size,
    status,
    statusVariant,
    isGrouped,
    isDisabled,
    disabledMessage,
    isLoading,
    hasClear,
    onClear,
    inputRef,
    control,
    onFocusChange,
  } = props;
  const s = useFieldStyles();
  const named = useEditableTextName(accessibilityLabel);
  const strings = useStrings();
  const form = useFormInteraction();
  const [draft, setDraft] = React.useState<string | null>(null);

  const parts = parseISOTime(value);
  const editable = !isDisabled && !isLoading;
  const show = (time: TimeParts) =>
    formatTime(time, strings, isTwelveHour, hasSeconds);
  const shown = parts ? show(parts) : '';

  const commit = (next: string) => {
    if (next !== value) {
      onCommit(next);
    }
  };
  const commitDraft = () => {
    if (draft === null) {
      return;
    }
    const text = draft.trim();
    if (text === '') {
      if (value !== '') {
        commit('');
      }
      return;
    }
    const parsed = parseTimeText(text, strings);
    if (parsed === null) {
      return;
    }
    const time = hasSeconds ? parsed : {...parsed, second: 0};
    if (withinBounds(timeToSeconds(time), min, max)) {
      commit(toISOTime(time, hasSeconds));
    }
  };
  const step = (direction: 1 | -1) => {
    if (!editable || !Number.isInteger(increment) || increment <= 0) {
      return;
    }
    form.markInteracted();
    let next: number;
    if (parts) {
      next = clampSeconds(
        timeToSeconds(
          secondsToTime(timeToSeconds(parts) + direction * increment * 60),
        ),
        min,
        max,
      );
    } else {
      // No value yet: start from the current local time, rounded down to the step, inside the bounds.
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      next = clampSeconds((minutes - (minutes % increment)) * 60, min, max);
    }
    const time = secondsToTime(next);
    commit(toISOTime(hasSeconds ? time : {...time, second: 0}, hasSeconds));
    if (draft !== null) {
      setDraft(show(time));
    }
  };
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') {
      step(1);
    }
    if (event.nativeEvent.actionName === 'decrement') {
      step(-1);
    }
  };

  return (
    <ControlBox
      component={component}
      size={size}
      isGrouped={isGrouped}
      isFocused={draft !== null}
      isDisabled={isDisabled}
      isLoading={isLoading}
      status={status}
      statusVariant={statusVariant}
      startIcon={TIME_ICON}
      disabledMessage={disabledMessage}
      onBoxTap={() => inputRef.current?.focus()}
      end={
        hasClear && (parts || onClear) && editable ? (
          <InputClearButton
            label={composeLabel(strings, [strings.clear, label])}
            onClick={() => {
              form.markInteracted();
              setDraft(null);
              if (onClear) {
                onClear();
              } else {
                commit('');
              }
              inputRef.current?.focus();
            }}
          />
        ) : null
      }>
      <RNTextInput
        ref={inputRef}
        {...control}
        accessible
        style={[s.input, isDisabled && s.inputDisabled, control.style]}
        value={draft ?? shown}
        onChangeText={text => {
          if (!editable) {
            return;
          }
          form.markInteracted();
          setDraft(text);
        }}
        editable={editable}
        placeholder={placeholder}
        placeholderTextColor={s.placeholder.color}
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        autoCapitalize="none"
        onSubmitEditing={() => {
          commitDraft();
          setDraft(null);
        }}
        onFocus={() => {
          setDraft(shown);
          onFocusChange?.(true);
        }}
        onBlur={() => {
          commitDraft();
          setDraft(null);
          onFocusChange?.(false);
        }}
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        {...named.inputProps}
        {...(accessibilityHint !== undefined ? {accessibilityHint} : null)}
        accessibilityState={{disabled: isDisabled, busy: isLoading}}
        accessibilityValue={{text: shown}}
        accessibilityActions={
          editable && Number.isInteger(increment) && increment > 0
            ? [{name: 'increment'}, {name: 'decrement'}]
            : []
        }
        onAccessibilityAction={onAccessibilityAction}
      />
      {named.element}
    </ControlBox>
  );
}
