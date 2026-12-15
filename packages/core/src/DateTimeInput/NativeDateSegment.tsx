// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file NativeDateSegment.tsx
 * @input Uses React, Icon, nativeDateSegments, and DateTimeInput's date state
 *   and native date rejection
 * @output Exports NativeDateSegment — the OS-picker date half of DateTimeInput
 * @position Internal DateTimeInput surface selected by `nativePicker`
 *
 * Hands date picking to the platform through `<input type="date">`. Its
 * sibling NativeTimeSegment hands time picking to `<input type="time">`, so
 * both halves of DateTimeInput follow the same `nativePicker` choice.
 *
 * The input is deliberately uncontrolled and observed through native event
 * listeners. On iOS, writing its value while the picker sheet is open can
 * detach the sheet, and React's synthetic change event does not reliably see
 * picker edits. External values therefore reconcile only while unfocused.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/DateTimeInput/DateTimeInput.tsx (surface selection)
 * - /packages/core/src/DateTimeInput/NativePickerSegments.test.tsx (tests)
 * - /packages/core/src/DateTimeInput/DateTimeInput.doc.mjs (prop docs)
 */

import {useCallback, useEffect, useRef, useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {
  FieldInputBaseProps,
  FieldPartStyleProps,
} from '../Field/fieldParts';
import {hasEditableDateSegments} from '../DateInput/nativeDateSegments';
import type {NativeDateRejection} from '../DateInput/useTypedDate';
import {useMediaQuery} from '../hooks/useMediaQuery';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {Icon} from '../Icon';
import {useLocale} from '../i18n';
import {getLocaleDirection} from '../i18n/getLocaleDirection';
import {VisuallyHidden} from '../VisuallyHidden';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {
  formatSharedDate,
  plainDateFromISO,
  plainDateToISO,
} from '../utils/plainDate';
import {parseDateInput} from '../utils/dateParser';
import {themeProps} from '../utils/themeProps';
import type {ISODateString} from '../utils/dateTypes';
import {chainEventHandlers} from '../utils/chainEventHandlers';
import {localeTextStyles} from '../utils/textDirection';
import type {InputStatusType} from '../Field';
import {nativePickerSegmentStyles as styles} from './nativePickerSegmentStyles';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/DateTimeInput/NativeDateSegment.generated';

registerEnglishFallback(english);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type NativeDateSegmentProps = {
  id: string;
  inputRef: React.Ref<HTMLInputElement>;
  value?: ISODateString;
  onChange: (value: ISODateString | undefined) => void;
  placeholder: string;
  min?: ISODateString;
  max?: ISODateString;
  isDateDisabled: (date: ReturnType<typeof plainDateFromISO>) => boolean;
  isEffectivelyDisabled: boolean;
  /** While disabled, stay focusable: aria-disabled and readOnly, not `disabled`. */
  isFocusableDisabled: boolean;
  isEffectivelyRequired: boolean;
  isBusy: boolean;
  /** The field's status type, which a shown rejection makes `error`. */
  statusType?: InputStatusType;
  /**
   * The rejection of a refused date. DateTimeInput shows its status as the
   * field status.
   */
  rejection: NativeDateRejection;
  ariaDescribedBy?: string;
  /**
   * The caller's base props (data-*, aria-*, DOM handlers, …) for the native
   * input, the field's semantic control (family:input-fields FR10). Focus and
   * blur handlers run after the segment's own.
   */
  controlProps?: Omit<
    FieldInputBaseProps<HTMLInputElement>,
    keyof FieldPartStyleProps | 'onChange' | 'defaultValue'
  >;
};

/** The native date half rendered inside DateTimeInput's date wrapper. */
export function NativeDateSegment({
  id,
  inputRef,
  value,
  onChange,
  placeholder,
  min,
  max,
  isDateDisabled,
  isEffectivelyDisabled,
  isFocusableDisabled,
  isEffectivelyRequired,
  isBusy,
  statusType,
  rejection,
  ariaDescribedBy,
  controlProps,
}: NativeDateSegmentProps) {
  const {
    onFocus: onFocusProp,
    onBlur: onBlurProp,
    onKeyDown: onKeyDownProp,
    ...inputProps
  } = controlProps ?? {};
  const t = useComponentTranslator();
  const locale = useLocale();
  const textDirection = getLocaleDirection(locale);
  const isTouchPointer = useMediaQuery('(pointer: coarse)');
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const mergedInputRef = useMergedRefs(
    inputRef,
    internalInputRef,
    rejection.controlRef,
  );

  const [isFocused, setIsFocused] = useState(false);
  const [isSegmentEditable, setIsSegmentEditable] = useState(false);
  const valueAtFocusRef = useRef<string | null>(null);
  // The text the control last committed, so a repeated native event does not
  // commit it twice. Each entry belongs to the commit epoch it was made in.
  const lastCommitRef = useRef<{text: string; epoch: number} | null>(null);

  // The value as last rendered, and an epoch that a value change while the
  // control is unfocused moves on, retiring the last commit. Both are state:
  // refs written here would keep a value from a render React discards.
  const [prevValue, setPrevValue] = useState(value);
  const [commitEpoch, setCommitEpoch] = useState(0);
  if (value !== prevValue) {
    setPrevValue(value);
    // Keep the accepted DOM value cached while a native picker is open. An
    // optimistic rollback changes the prop but leaves the focused control alone;
    // retiring this cache would replay that rejected edit on blur.
    if (!isFocused) {
      setCommitEpoch(epoch => epoch + 1);
    }
  }

  const nativeValue = value && ISO_DATE.test(value) ? value : '';
  const isInputValid = rejection.message == null;
  const overlayText = nativeValue
    ? formatSharedDate(plainDateFromISO(nativeValue), 'date_long', locale)
    : placeholder;
  const showsOverlay = !!overlayText && !(isFocused && isSegmentEditable);

  const commitValue = useCallback(
    (newValue: string) => {
      if (isEffectivelyDisabled) {
        return;
      }
      const last = lastCommitRef.current;
      if (
        last !== null &&
        last.epoch === commitEpoch &&
        last.text === newValue
      ) {
        return;
      }

      if (!newValue) {
        lastCommitRef.current = {text: newValue, epoch: commitEpoch};
        rejection.clear();
        if (value !== undefined) {
          onChange(undefined);
        }
        return;
      }

      const parsed = parseDateInput(newValue, locale);
      if (!parsed) {
        return;
      }
      if (isDateDisabled(parsed)) {
        rejection.refuse(parsed);
        return;
      }

      rejection.clear();
      lastCommitRef.current = {text: newValue, epoch: commitEpoch};
      const parsedISO = plainDateToISO(parsed);
      if (parsedISO !== value) {
        onChange(parsedISO);
      }
    },
    [
      commitEpoch,
      isDateDisabled,
      isEffectivelyDisabled,
      locale,
      onChange,
      rejection,
      value,
    ],
  );

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      commitValue(event.target.value);
    },
    [commitValue],
  );

  // React's synthetic change system does not reliably observe iOS picker edits.
  const commitRef = useRef(commitValue);
  useEffect(() => {
    commitRef.current = commitValue;
  });
  useEffect(() => {
    const input = internalInputRef.current;
    if (!input) {
      return;
    }
    const handleNative = () => commitRef.current(input.value);
    input.addEventListener('input', handleNative);
    input.addEventListener('change', handleNative);
    return () => {
      input.removeEventListener('input', handleNative);
      input.removeEventListener('change', handleNative);
    };
  }, []);

  // React touches defaultValue after mount when the prop changes, so capture it
  // once. The effect below owns every later write and skips focused controls.
  const initialValueRef = useRef<string | null>(null);
  if (initialValueRef.current === null) {
    initialValueRef.current = nativeValue;
  }

  useEffect(() => {
    if (isFocused) {
      return;
    }
    const input = internalInputRef.current;
    if (input && input.value !== nativeValue) {
      input.value = nativeValue;
    }
  }, [isFocused, nativeValue]);

  const handleFocus = useCallback(() => {
    valueAtFocusRef.current = nativeValue;
    setIsSegmentEditable(hasEditableDateSegments(isTouchPointer));
    setIsFocused(true);
  }, [isTouchPointer, nativeValue]);

  const handleBlur = useCallback(() => {
    const domValue = internalInputRef.current?.value;
    const valueChangedWhileFocused =
      valueAtFocusRef.current !== null &&
      valueAtFocusRef.current !== nativeValue;
    valueAtFocusRef.current = null;
    setIsFocused(false);
    if (
      !valueChangedWhileFocused &&
      !rejection.isRefused &&
      domValue !== undefined &&
      domValue !== nativeValue
    ) {
      commitValue(domValue);
    }
    lastCommitRef.current = null;
    // The sync effect restores the committed date once focus leaves. The
    // rejection stays shown, so the restore is never silent.
    rejection.commit('blur');
  }, [commitValue, nativeValue, rejection]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        rejection.commit('enter');
      }
    },
    [rejection],
  );

  const openPicker = useCallback(() => {
    if (isEffectivelyDisabled) {
      return;
    }
    const input = internalInputRef.current;
    if (!input) {
      return;
    }
    input.focus();
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
      } catch {
        // Focus is the fallback when showPicker needs user activation or the
        // browser does not expose it for date controls.
      }
    }
  }, [isEffectivelyDisabled]);

  return (
    <>
      <button
        type="button"
        onClick={openPicker}
        aria-disabled={isEffectivelyDisabled || undefined}
        aria-label={t('@astryx.dateInput.openCalendar')}
        tabIndex={-1}
        {...stylex.props(
          focusOutlineStyles.focusVisible,
          styles.iconButton,
          isEffectivelyDisabled && styles.iconButtonDisabled,
        )}>
        <Icon
          icon="calendar"
          size="sm"
          color="secondary"
          {...themeProps('date-time-input-toggle-icon', {state: 'collapsed'})}
        />
      </button>
      <span {...stylex.props(styles.slot)}>
        <input
          {...inputProps}
          ref={mergedInputRef}
          id={id}
          type="date"
          // UNCONTROLLED on purpose; see initialValueRef and the sync effect.
          defaultValue={initialValueRef.current ?? ''}
          onChange={handleChange}
          onFocus={chainEventHandlers(handleFocus, onFocusProp)}
          onBlur={chainEventHandlers(handleBlur, onBlurProp)}
          onKeyDown={chainEventHandlers(handleKeyDown, onKeyDownProp)}
          min={min}
          max={max}
          disabled={isEffectivelyDisabled && !isFocusableDisabled}
          aria-disabled={
            isEffectivelyDisabled && isFocusableDisabled ? 'true' : undefined
          }
          readOnly={(isEffectivelyDisabled && isFocusableDisabled) || undefined}
          aria-describedby={ariaDescribedBy}
          aria-required={isEffectivelyRequired ? 'true' : undefined}
          aria-invalid={
            statusType === 'error' || !isInputValid ? 'true' : undefined
          }
          aria-busy={isBusy || undefined}
          dir={inputProps.dir ?? textDirection}
          {...stylex.props(
            styles.input,
            localeTextStyles.pageAlign,
            showsOverlay && styles.inputTextHidden,
            isEffectivelyDisabled && styles.inputDisabled,
            !isInputValid && styles.inputInvalid,
          )}
        />
        {showsOverlay && (
          <span
            aria-hidden="true"
            dir={textDirection}
            {...stylex.props(
              styles.overlay,
              localeTextStyles.pageAlign,
              nativeValue ? styles.overlayValue : styles.overlayPlaceholder,
              isEffectivelyDisabled && styles.inputDisabled,
              !isInputValid && !!nativeValue && styles.inputInvalid,
            )}>
            {overlayText}
          </span>
        )}
      </span>
      {/*
          Announces the rejection message that the field status does not
          announce, and repeats it after a stopped submission. The field
          status announces the rest.
        */}
      <VisuallyHidden
        as="div"
        role="alert"
        aria-live="assertive"
        ref={rejection.validityRef}>
        {rejection.alertMessage}
      </VisuallyHidden>
    </>
  );
}

NativeDateSegment.displayName = 'NativeDateSegment';
