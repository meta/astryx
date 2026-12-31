// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DateInput/internal/DateSegment.tsx
 * @input The resolved state of one date field: its accessible name/hint, value (ISO date), bounds, calendar settings,
 *   display format, placeholder, size, status, disabled/loading, clear, the RN TextInput ref and base props
 * @output On touch (`pointer="coarse"`, every phone): the bordered control box holding one press target
 *   (PickerTrigger: the calendar glyph and the formatted date or placeholder; role button, the spoken date as its
 *   value, the expanded state, the same day and month adjust actions) and the clear button. A tap anywhere on the box
 *   (the words, the glyph or the blank part) opens the calendar once, in a BottomSheet or (`surface="popover"`) in a
 *   Popover anchored to the whole box; no TextInput, so no virtual keyboard. Enter or Space on a hardware keyboard and a
 *   screen reader's activation open it the same way. Clear returns focus to the field.
 *   With a mouse or trackpad (`pointer="fine"`, seen on the field): the typed field, as core draws it: a leading calendar
 *   toggle (a bare glyph with a hit slop) and an RN TextInput (type a date); the toggle opens the calendar in a
 *   BottomSheet, or in a Popover anchored to the whole field in a layer; the text field is also an adjustable element (swipe up/down: a day;
 *   custom actions: a month).
 * @position DateInput draws one inside its field shell; DateTimeInput draws one beside its time segment.
 *   Typing is never intercepted: the draft commits on blur or Enter when it reads as a date inside min/max (locale
 *   order, month names, ISO; `intl.ts`), an empty draft clears (`''`), anything else reverts. A field that turns from
 *   touch to the typed field (the first mouse or trackpad press on it) focuses its input.
 *   Focus: opening the calendar ends any text field's focus (no keyboard comes back over another field when it closes);
 *   the sheet's calendar takes screen-reader focus on its selected day when it opens; focus returns to the press target
 *   that opened it (the field on touch, the calendar button when typed) when it closes (the events are sent; what
 *   VoiceOver/TalkBack do is not measured).
 */
import React from 'react';
import {Keyboard, TextInput as RNTextInput, View} from 'react-native';
import type {
  AccessibilityActionEvent,
  HostInstance,
  TextInputInstance,
} from 'react-native';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {useSheetFieldReveal} from '../../internal/sheetReveal';
import {SheetTopReportContext} from '../../internal/sheetTopReport';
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
import {
  composeLabel,
  setAccessibilityFocus,
  useAccessibilityFocusReturn,
} from '../../internal/a11y';
import type {BaseTargetProps} from '../../internal/base';
import {useFormInteraction} from '../../internal/interaction';
import {Popover} from '../../Popover/Popover';
import {SwitchesWhileOpenContext} from '../../internal/floatingReserve';
import {PopoverAnchorContext} from '../../Popover/internal/anchored';
import {PickerTrigger} from '../../Calendar/internal/PickerTrigger';
import type {PointerKind} from '../../Calendar/internal/presentation';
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
  /** The Astryx surface the calendar opens in (useDatePresentation): the bottom sheet, or a popover anchored to the field. */
  readonly surface?: 'bottom-sheet' | 'popover';
  readonly onPointerDown?:
    ((event: {nativeEvent: {pointerType?: string}}) => void) | undefined;
  /** The pointer seen on the field (usePointerKind): touch draws the press target, a mouse or trackpad the typed field. */
  readonly pointer?: PointerKind;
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
    pointer = 'coarse',
  } = props;
  const isTyped = pointer === 'fine';
  const s = useFieldStyles();
  const named = useEditableTextName(accessibilityLabel);
  const strings = useStrings();
  const locale = strings.locale;
  const form = useFormInteraction();
  const [draft, setDraft] = React.useState<string | null>(null);
  const [isOpen, setOpenState] = React.useState(false);
  // The month the open calendar shows, kept here: when the popover switches to the bottom sheet (its room shrank) the
  // calendar mounts again there on the same month. Each opening starts at the value's month (else today's).
  const [shownMonth, setShownMonth] = React.useState<string | null>(null);
  if (!isOpen && shownMonth !== null) {
    setShownMonth(null);
  }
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

  // Touch: the open picker is the field's focus for an InputGroup's ring (the typed field reports its input's focus).
  // The bottom sheet never covers the field: the page scrolls the field above the sheet's top, and back on close. The
  // field is the press target on touch, the whole box when typed.
  const sheetReveal = useSheetFieldReveal(() =>
    isTyped ? box.current : toggle.current,
  );
  const setOpen = (next: boolean) => {
    if (!next) {
      sheetReveal.onSheetClose();
    }
    // The calendar takes the focus from any text field: one left focused under it is focused again when the sheet
    // closes (iOS gives a presented sheet's opener back its first responder), so the keyboard came back over a field the
    // person had left, not the date field they opened.
    if (next && !isOpen) {
      Keyboard.dismiss();
    }
    setOpenState(next);
    if (!isTyped && next !== isOpen) {
      onFocusChange?.(next);
    }
  };
  // The first mouse or trackpad press turns the touch field into the typed one; that press meant the field, so the
  // typed input takes focus as it mounts.
  const focusWhenTyped = React.useRef(false);
  const pointerDown = (event: {nativeEvent: {pointerType?: string}}) => {
    if (!isTyped && editable && event.nativeEvent.pointerType === 'mouse') {
      focusWhenTyped.current = true;
    }
    onPointerDown?.(event);
  };
  const setInput = React.useCallback(
    (node: TextInputInstance | null) => {
      inputRef.current = node;
      if (node !== null && focusWhenTyped.current) {
        focusWhenTyped.current = false;
        node.focus();
      }
    },
    [inputRef],
  );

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
      focusDate={
        shownMonth ?? (isValue ? value : clampISO(todayISO(), min, max))
      }
      onFocusDateChange={setShownMonth}
      // The popover sizes to the month it shows (four to six week rows) and is placed for six (the surface's reserve);
      // the sheet keeps six, so it never changes height.
      hasVariableRowCount={surface === 'popover'}
      hasArrowSlopInset={surface === 'popover'}
      isAutoFocus
    />
  ) : null;
  const start =
    surface === 'popover' ? (
      // The Popover's wrapper hugs the top of its parent. This slot centres the glyph in the field row. The surface
      // anchors to the whole field.
      <View style={own.popoverToggle}>
        <PopoverAnchorContext.Provider value={box}>
          <SwitchesWhileOpenContext.Provider value>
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
          </SwitchesWhileOpenContext.Provider>
        </PopoverAnchorContext.Provider>
      </View>
    ) : (
      toggleButton
    );

  const sheet =
    surface === 'bottom-sheet' ? (
      <SheetTopReportContext.Provider value={sheetReveal.onSheetTop}>
        <BottomSheet
          label={label}
          isOpen={isOpen && editable}
          onOpenChange={setOpen}
          height="hug">
          {calendar}
        </BottomSheet>
      </SheetTopReportContext.Provider>
    ) : null;

  if (!isTyped) {
    const field = (
      <PickerTrigger
        component={component}
        icon={DATE_TOGGLE_ICON}
        words={shown}
        placeholder={placeholder}
        size={size}
        status={status}
        statusVariant={statusVariant}
        isGrouped={isGrouped}
        isDisabled={isDisabled}
        disabledMessage={disabledMessage}
        isLoading={isLoading}
        isOpen={isOpen && editable}
        // The popover has no modal cover without a layer host: a second tap on the field closes it there.
        onOpen={() => setOpen(surface === 'popover' ? !isOpen : true)}
        hasClear={hasClear}
        clearLabel={composeLabel(strings, [strings.clear, label])}
        onClear={() => {
          form.markInteracted();
          commit('');
          // The clear button leaves with the value: focus goes back to the field, as the typed field's input takes it.
          setTimeout(() => setAccessibilityFocus(toggle.current), 0);
        }}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityValueText={isValue ? formatDayLabel(value, locale) : ''}
        accessibilityActions={actions}
        onAccessibilityAction={onAccessibilityAction}
        onPointerDown={pointerDown}
        reportRef={reportToggle}
        targetProps={control}
      />
    );
    return (
      <>
        {surface === 'popover' ? (
          // Opened from the field's own press (touch, keyboard and screen reader alike), so the popover's tap-on-wrapper
          // opener stays off; the whole box is its anchor.
          <SwitchesWhileOpenContext.Provider value>
            <Popover
              label={label}
              presentation="popover"
              placement="below"
              alignment="start"
              triggerWidth="fill"
              isOpen={isOpen && editable}
              onOpenChange={next => setOpen(next && editable)}
              isEnabled={false}
              content={calendar}>
              {field}
            </Popover>
          </SwitchesWhileOpenContext.Provider>
        ) : (
          field
        )}
        {sheet}
      </>
    );
  }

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
        onPointerDown={pointerDown}
        start={start}
        end={end}>
        <RNTextInput
          ref={setInput}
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
      {sheet}
    </>
  );
}
