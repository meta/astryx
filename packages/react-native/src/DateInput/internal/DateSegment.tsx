// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DateInput/internal/DateSegment.tsx
 * @input The resolved state of one date field: its accessible name/hint, value (ISO date), bounds, calendar settings,
 *   display format, placeholder, size, status, disabled/loading, clear, the RN TextInput ref and base props
 * @output The bordered control box with a leading calendar toggle (a bare glyph with a hit slop, core's anatomy) and an
 *   RN TextInput (type a date); the toggle opens the calendar in a BottomSheet, or (`surface="popover"`, a fine pointer
 *   or `presentation="popover"`) in a Popover anchored to it; the text field is also an adjustable element (swipe up/down: a day; custom actions: a month)
 * @position DateInput draws one inside its field shell; DateTimeInput draws one beside its time segment.
 *   Typing is never intercepted: the draft commits on blur or Enter when it reads as a date inside min/max (locale
 *   order, month names, ISO; `intl.ts`), an empty draft clears (`''`), anything else reverts.
 *   Focus: the sheet's calendar takes screen-reader focus on its selected day when it opens; focus returns to the
 *   calendar button when it closes (the events are sent; what VoiceOver/TalkBack do is not measured).
 */
import React from 'react';
import {TextInput as RNTextInput, View} from 'react-native';
import type {
  AccessibilityActionEvent,
  HostInstance,
  TextInputInstance,
} from 'react-native';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {CalendarView} from '../../Calendar/internal/CalendarView';
import {
  addDays,
  addMonths,
  clampISO,
  isOutOfBounds,
  parseISODate,
  todayISO,
} from '../../Calendar/internal/dates';
import {
  formatDate,
  formatDayLabel,
  parseDateText,
  relativeWords,
  type DateDisplayFormat,
} from '../../Calendar/internal/intl';
import {useFieldStyles, type FieldSize} from '../../Field/Field.styles';
import {InputClearButton} from '../../Field/InputClearButton';
import {ControlBox} from '../../Field/internal/ControlBox';
import {FieldGlyphButton} from '../../Field/internal/FieldGlyphButton';
import {useEditableTextName} from '../../Field/internal/textFieldName';
import type {FieldStatusValue} from '../../Field/internal/fieldA11y';
import {useStrings} from '../../i18n/strings';
import {composeLabel, useAccessibilityFocusReturn} from '../../internal/a11y';
import type {BaseTargetProps} from '../../internal/base';
import {useFormInteraction} from '../../internal/interaction';
import {Popover} from '../../Popover/Popover';
import {PopoverAnchorContext} from '../../Popover/internal/anchored';
import {DATE_TOGGLE_ICON, useDateInputStyles} from '../DateInput.styles';

export interface DateSegmentProps {
  readonly component: string;
  /** The field label: names the sheet and the calendar button. */
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string | undefined;
  readonly value: string;
  readonly onCommit: (value: string) => void;
  readonly min?: string | undefined;
  readonly max?: string | undefined;
  readonly numberOfMonths: 1 | 2;
  readonly weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly format: DateDisplayFormat;
  readonly placeholder: string;
  readonly size: FieldSize;
  readonly status?: FieldStatusValue | undefined;
  readonly statusVariant: 'attached' | 'detached' | 'tooltip';
  readonly isGrouped: boolean;
  readonly isDisabled: boolean;
  readonly disabledMessage?: string | undefined;
  readonly isLoading: boolean;
  readonly hasClear: boolean;
  readonly inputRef: React.RefObject<TextInputInstance | null>;
  readonly control: BaseTargetProps;
  readonly onFocusChange?: ((isFocused: boolean) => void) | undefined;
  /** The Astryx surface the calendar opens in (useDatePresentation): the bottom sheet, or a popover anchored to the toggle. */
  readonly surface?: 'bottom-sheet' | 'popover';
  readonly onPointerDown?:
    ((event: {nativeEvent: {pointerType?: string}}) => void) | undefined;
}

export function DateSegment(props: DateSegmentProps): React.JSX.Element {
  const {
    component,
    label,
    accessibilityLabel,
    accessibilityHint,
    value,
    onCommit,
    min,
    max,
    numberOfMonths,
    weekStartsOn,
    format,
    placeholder,
    size,
    status,
    statusVariant,
    isGrouped,
    isDisabled,
    disabledMessage,
    isLoading,
    hasClear,
    inputRef,
    control,
    onFocusChange,
    surface = 'bottom-sheet',
    onPointerDown,
  } = props;
  const s = useFieldStyles();
  const named = useEditableTextName(accessibilityLabel);
  const strings = useStrings();
  const locale = strings.locale;
  const form = useFormInteraction();
  const [draft, setDraft] = React.useState<string | null>(null);
  const [isOpen, setOpen] = React.useState(false);
  const toggle = React.useRef<HostInstance>(null);
  // The control box: the popover's anchor (core anchors the calendar to the field, never over its text).
  const box = React.useRef<HostInstance>(null);
  const own = useDateInputStyles();
  const reportToggle = React.useCallback((node: HostInstance | null) => {
    toggle.current = node;
  }, []);
  useAccessibilityFocusReturn(toggle, isOpen);

  const rules = {min, max};
  const isValue = parseISODate(value) !== null;
  const editable = !isDisabled && !isLoading;
  const shown = isValue ? formatDate(value, locale, format) : '';
  const words = relativeWords(strings);

  const commit = (next: string) => {
    if (next !== value) {
      onCommit(next);
    }
  };
  const commitDraft = (): void => {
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
    const parsed = parseDateText(text, locale);
    if (parsed !== null && !isOutOfBounds(parsed, rules)) {
      commit(parsed);
    }
  };
  const step = (move: (iso: string) => string) => {
    if (!editable) {
      return;
    }
    form.markInteracted();
    const from = isValue ? value : clampISO(todayISO(), min, max);
    const next = isValue ? clampISO(move(from), min, max) : from;
    commit(next);
    if (draft !== null) {
      setDraft(formatDate(next, locale, format));
    }
  };
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'increment') {
      step(iso => addDays(iso, 1));
    }
    if (name === 'decrement') {
      step(iso => addDays(iso, -1));
    }
    if (name === 'nextMonth') {
      step(iso => addMonths(iso, 1));
    }
    if (name === 'previousMonth') {
      step(iso => addMonths(iso, -1));
    }
  };
  const actions = editable
    ? [
        {name: 'increment'},
        {name: 'decrement'},
        {name: 'nextMonth', label: words.nextMonth},
        {name: 'previousMonth', label: words.previousMonth},
      ]
    : [];

  const end =
    hasClear && isValue && editable ? (
      <InputClearButton
        label={composeLabel(strings, [strings.clear, label])}
        onClick={() => {
          form.markInteracted();
          setDraft(null);
          commit('');
          inputRef.current?.focus();
        }}
      />
    ) : null;
  // Core: the calendar toggle is a bare secondary glyph before the input (leading; it mirrors in right-to-left).
  const toggleButton = (
    <FieldGlyphButton
      component={component}
      part="calendar button"
      label={composeLabel(strings, [strings.chooseDate, label])}
      icon={DATE_TOGGLE_ICON}
      isDisabled={!editable}
      reportRef={reportToggle}
      onClick={() => {
        inputRef.current?.blur();
        // The popover's anchor toggles it from the touch itself.
        if (surface === 'bottom-sheet') {
          setOpen(true);
        }
      }}
    />
  );
  const calendar = isOpen ? (
    <CalendarView
      value={isValue ? value : ''}
      onChange={iso => {
        form.markInteracted();
        commit(iso);
        setOpen(false);
      }}
      {...(min !== undefined ? {min} : null)}
      {...(max !== undefined ? {max} : null)}
      numberOfMonths={numberOfMonths}
      weekStartsOn={weekStartsOn}
      // The popover sizes to the month it shows (four to six week rows); the sheet keeps six, so it never changes height.
      hasVariableRowCount={surface === 'popover'}
      isAutoFocus
    />
  ) : null;
  const start =
    surface === 'popover' ? (
      // The Popover's wrapper hugs its trigger at the top of its parent; this slot centres the glyph in the field row as
      // the bare toggle sits (the box centres its children). The surface anchors to the whole field (PopoverAnchorContext).
      <View style={own.popoverToggle}>
        <PopoverAnchorContext.Provider value={box}>
          <Popover
            label={label}
            presentation="popover"
            placement="below"
            alignment="start"
            isOpen={isOpen && editable}
            onOpenChange={next => setOpen(next && editable)}
            isEnabled={editable}
            content={calendar}>
            {toggleButton}
          </Popover>
        </PopoverAnchorContext.Provider>
      </View>
    ) : (
      toggleButton
    );

  return (
    <>
      <ControlBox
        component={component}
        size={size}
        boxRef={box}
        isGrouped={isGrouped}
        isFocused={draft !== null}
        isDisabled={isDisabled}
        isLoading={isLoading}
        status={status}
        statusVariant={statusVariant}
        disabledMessage={disabledMessage}
        onBoxTap={() => inputRef.current?.focus()}
        onPointerDown={onPointerDown}
        start={start}
        end={end}>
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
          accessibilityValue={{
            text: isValue ? formatDayLabel(value, locale) : '',
          }}
          accessibilityActions={actions}
          onAccessibilityAction={onAccessibilityAction}
        />
        {named.element}
      </ControlBox>
      {surface === 'bottom-sheet' ? (
        <BottomSheet
          label={label}
          isOpen={isOpen && editable}
          onOpenChange={setOpen}
          height="hug">
          {calendar}
        </BottomSheet>
      ) : null}
    </>
  );
}
