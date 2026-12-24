// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TextArea/TextArea.shared.tsx
 * @input Every TextArea prop of both platform views (core + the touch-keyboard props, DECISIONS A2)
 * @output TextAreaBody: the field (label block, a multi-line RN TextInput in the control box, counter, status) and
 *   the InputHandle. onFocus / onBlur (core's names, no event argument) follow the field's own focus, however it came: a
 *   touch, a screen reader's activation, a hardware keyboard, hasAutoFocus or the InputHandle's focus().
 * @position The one implementation behind TextArea.ios.tsx, TextArea.android.tsx and the shared-view TextArea.tsx.
 */
import React from 'react';
import {Text, TextInput as RNTextInput, View} from 'react-native';
import type {TextInputInstance} from 'react-native';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {FIELD_ICON_SLOT, useFieldStyles} from '../Field/Field.styles';
import {ControlBox} from '../Field/internal/ControlBox';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {useFormOptionality} from '../internal/formLayout';
import {FieldShell} from '../Field/internal/FieldShell';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber, pluralCategory} from '../i18n/numbers';
import {intlConstructor} from '../i18n/intlSupport';
import {Icon} from '../Icon/Icon';
import {useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {
  TextAreaAndroidProps,
  TextAreaCoreProps,
  TextAreaIOSProps,
} from './TextArea.contract';
import {
  TEXT_AREA_OVER_ICON,
  textAreaRowsHeight,
  useTextAreaStyles,
} from './TextArea.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect, withInspectRef} from '../platform/inspect/registry';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type TextAreaBodyProps = TextAreaCoreProps &
  TextAreaIOSProps &
  TextAreaAndroidProps &
  RNBaseProps;

type Segmenter = {segment(text: string): Iterable<unknown>};
type SegmenterConstructor = new (
  locale?: string,
  options?: {granularity: 'grapheme'},
) => Segmenter;

/** User-perceived characters (an emoji or flag sequence counts as one), as core's characterCount. */
export function characterCount(text: string, locale?: string): number {
  const Ctor = intlConstructor<SegmenterConstructor>('Segmenter');
  if (Ctor) {
    return Array.from(new Ctor(locale, {granularity: 'grapheme'}).segment(text))
      .length;
  }
  return Array.from(text).length;
}

export const TextAreaBody = React.forwardRef<InputHandle, TextAreaBodyProps>(
  function TextArea(props, ref) {
    useInspectable('TextArea', props);
    const {
      label,
      value,
      onChange,
      isLabelHidden = false,
      description,
      isOptional = false,
      isRequired = false,
      isDisabled = false,
      isReadOnly = false,
      disabledMessage,
      isLoading = false,
      placeholder,
      rows = 3,
      maxLength,
      status,
      statusVariant = 'attached',
      labelTooltip,
      startIcon,
      hasAutoFocus = false,
      size = 'md',
      enterKeyHint,
      inputMode,
      autoCapitalize,
      hasAutoCorrect,
      hasSpellCheck = true,
      onFocus,
      onBlur,
      id,
      isHidden,
    } = props;
    const a = useAstryx();
    const s = useFieldStyles();
    const own = useTextAreaStyles();
    const strings = useStrings();
    const form = useFormInteraction();
    useControlledWarning('TextArea', {
      value,
      onChange,
      valueName: 'value',
      onChangeName: 'onChange',
    });
    const inner = React.useRef<TextInputInstance>(null);
    useInputHandle(ref, inner);
    const [isFocused, setFocused] = React.useState(false);
    const editable = !isDisabled && !isReadOnly;

    const count =
      maxLength !== undefined ? characterCount(value, strings.locale) : 0;
    const isOver = maxLength !== undefined && count > maxLength;
    const counterWords =
      maxLength !== undefined
        ? `${formatNumber(strings, count)}/${formatNumber(strings, maxLength)}`
        : undefined;
    // Spoken as core words it: "N characters remaining" / "N characters over the limit" (strings catalog).
    const left = maxLength === undefined ? 0 : Math.abs(maxLength - count);
    // Plural category from the library's plural rules (src/i18n/internal/pluralSelection.ts).
    const isOne = pluralCategory(strings, left) === 'one';
    const counterTemplate = isOver
      ? isOne
        ? strings.characterOverLimit
        : strings.charactersOverLimit
      : isOne
        ? strings.characterRemaining
        : strings.charactersRemaining;
    const spokenCounter =
      maxLength === undefined
        ? undefined
        : formatMessage(counterTemplate, {count: formatNumber(strings, left)});
    // Announced while over the limit (each change); within it the counter is read when reached.
    useAnnounceOnChange(isOver ? spokenCounter : undefined, {
      priority: 'polite',
    });

    // FormLayout `defaultOptionality: 'required'` makes every field not marked optional required (core).
    const optionality = useFormOptionality(isRequired, isOptional);
    const a11y = fieldAccessibility(strings, {
      label,
      isRequired: optionality.isRequired,
      status,
      description,
      disabledMessage,
      isDisabled,
    });
    const named = useEditableTextName(a11y.accessibilityLabel, {
      hasVisibleLabel: !isLabelHidden,
    });
    const onChangeText = (text: string) => {
      if (!editable) {
        return;
      }
      form.markInteracted();
      onChange?.(text);
    };
    const hidden = isHidden !== undefined ? {isHidden} : null;
    const control = baseTargetProps(
      carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
    );

    const counter =
      counterWords !== undefined ? (
        <View
          style={own.counter}
          {...screenReaderElementProps()}
          accessibilityLabel={spokenCounter}>
          {isOver ? (
            <SlotSizeContext.Provider value={FIELD_ICON_SLOT}>
              <SurroundingText color={own.counterOver.color}>
                <Icon icon={TEXT_AREA_OVER_ICON} />
              </SurroundingText>
            </SlotSizeContext.Provider>
          ) : null}
          <Text
            style={[own.counterWords, isOver && own.counterOver]}
            {...textRamp('supporting')}>
            {counterWords}
          </Text>
        </View>
      ) : null;

    return (
      <FieldShell
        label={label}
        isLabelHidden={isLabelHidden}
        isDisabled={isDisabled}
        isOptional={isOptional}
        isRequired={isRequired}
        labelTooltip={labelTooltip}
        description={description}
        exposure="control"
        {...named.shellProps}
        status={status}
        statusVariant={statusVariant}
        // A text area grows with its rows; the attached status joins its lower edge without sliding under it.
        overlapSize={null}
        rootProps={baseTargetProps({...hidden})}>
        <ControlBox
          component="TextArea"
          size={size}
          isMultiline
          isGrouped={false}
          isFocused={isFocused}
          isDisabled={isDisabled}
          isLoading={isLoading}
          status={status}
          statusVariant={statusVariant}
          startIcon={startIcon}
          disabledMessage={disabledMessage}
          onBoxTap={() => inner.current?.focus()}>
          <View style={own.column}>
            <RNTextInput
              {...control}
              ref={withInspectRef(control, inner)}
              accessible
              multiline
              numberOfLines={rows}
              style={[
                s.input,
                s.inputMultiline,
                {minHeight: textAreaRowsHeight(a, rows)},
                isDisabled && s.inputDisabled,
                control.style,
              ]}
              value={value}
              onChangeText={onChangeText}
              editable={editable}
              {...(placeholder !== undefined ? {placeholder} : null)}
              placeholderTextColor={s.placeholder.color}
              {...(enterKeyHint !== undefined ? {enterKeyHint} : null)}
              {...(inputMode !== undefined ? {inputMode} : null)}
              {...(autoCapitalize !== undefined ? {autoCapitalize} : null)}
              {...(hasAutoCorrect !== undefined
                ? {autoCorrect: hasAutoCorrect}
                : null)}
              spellCheck={hasSpellCheck}
              autoFocus={hasAutoFocus}
              onFocus={() => {
                setFocused(true);
                onFocus?.();
              }}
              onBlur={() => {
                setFocused(false);
                onBlur?.();
              }}
              accessibilityLabel={a11y.accessibilityLabel}
              {...named.inputProps}
              {...(a11y.accessibilityHint !== undefined
                ? {accessibilityHint: a11y.accessibilityHint}
                : null)}
              accessibilityState={{disabled: isDisabled, busy: isLoading}}
            />
            {named.element}
            {counter}
          </View>
        </ControlBox>
      </FieldShell>
    );
  },
);
