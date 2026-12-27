// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BaseTypeahead — the bare search input and results panel Typeahead composes (core BaseTypeahead).
 * @input searchSource, value + onChange, placeholder, hasEntriesOnFocus, maxMenuItems, menuWidth, minQueryLength,
 *   emptySearchText, isDisabled, isFocusableDisabled, hasAutoFocus, debounceMs, size, onChangeQuery, onOpenChange,
 *   ariaLabelledBy; id/isHidden on the RN TextInput; ref → InputHandle
 * @output an unbordered RN TextInput and, while there is something to show, the results panel anchored under it
 *   (rows, group headings, spinner, empty words); a pick reports the item and clears the query
 * @position inside a caller's own chrome (a custom field, a toolbar search); Typeahead is the standard field
 * RN/system control: React Native `TextInput` for the query (keyboard, IME, selection); no system combobox exists, so
 *   the panel is the selector family's rows in B04's layer.
 * Accessibility: the input is the element (its name comes from the caller: `ariaLabelledBy` → aria-labelledby, which
 *   React Native applies on Android); expanded/busy/disabled state; rows are button elements; the match count or the
 *   empty-search words are announced as the query changes.
 * Composition: Typeahead/internal/engine (shared with Typeahead).
 */
import React from 'react';
import type {TextInputInstance} from 'react-native';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useSlotSize} from '../internal/size';
import {useInputHandle} from '../TextInput/TextInput.shared';
import {
  BASE_TYPEAHEAD_CONTRACT,
  type BaseTypeaheadCoreProps,
} from './BaseTypeahead.contract';
import {useBaseTypeaheadStyles} from './BaseTypeahead.styles';
import {TypeaheadEngine} from './internal/engine';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type BaseTypeaheadProps = BaseTypeaheadCoreProps & RNBaseProps;

const core = BASE_TYPEAHEAD_CONTRACT.core;
const DEFAULT_PLACEHOLDER = String(core.placeholder?.default ?? '');
const DEFAULT_EMPTY_SEARCH = String(core.emptySearchText?.default ?? '');
const DEFAULT_MAX_ITEMS = Number(core.maxMenuItems?.default ?? 10);
const DEFAULT_MIN_QUERY = Number(core.minQueryLength?.default ?? 1);
const DEFAULT_DEBOUNCE = Number(core.debounceMs?.default ?? 150);

export const BaseTypeahead: React.ForwardRefExoticComponent<
  BaseTypeaheadProps & React.RefAttributes<InputHandle>
> = React.forwardRef<InputHandle, BaseTypeaheadProps>(
  function BaseTypeaheadField(
    {
      searchSource,
      value,
      onChange,
      placeholder = DEFAULT_PLACEHOLDER,
      hasEntriesOnFocus = false,
      maxMenuItems = DEFAULT_MAX_ITEMS,
      menuWidth,
      minQueryLength = DEFAULT_MIN_QUERY,
      emptySearchText = DEFAULT_EMPTY_SEARCH,
      isDisabled = false,
      isFocusableDisabled = false,
      hasAutoFocus = false,
      debounceMs = DEFAULT_DEBOUNCE,
      size,
      onChangeQuery,
      onOpenChange,
      ariaLabelledBy,
      id,
      isHidden,
    },
    ref,
  ) {
    const inspectBase = {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    };
    useInspectable('BaseTypeahead', inspectBase, undefined, size);
    useControlledWarning('BaseTypeahead', {
      value,
      onChange,
      valueName: 'value',
      onChangeName: 'onChange',
    });
    const styles = useBaseTypeaheadStyles();
    const resolvedSize = useSlotSize(size, 'md');
    const inner = React.useRef<TextInputInstance>(null);
    useInputHandle(ref, inner);
    const base = baseTargetProps(inspectBase);
    return (
      <TypeaheadEngine
        component="BaseTypeahead"
        searchSource={searchSource}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        hasEntriesOnFocus={hasEntriesOnFocus}
        maxMenuItems={maxMenuItems}
        menuWidth={menuWidth}
        minQueryLength={minQueryLength}
        emptySearchText={emptySearchText}
        isDisabled={isDisabled}
        isFocusableDisabled={isFocusableDisabled}
        hasAutoFocus={hasAutoFocus}
        debounceMs={debounceMs}
        size={resolvedSize}
        onChangeQuery={onChangeQuery}
        onOpenChange={onOpenChange}
        label={placeholder}
        showsValueLabel={false}
        inputRef={inner}
        inputProps={{
          ...base,
          accessible: true,
          ...(ariaLabelledBy !== undefined
            ? {'aria-labelledby': ariaLabelledBy}
            : null),
        }}
        inputStyle={[
          styles.input,
          (isDisabled || isFocusableDisabled) && styles.inputDisabled,
        ]}
        placeholderColor={styles.placeholder.color}
        idPrefix={id}
        renderControl={input => input}
      />
    );
  },
);
