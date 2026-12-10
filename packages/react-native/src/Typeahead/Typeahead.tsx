// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Typeahead — a search field for picking one item from a large or remote list (core Typeahead).
 * @input label, searchSource, value + onChange (item or null), placeholder, hasEntriesOnFocus, hasClear, isDisabled +
 *   disabledMessage, maxMenuItems, minQueryLength, status + statusVariant, isLabelHidden, description,
 *   isRequired/isOptional, labelTooltip, emptySearchText, hasAutoFocus, size, debounceMs, onChangeQuery, onOpenChange,
 *   startIcon; id/isHidden on the RN TextInput; ref → InputHandle
 * @output label block, B07's control box (start icon, the input, spinner while searching, status icon, clear), the
 *   status; the results panel anchored under the field. The selected item's label is the input's text until it is edited
 * @position forms; inside an InputGroup it drops its own shell and border and joins the group's row
 * RN/system control: React Native `TextInput` for the query; no system combobox exists, so the results are the selector
 *   family's rows in B04's layer through the shared Typeahead engine.
 * Accessibility: the input is the one field element named by the label (required, error + invalid; hint: description,
 *   other status, disabled reason) with expanded/busy/disabled state; disabled keeps it focusable (core). Rows are
 *   button elements; the match count is announced; the clear button is its own element.
 * Composition: Field/internal ControlBox + Selector/internal field shell + Typeahead/internal engine.
 */
import React from 'react';
import type {TextInputInstance} from 'react-native';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {ControlBox} from '../Field/internal/ControlBox';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {InputClearButton} from '../Field/InputClearButton';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useSelectorField} from '../Selector/internal/field';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {TypeaheadEngine} from './internal/engine';
import {
  TYPEAHEAD_CONTRACT,
  type TypeaheadCoreProps,
} from './Typeahead.contract';
import {useTypeaheadStyles} from './Typeahead.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

// The data-source types and helper every searching field reads (a project typed its own).
export {createStaticSource} from '../internal/searchSource';
export type {
  CreateStaticSourceOptions,
  SearchableItem,
  SearchContext,
  SearchItemBase,
  SearchResult,
  SearchSource,
} from '../internal/searchSource';
export type {TypeaheadValue} from './internal/searchSource';

export type TypeaheadProps = TypeaheadCoreProps & RNBaseProps;

const core = TYPEAHEAD_CONTRACT.core;
const DEFAULT_EMPTY_SEARCH = String(core.emptySearchText?.default ?? '');
const DEFAULT_MAX_ITEMS = Number(core.maxMenuItems?.default ?? 10);
const DEFAULT_MIN_QUERY = Number(core.minQueryLength?.default ?? 1);
const DEFAULT_DEBOUNCE = Number(core.debounceMs?.default ?? 150);

export const Typeahead: React.ForwardRefExoticComponent<
  TypeaheadProps & React.RefAttributes<InputHandle>
> = React.forwardRef<InputHandle, TypeaheadProps>(function TypeaheadField(
  {
    label,
    searchSource,
    value,
    onChange,
    placeholder,
    hasEntriesOnFocus = false,
    hasClear = true,
    isDisabled = false,
    disabledMessage,
    maxMenuItems = DEFAULT_MAX_ITEMS,
    minQueryLength = DEFAULT_MIN_QUERY,
    status,
    statusVariant,
    isLabelHidden = false,
    description,
    isRequired = false,
    isOptional = false,
    labelTooltip,
    emptySearchText = DEFAULT_EMPTY_SEARCH,
    hasAutoFocus = false,
    size,
    debounceMs = DEFAULT_DEBOUNCE,
    onChangeQuery,
    onOpenChange,
    startIcon,
    id,
    isHidden,
  },
  ref,
) {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Typeahead', inspectBase, undefined, size);
  useControlledWarning('Typeahead', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const s = useTypeaheadStyles();
  const field = useSelectorField({
    label,
    isLabelHidden,
    description,
    labelTooltip,
    isOptional,
    isRequired,
    status,
    statusVariant,
    variant: 'input',
    size,
    isDisabled,
    disabledMessage,
    isHidden,
  });
  const named = useEditableTextName(field.a11y.accessibilityLabel, {
    hasVisibleLabel: field.group === null && !isLabelHidden,
  });
  const inner = React.useRef<TextInputInstance>(null);
  useInputHandle(ref, inner);
  const base = baseTargetProps(inspectBase);

  return field.wrap(
    <TypeaheadEngine
      component="Typeahead"
      searchSource={searchSource}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      hasEntriesOnFocus={hasEntriesOnFocus}
      maxMenuItems={maxMenuItems}
      minQueryLength={minQueryLength}
      emptySearchText={emptySearchText}
      isDisabled={false}
      // Core: a disabled Typeahead keeps its tab stop, is announced disabled and opens and picks nothing.
      isFocusableDisabled={field.isDisabled}
      hasAutoFocus={hasAutoFocus}
      debounceMs={debounceMs}
      size={field.size}
      onChangeQuery={onChangeQuery}
      onOpenChange={onOpenChange}
      label={label}
      showsValueLabel
      inputRef={inner}
      inputProps={{
        ...base,
        accessible: true,
        ...field.a11y,
        ...named.inputProps,
      }}
      inputStyle={[s.input, field.isDisabled && s.inputDisabled]}
      placeholderColor={s.placeholder.color}
      idPrefix={id}
      group={field.group}
      renderControl={(input, state) => (
        <ControlBox
          component="Typeahead"
          isCompactGap
          size={field.size}
          isGrouped={field.group !== null}
          isFocused={state.isFocused}
          isDisabled={field.isDisabled}
          isLoading={state.isPending}
          status={field.status}
          statusVariant={field.statusVariant}
          startIcon={startIcon}
          disabledMessage={disabledMessage}
          onBoxTap={() => inner.current?.focus()}
          end={
            hasClear && state.text !== '' && !field.isDisabled ? (
              <InputClearButton
                label={composeLabel(field.strings, [
                  field.strings.clear,
                  label,
                ])}
                onClick={state.clear}
              />
            ) : null
          }>
          {input}
          {named.element}
        </ControlBox>
      )}
    />,
    named.shellProps.labelTarget,
  );
});
