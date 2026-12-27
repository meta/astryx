// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PowerSearchFilterEditor — the editor for one PowerSearch filter: operator, value, save and cancel (core
 *   PowerSearchFilterEditor).
 * @input config, filter, mode (add | edit), onSave (the edited filter), onCancel, saveButtonLabel, isReadOnly;
 *   id/isHidden on the container
 * @output a column: the field's name as a heading, the operator rows when the field has more than one operator (its
 *   label otherwise), the value editor for the operator's value type (string: B07 TextInput; enum: option rows), then
 *   Cancel and the save button (disabled while the value is empty; absent when read-only). The value field takes focus only
 *   inside PowerSearch's own panel in add mode (EditorAutoFocusContext), never when a caller places it
 * @position PowerSearch presents it in its panel or sheet when a field is chosen (add) or a token is pressed (edit);
 *   callers may place it in their own surface
 * RN/system control: none fits (a form): B07 TextInput, the selector family's option rows drawn in place (a nested
 *   Selector would open a second floating panel that the editor's own surface reads as an outside touch), B03 Heading,
 *   Text and Button.
 * Accessibility: the container is not an element; the heading is a header; each field and button is its own element.
 * Composition: a part (`astryxPart`); a draft operator/value kept until saved.
 */
import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {Heading} from '../Heading/Heading';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {OptionList} from '../Selector/internal/OptionList';
import {Text} from '../Text/Text';
import {TextInput} from '../TextInput/TextInput';
import {EditorAutoFocusContext} from './internal/context';
import {findField, findOperator} from './internal/filters';
import type {PowerSearchFilter} from './PowerSearch.contract';
import {
  POWER_SEARCH_FILTER_EDITOR_CONTRACT,
  type PowerSearchFilterEditorCoreProps,
} from './PowerSearchFilterEditor.contract';
import {usePowerSearchFilterEditorStyles} from './PowerSearchFilterEditor.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type PowerSearchFilterEditorProps = PowerSearchFilterEditorCoreProps &
  RNBaseProps;

const DEFAULT_SAVE = String(
  POWER_SEARCH_FILTER_EDITOR_CONTRACT.core.saveButtonLabel?.default ?? '',
);

export function PowerSearchFilterEditor({
  config,
  filter,
  mode,
  onSave,
  onCancel,
  saveButtonLabel = DEFAULT_SAVE,
  isReadOnly = false,
  id,
  isHidden,
}: PowerSearchFilterEditorProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('PowerSearchFilterEditor', inspectBase);
  const styles = usePowerSearchFilterEditorStyles();
  const strings = useStrings();
  const isInPowerSearchPanel = React.useContext(EditorAutoFocusContext);
  const field = findField(config, filter.field);
  const [operatorKey, setOperatorKey] = React.useState(filter.operator);
  const [value, setValue] = React.useState(filter.value.value);
  const operator = field
    ? (findOperator(field, operatorKey) ?? field.operators[0])
    : undefined;
  const type = operator?.value.type ?? filter.value.type;
  const childID = (part: string) =>
    id !== undefined ? {id: `${id}-${part}`} : null;

  const chooseOperator = (next: string) => {
    const nextOperator = field ? findOperator(field, next) : undefined;
    // A different value type starts the value over (an enum value is not free text and the reverse).
    if (nextOperator && nextOperator.value.type !== type) {
      setValue('');
    }
    setOperatorKey(next);
  };
  const save = () => {
    if (!operator || value === '') {
      return;
    }
    const next: PowerSearchFilter = {
      field: filter.field,
      operator: operator.key,
      value: {type, value},
    };
    onSave(next);
  };
  const fieldLabel = field?.label ?? filter.field;
  const base = baseTargetProps(inspectBase);

  return (
    <View accessible={false} {...base} style={[styles.root, base.style]}>
      <Heading level={4}>{fieldLabel}</Heading>
      {field && field.operators.length > 1 ? (
        <OptionList
          component="PowerSearchFilterEditor"
          entries={[
            {kind: 'heading', key: 'operator', label: strings.operator},
            ...field.operators.map(candidate => ({
              kind: 'option' as const,
              value: candidate.key,
              label: candidate.label,
              isDisabled: isReadOnly,
            })),
          ]}
          isSelected={candidate => candidate === operator?.key}
          onPick={chooseOperator}
          isMultiple={false}
          size="sm"
          indicatorPosition="end"
          idPrefix={id !== undefined ? `${id}-operator` : undefined}
        />
      ) : operator ? (
        <Text type="supporting" color="secondary">
          {operator.label}
        </Text>
      ) : null}
      {type === 'enum' ? (
        <OptionList
          component="PowerSearchFilterEditor"
          entries={(operator?.value.values ?? []).map(option => ({
            kind: 'option' as const,
            value: option.value,
            label: option.label,
            isDisabled: isReadOnly,
          }))}
          isSelected={candidate => candidate === value}
          onPick={setValue}
          isMultiple={false}
          size="md"
          indicatorPosition="end"
          idPrefix={id !== undefined ? `${id}-value` : undefined}
        />
      ) : (
        <TextInput
          {...childID('value')}
          label={fieldLabel}
          isLabelHidden
          value={value}
          onChange={setValue}
          isReadOnly={isReadOnly}
          hasAutoFocus={isInPowerSearchPanel && mode === 'add' && !isReadOnly}
          onEnter={save}
        />
      )}
      <View style={styles.actions}>
        <Button
          {...childID('cancel')}
          label={strings.cancel}
          variant="secondary"
          size="sm"
          onClick={onCancel}
        />
        {isReadOnly ? null : (
          <Button
            {...childID('save')}
            label={saveButtonLabel}
            variant="primary"
            size="sm"
            isDisabled={value === '' || !operator}
            onClick={save}
          />
        )}
      </View>
    </View>
  );
}

PowerSearchFilterEditor.astryxPart = 'PowerSearchFilterEditor';
