// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxInput — one checkbox that turns a value on or off, with an indeterminate state (core CheckboxInput).
 * @input label, value (true | false | 'indeterminate') + onChange(checked), size, description, labelIcon,
 *   isOptional/isRequired, isLabelHidden, isLoading, isReadOnly, isDisabled + disabledMessage, status; id/isHidden on the row
 * @output a pressable row (B06 CheckboxIndicator box, the field label block) read as one checkbox; status detached below
 * @position forms and settings (terms, opt-ins); CheckboxList for a group
 *   — in a stretching parent (a default stack, or a plain View, whose alignment it cannot read) the field takes the line
 *   and the box and label hug its leading edge; in a stack that centres or end-aligns, the field follows the stack's
 *   hAlign/vAlign.
 * RN/system control: none fits — React Native core has no checkbox (Android's CheckBox is not in core, iOS has none;
 *   RN `Switch` is a different control: core says use a switch for settings that apply at once). A Pressable row.
 * Accessibility: the row is the element: role checkbox, `checked` true/false/'mixed', named label + required + error,
 *   hinted by description, warning/success message and the disabled reason (B07 fieldAccessibility); the visible
 *   words are hidden from screen readers so nothing is read twice. Read-only blocks presses (RN has no read-only state).
 * Composition: B07 FieldShell (label in the row) + LabelBlock; internal/ChoicePressable (target floor, audit, feedback).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {FieldShell} from '../Field/internal/FieldShell';
import {LabelBlock} from '../Field/internal/LabelBlock';
import {useStrings} from '../i18n/strings';
import {CheckboxIndicator} from '../Indicator/CheckboxIndicator';
import {baseTargetProps} from '../internal/base';
import {StackContext, useParentStack} from '../Stack/internal/StackFrame';
import {parentStretches} from '../Stack/internal/selfAlign';
import {useControlledWarning} from '../internal/controlled';
import {useFormOptionality} from '../internal/formLayout';
import {useFormInteraction} from '../internal/interaction';
import {Spinner} from '../Spinner/Spinner';
import type {CheckboxInputCoreProps} from './CheckboxInput.contract';
import {
  CHECKBOX_SPINNER_SIZE,
  useCheckboxInputStyles,
} from './CheckboxInput.styles';
import {
  accessibilityChecked,
  indicatorState,
  nextChecked,
} from './internal/checkboxValue';
import {ChoicePressable} from './internal/ChoicePressable';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CheckboxInputProps = CheckboxInputCoreProps & RNBaseProps;

export function CheckboxInput(props: CheckboxInputProps): React.JSX.Element {
  const {
    label,
    isLabelHidden = false,
    description,
    value,
    onChange,
    isLoading = false,
    isDisabled = false,
    disabledMessage,
    isReadOnly = false,
    isOptional = false,
    isRequired = false,
    size = 'md',
    labelIcon,
    status,
    ...base
  } = props;
  useInspectable('CheckboxInput', base, undefined, size);
  // The field shell takes the line (Field's alignSelf stretch) only where the parent stretches; in a stack that centres
  // or end-aligns it follows that alignment (`auto`), so the box and label sit where the stack puts them
  // (Stack/internal/selfAlign). The row inside always hugs: its parent is the shell, a plain stretching column.
  const followsStack = !parentStretches(useParentStack());
  const s = useCheckboxInputStyles();
  const strings = useStrings();
  const form = useFormInteraction();
  useControlledWarning('CheckboxInput', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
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
  const hidden = base.isHidden !== undefined ? {isHidden: base.isHidden} : null;

  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      exposure="control"
      status={status}
      statusVariant="detached"
      overlapSize={null}
      isLabelInControl
      rootProps={
        followsStack
          ? withAutoAlign(baseTargetProps({...hidden}))
          : baseTargetProps({...hidden})
      }>
      {/* Inside the shell (a plain View) the parts read no stack, not the stack around the field. */}
      <StackContext.Provider value={null}>
        <ChoicePressable
          component="CheckboxInput"
          role="checkbox"
          accessibilityLabel={a11y.accessibilityLabel}
          accessibilityHint={a11y.accessibilityHint}
          checked={accessibilityChecked(value)}
          isDisabled={isDisabled}
          isBlocked={isDisabled || isReadOnly || isLoading}
          isBusy={isLoading}
          disabledMessage={disabledMessage}
          onSelect={() => {
            form.markInteracted();
            onChange?.(nextChecked(value));
          }}
          baseProps={baseTargetProps(base)}
          style={[s.row, s.gap[size]]}>
          <View style={s.boxSlot}>
            <CheckboxIndicator
              state={indicatorState(value)}
              size={size}
              isDisabled={isDisabled}>
              {isLoading && (
                <Spinner size={CHECKBOX_SPINNER_SIZE[size]} shade="inherit" />
              )}
            </CheckboxIndicator>
          </View>
          {isLabelHidden ? null : (
            <View style={s.labelColumn}>
              <LabelBlock
                label={label}
                isLabelHidden={false}
                isDisabled={isDisabled}
                isOptional={optionality.marker === 'optional'}
                isRequired={optionality.marker === 'required'}
                labelIcon={labelIcon}
                description={description}
                exposure="control"
                isAlone
              />
            </View>
          )}
        </ChoicePressable>
      </StackContext.Provider>
    </FieldShell>
  );
}

/** The shell's root following its stack (`alignSelf: 'auto'`) instead of Field's stretch. */
function withAutoAlign(
  props: ReturnType<typeof baseTargetProps>,
): ReturnType<typeof baseTargetProps> {
  return {...props, style: {...props.style, alignSelf: 'auto'}};
}
