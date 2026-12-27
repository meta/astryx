// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NumberInput — a field for numeric values with min/max, step and units (core NumberInput).
 * @input label, value + onChange (number), min, max, step, isIntegerOnly, units, size, placeholder, description,
 *   labelIcon, isOptional/isRequired, isLabelHidden, labelTooltip, startIcon, status + statusVariant, isDisabled +
 *   disabledMessage, isReadOnly, onEnter, hasAutoFocus; id/isHidden on the control; ref → InputHandle
 * @output label block, a bordered box with an RN TextInput (number keyboard) and the units, the status
 * @position quantities, measurements, percentages; inside an InputGroup it joins the group's border
 * RN/system control: React Native `TextInput` with a number keyboard. Typing is never intercepted; a valid entry
 *   commits on blur or Enter (read under the locale, clamped, rounded when integer-only), an invalid one reverts.
 * Accessibility: role adjustable with the value (and units) as its value; increment/decrement actions step by `step`
 *   (off while read-only or disabled). The field carries the name and hint as TextInput does.
 * Composition: Field/internal FieldShell + ControlBox; core's fine-pointer steppers and wheel are web-only.
 */
import React from 'react';
import {Text, TextInput as RNTextInput, View} from 'react-native';
import type {AccessibilityActionEvent, TextInputInstance} from 'react-native';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {useFieldStyles} from '../Field/Field.styles';
import {ControlBox} from '../Field/internal/ControlBox';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {useFormOptionality} from '../internal/formLayout';
import {FieldShell} from '../Field/internal/FieldShell';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {useStrings} from '../i18n/strings';
import {useInputGroup} from '../InputGroup/internal/context';
import {baseTargetProps} from '../internal/base';
import {useFormInteraction} from '../internal/interaction';
import {useSlotSize} from '../internal/size';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {textRamp} from '../theme/typography';
import {Icon} from '../Icon/Icon';
import {Pressable} from '../platform/Pressable';
import {constrain, parseLocaleNumber, stepValue} from './internal/number';
import type {NumberInputCoreProps} from './NumberInput.contract';
import {
  NUMBER_RETURN_KEY,
  numberKeyboard,
  useNumberInputStyles,
} from './NumberInput.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect, withInspectRef} from '../platform/inspect/registry';

/** core's `value: number | null | undefined`, restated (the contract parser drops null): null is an empty field. */
export type NumberInputProps = Omit<NumberInputCoreProps, 'value'> & {
  value: number | null;
} & RNBaseProps;

const ACTIONS = [{name: 'increment'}, {name: 'decrement'}] as const;

export const NumberInput: React.ForwardRefExoticComponent<
  NumberInputProps & React.RefAttributes<InputHandle>
> = React.forwardRef<InputHandle, NumberInputProps>(
  function NumberInputField(props, ref) {
    useInspectable('NumberInput', props);
    const {
      label,
      value,
      onChange,
      size,
      isLabelHidden = false,
      description,
      isOptional = false,
      isRequired = false,
      isDisabled = false,
      isReadOnly = false,
      disabledMessage,
      placeholder,
      labelTooltip,
      startIcon,
      labelIcon,
      status,
      statusVariant = 'attached',
      min,
      max,
      step = 1,
      units,
      isIntegerOnly = false,
      hasAutoFocus = false,
      onEnter,
      hasNumberSteppers = false,
      width,
      id,
      isHidden,
    } = props;
    const s = useFieldStyles();
    const own = useNumberInputStyles();
    const strings = useStrings();
    const group = useInputGroup();
    const form = useFormInteraction();
    const resolvedSize = useSlotSize(size ?? group?.size, 'md');
    const inner = React.useRef<TextInputInstance>(null);
    useInputHandle(ref, inner);
    const [draft, setDraft] = React.useState<string | null>(null);

    const disabled = isDisabled || group?.isDisabled === true;
    const editable = !disabled && !isReadOnly;
    const rules = {min, max, isIntegerOnly};
    const shownStatus = group ? group.status : status;
    // FormLayout `defaultOptionality: 'required'` makes every field not marked optional required (core).
    const optionality = useFormOptionality(isRequired, isOptional);
    const a11y = fieldAccessibility(strings, {
      groupLabel: group?.label,
      label,
      isRequired: optionality.isRequired || group?.isRequired === true,
      status: shownStatus,
      description: group ? group.description : description,
      disabledMessage,
      isDisabled: disabled,
    });
    const named = useEditableTextName(a11y.accessibilityLabel, {
      hasVisibleLabel: group === null && !isLabelHidden,
    });
    const current = value !== null && Number.isFinite(value) ? value : null;
    const valueText = current !== null ? String(current) : '';

    const commit = (): number | null => {
      if (draft === null) {
        return null;
      }
      const parsed = parseLocaleNumber(draft, strings.locale);
      if (parsed === null) {
        return null;
      }
      const next = constrain(parsed, rules);
      if (next !== value) {
        onChange(next);
      }
      return next;
    };
    const stepBy = (direction: 1 | -1) => {
      if (!editable) {
        return;
      }
      form.markInteracted();
      const next = stepValue(current ?? min ?? 0, step, direction, rules);
      if (next !== value) {
        onChange(next);
      }
      if (draft !== null) {
        setDraft(String(next));
      }
    };
    const onAccessibilityAction = (event: AccessibilityActionEvent) => {
      if (event.nativeEvent.actionName === 'increment') {
        stepBy(1);
      }
      if (event.nativeEvent.actionName === 'decrement') {
        stepBy(-1);
      }
    };
    const onFocusChange = (isFocused: boolean) => {
      group?.setFocused(isFocused);
      if (isFocused) {
        setDraft(valueText);
      } else {
        commit();
        setDraft(null);
      }
    };

    const hidden = isHidden !== undefined ? {isHidden} : null;
    const control = baseTargetProps(
      carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
    );
    const unitsWords = units ? (
      <Text
        style={[s.adornment, own.units, disabled && s.inputDisabled]}
        accessibilityElementsHidden
        importantForAccessibility="no"
        {...textRamp('body')}>
        {units}
      </Text>
    ) : null;
    // hasNumberSteppers (demo-board gap): − and + at the end, outside the screen reader's view (the field's adjustable
    // increment/decrement actions are the accessible way); off at the limits, while read-only or disabled.
    const canDown =
      editable && (min === undefined || current === null || current > min);
    const canUp =
      editable && (max === undefined || current === null || current < max);
    const steppers = hasNumberSteppers ? (
      <View
        style={own.steppers}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <StepperButton
          icon="minus"
          isEnabled={canDown}
          onPress={() => stepBy(-1)}
          testID={id !== undefined ? `${id}-decrement` : undefined}
        />
        <StepperButton
          icon="plus"
          isEnabled={canUp}
          onPress={() => stepBy(1)}
          testID={id !== undefined ? `${id}-increment` : undefined}
        />
      </View>
    ) : null;
    const unitsNode =
      unitsWords !== null || steppers !== null ? (
        <>
          {unitsWords}
          {steppers}
        </>
      ) : null;

    const box = (
      <ControlBox
        component="NumberInput"
        size={resolvedSize}
        isGrouped={group !== null}
        isFocused={draft !== null}
        isDisabled={disabled}
        isLoading={false}
        status={shownStatus}
        statusVariant={group ? 'attached' : statusVariant}
        startIcon={startIcon}
        disabledMessage={disabledMessage}
        onBoxTap={() => inner.current?.focus()}
        end={unitsNode}>
        <RNTextInput
          {...control}
          ref={withInspectRef(control, inner)}
          accessible
          style={[s.input, disabled && s.inputDisabled, control.style]}
          value={draft ?? valueText}
          onChangeText={text => {
            if (!editable) {
              return;
            }
            form.markInteracted();
            setDraft(text);
          }}
          editable={editable}
          {...(placeholder !== undefined ? {placeholder} : null)}
          placeholderTextColor={s.placeholder.color}
          keyboardType={numberKeyboard(
            min === undefined || min < 0,
            isIntegerOnly,
          )}
          returnKeyType={NUMBER_RETURN_KEY}
          autoCorrect={false}
          autoFocus={hasAutoFocus}
          onSubmitEditing={() => {
            const next = commit();
            setDraft(next === null ? valueText : String(next));
            onEnter?.();
          }}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          accessibilityRole="adjustable"
          accessibilityLabel={a11y.accessibilityLabel}
          {...named.inputProps}
          {...(a11y.accessibilityHint !== undefined
            ? {accessibilityHint: a11y.accessibilityHint}
            : null)}
          accessibilityState={{disabled}}
          accessibilityValue={{
            ...(min !== undefined ? {min} : null),
            ...(max !== undefined ? {max} : null),
            ...(current !== null ? {now: current} : null),
            text: units ? `${valueText} ${units}` : valueText,
          }}
          accessibilityActions={editable ? ACTIONS : []}
          onAccessibilityAction={onAccessibilityAction}
        />
        {named.element}
      </ControlBox>
    );

    if (group) {
      return <View style={[own.grouped, control.style]}>{box}</View>;
    }
    const widthStyle =
      width !== undefined
        ? {width, alignSelf: 'flex-start' as const}
        : undefined;
    return (
      <FieldShell
        label={label}
        isLabelHidden={isLabelHidden}
        isDisabled={disabled}
        isOptional={isOptional}
        isRequired={isRequired}
        labelIcon={labelIcon}
        labelTooltip={labelTooltip}
        description={description}
        exposure="control"
        {...named.shellProps}
        status={status}
        statusVariant={statusVariant}
        overlapSize={resolvedSize}
        rootProps={{
          ...baseTargetProps({...hidden}),
          ...(widthStyle !== undefined ? {style: widthStyle} : null),
        }}>
        {box}
      </FieldShell>
    );
  },
);

NumberInput.displayName = 'NumberInput';

/** One stepper press target (− or +): an icon in the field's ink, a 44 dp target by hit slop, dimmed when off. */
function StepperButton({
  icon,
  isEnabled,
  onPress,
  testID,
}: {
  icon: 'minus' | 'plus';
  isEnabled: boolean;
  onPress: () => void;
  testID: string | undefined;
}): React.JSX.Element {
  const own = useNumberInputStyles();
  return (
    <Pressable
      onPress={isEnabled ? onPress : undefined}
      disabled={!isEnabled}
      hitSlop={own.stepperHitSlop}
      style={({pressed}) => [
        own.stepper,
        pressed && own.stepperPressed,
        !isEnabled && own.stepperOff,
      ]}
      {...(testID !== undefined ? {testID} : null)}>
      <Icon icon={icon} size="sm" color={isEnabled ? 'primary' : 'disabled'} />
    </Pressable>
  );
}
