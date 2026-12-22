// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Selector/internal/OptionList.tsx
 * @input The panel's entries (options, headings, dividers), the selection test, the pick handler, single or multiple
 *   choice, size, indicator edge, the optional search row, extra rows above the options, the empty words
 * @output The shared option panel: search row, scrollable rows (B06 Item drawn inside a press target), section headings,
 *   dividers, the empty message
 * @position The panel content of Selector, MultiSelector and the typeahead results (batch B13). A row is one element:
 *   single choice → role button + selected state (core: option + aria-selected; React Native has no option role),
 *   multiple choice → role checkbox + checked state; disabled rows keep their place in the reading order and do not pick.
 *   Rows are at least the platform floor tall and register useTargetAudit. The row's content is a static Item (B06), so
 *   rows look like every other list row; the check (CheckIndicator) or box (CheckboxIndicator) goes on `indicatorPosition`.
 */
import React from 'react';
import {ScrollView, Text, TextInput as RNTextInput, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import {useFloatingMaxHeight} from '../../Popover/internal/anchored';
import type {HostInstance, TextInputInstance} from 'react-native';
import {InputClearButton} from '../../Field/InputClearButton';
import {useEditableTextName} from '../../Field/internal/textFieldName';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {CheckboxIndicator} from '../../Indicator/CheckboxIndicator';
import {CheckIndicator} from '../../Indicator/CheckIndicator';
import {Item} from '../../Item/Item';
import {
  ItemInlineInsetContext,
  ItemLabelStyleContext,
} from '../../Item/internal/inlineInset';
import {composeLabel, useTargetAudit} from '../../internal/a11y';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useStrings} from '../../i18n/strings';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {Spinner} from '../../Spinner/Spinner';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {
  SELECTOR_ICONS,
  SELECTOR_INDICATOR_SIZE,
  SELECTOR_ROW_DENSITY,
  useSelectorStyles,
  type SelectorSize,
} from '../Selector.styles';

export interface OptionEntry {
  readonly kind: 'option';
  readonly value: string;
  readonly label: string;
  readonly isDisabled: boolean;
  readonly description?: string | undefined;
  readonly icon?: IconName | undefined;
  /** Drawn in the row's start slot instead of the icon (TypeaheadItem's icon or avatar). */
  readonly startContent?: React.ReactNode;
}
export type PanelEntry =
  | OptionEntry
  | {readonly kind: 'heading'; readonly key: string; readonly label: string}
  | {readonly kind: 'divider'; readonly key: string};

export interface OptionRowProps {
  readonly component: string;
  readonly entry: OptionEntry;
  readonly isSelected: boolean;
  readonly isMultiple: boolean;
  /** MultiSelector's select-all row shows the mixed state. */
  readonly isMixed?: boolean;
  readonly size: SelectorSize;
  readonly indicatorPosition: 'start' | 'end';
  readonly onPick: () => void;
  readonly rowRef?: React.Ref<HostInstance>;
  readonly testID?: string | undefined;
}

/** One pickable row: a press target around a static Item; the indicator on the requested edge. */
export function OptionRow({
  component,
  entry,
  isSelected,
  isMultiple,
  isMixed = false,
  size,
  indicatorPosition,
  onPick,
  rowRef,
  testID,
}: OptionRowProps): React.JSX.Element {
  const styles = useSelectorStyles();
  const strings = useStrings();
  const a = useAstryx();
  const own = React.useRef<HostInstance>(null);
  useTargetAudit(own, {component, part: 'option'});
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  const setRef = (node: HostInstance | null) => {
    own.current = node;
    if (typeof rowRef === 'function') {
      rowRef(node);
    } else if (rowRef) {
      (rowRef as React.MutableRefObject<HostInstance | null>).current = node;
    }
  };
  const indicatorSize = SELECTOR_INDICATOR_SIZE[size];
  // Core TypeaheadItem sets its label's weight itself (normal), so a selected typeahead row keeps normal words.
  const isTypeaheadRow =
    component === 'Typeahead' || component === 'BaseTypeahead';
  const indicator = isMultiple ? (
    <CheckboxIndicator
      state={isMixed ? 'indeterminate' : isSelected ? 'checked' : 'unchecked'}
      size={indicatorSize}
      isDisabled={entry.isDisabled}
    />
  ) : (
    <CheckIndicator
      state={isSelected ? 'checked' : 'unchecked'}
      size={indicatorSize}
      isDisabled={entry.isDisabled}
    />
  );
  const icon =
    entry.startContent ??
    (entry.icon !== undefined ? (
      <SurroundingText
        color={
          (entry.isDisabled ? styles.optionIconDisabled : styles.optionIcon)
            .color
        }>
        <SlotSizeContext.Provider value="sm">
          <Icon icon={entry.icon} />
        </SlotSizeContext.Provider>
      </SurroundingText>
    ) : undefined);
  const start =
    indicatorPosition === 'start' ? (
      icon !== undefined ? (
        <View style={styles.valueRow}>
          {indicator}
          {icon}
        </View>
      ) : (
        indicator
      )
    ) : (
      icon
    );
  const end = indicatorPosition === 'end' ? indicator : undefined;
  const checked = isMixed ? 'mixed' : isSelected;
  return (
    <Pressable
      ref={setRef}
      {...(testID !== undefined ? {testID} : null)}
      accessible
      accessibilityRole={isMultiple ? 'checkbox' : 'button'}
      accessibilityLabel={composeLabel(strings, [
        entry.label,
        entry.description,
      ])}
      accessibilityState={
        isMultiple
          ? {checked, disabled: entry.isDisabled}
          : {selected: isSelected, disabled: entry.isDisabled}
      }
      onPress={entry.isDisabled ? undefined : onPick}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(entry.isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      style={[styles.row, feedback.clip, isFocused && styles.rowFocused]}>
      {state => (
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden>
          <ItemInlineInsetContext.Provider
            value={
              component === 'MultiSelector' && size === 'sm'
                ? styles.multiRowSm
                : null
            }>
            <ItemLabelStyleContext.Provider
              value={
                component === 'MultiSelector' ||
                (!isMultiple && isSelected && !isTypeaheadRow)
                  ? styles.optionLabelMedium
                  : styles.optionLabel
              }>
              <Item
                label={entry.label}
                {...(entry.description !== undefined
                  ? {description: entry.description}
                  : null)}
                {...(start !== undefined ? {startContent: start} : null)}
                {...(end !== undefined ? {endContent: end} : null)}
                density={SELECTOR_ROW_DENSITY[size]}
                isDisabled={entry.isDisabled}
              />
            </ItemLabelStyleContext.Provider>
          </ItemInlineInsetContext.Provider>
          {entry.isDisabled ? null : feedback.overlay(state)}
        </View>
      )}
    </Pressable>
  );
}

export interface SearchRowProps {
  readonly query: string;
  readonly onQuery: (query: string) => void;
  readonly placeholder: string;
  readonly hasAutoFocus?: boolean;
  readonly testID?: string | undefined;
}

/** The panel's search field: magnifier, borderless RN TextInput, clear (resets the query and keeps focus). */
export function SearchRow({
  query,
  onQuery,
  placeholder,
  hasAutoFocus = false,
  testID,
}: SearchRowProps): React.JSX.Element {
  const styles = useSelectorStyles();
  const strings = useStrings();
  const input = React.useRef<TextInputInstance>(null);
  const named = useEditableTextName(placeholder);
  return (
    <View style={styles.searchRow}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <SurroundingText color={styles.searchIcon.color}>
          <SlotSizeContext.Provider value="sm">
            <Icon icon={SELECTOR_ICONS.search} />
          </SlotSizeContext.Provider>
        </SurroundingText>
      </View>
      <RNTextInput
        ref={input}
        {...(testID !== undefined ? {testID} : null)}
        value={query}
        onChangeText={onQuery}
        placeholder={placeholder}
        placeholderTextColor={styles.searchPlaceholder.color}
        accessibilityLabel={placeholder}
        {...named.inputProps}
        autoCorrect={false}
        autoCapitalize="none"
        autoFocus={hasAutoFocus}
        style={styles.searchInput}
      />
      {named.element}
      {query !== '' ? (
        <InputClearButton
          label={composeLabel(strings, [strings.clear, placeholder])}
          onClick={() => {
            onQuery('');
            input.current?.focus();
          }}
        />
      ) : null}
    </View>
  );
}

export interface OptionListProps {
  readonly component: string;
  readonly entries: ReadonlyArray<PanelEntry>;
  readonly isSelected: (value: string) => boolean;
  readonly onPick: (value: string) => void;
  readonly isMultiple: boolean;
  readonly size: SelectorSize;
  readonly indicatorPosition: 'start' | 'end';
  /** Rows drawn before the options (select all, create). */
  readonly leading?: React.ReactNode;
  readonly search?: SearchRowProps | null;
  /** Shown when there is no option row (and not loading). */
  readonly emptyWords?: string | undefined;
  readonly isLoading?: boolean;
  /** The row that gets screen-reader focus on open: set to the selected row, else the first enabled one. */
  readonly focusRef?: React.MutableRefObject<HostInstance | null>;
  readonly isSheet?: boolean;
  readonly idPrefix?: string | undefined;
}

export function OptionList(props: OptionListProps): React.JSX.Element {
  const {
    component,
    entries,
    isSelected,
    onPick,
    isMultiple,
    size,
    indicatorPosition,
    leading,
    search,
    emptyWords,
    isLoading = false,
    focusRef,
    isSheet = false,
    idPrefix,
  } = props;
  const styles = useSelectorStyles();
  // Core BaseTypeahead draws its own group heading (`space.s2` above) and empty words (supporting size).
  const isTypeahead =
    component === 'Typeahead' || component === 'BaseTypeahead';
  const options = entries.filter(
    (entry): entry is OptionEntry => entry.kind === 'option',
  );
  const focusValue = (
    options.find(entry => isSelected(entry.value) && !entry.isDisabled) ??
    options.find(entry => !entry.isDisabled)
  )?.value;
  // In an anchored surface capped to the room left (the keyboard is up, or the screen is short): the list shrinks to it
  // and scrolls inside; the search row keeps its height.
  const cap = useFloatingMaxHeight();
  return (
    <View
      style={[
        styles.panel,
        cap !== undefined && !isSheet ? {maxHeight: cap} : null,
      ]}>
      {search ? <SearchRow {...search} /> : null}
      <ScrollView
        style={[
          isSheet ? styles.sheetList : styles.list,
          cap !== undefined && !isSheet ? styles.listShrinks : null,
        ]}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled>
        {leading}
        {entries.map(entry => {
          if (entry.kind === 'heading') {
            return (
              <Text
                key={`h-${entry.key}`}
                accessibilityRole="header"
                style={[styles.heading, isTypeahead && styles.typeaheadHeading]}
                {...textRamp('supporting')}>
                {entry.label}
              </Text>
            );
          }
          if (entry.kind === 'divider') {
            return <View key={`d-${entry.key}`} style={styles.divider} />;
          }
          return (
            <OptionRow
              key={`o-${entry.value}`}
              component={component}
              entry={entry}
              isSelected={isSelected(entry.value)}
              isMultiple={isMultiple}
              size={size}
              indicatorPosition={indicatorPosition}
              onPick={() => onPick(entry.value)}
              testID={
                idPrefix !== undefined
                  ? `${idPrefix}-option-${entry.value}`
                  : undefined
              }
              {...(focusRef && entry.value === focusValue
                ? {rowRef: focusRef}
                : null)}
            />
          );
        })}
        {isLoading ? (
          <View style={styles.loading}>
            <Spinner size="md" />
          </View>
        ) : options.length === 0 && emptyWords ? (
          <Text
            style={[styles.empty, isTypeahead && styles.typeaheadEmpty]}
            {...textRamp(isTypeahead ? 'supporting' : 'label')}>
            {emptyWords}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

/** Core search rule: a case-insensitive match anywhere in the label. */
export function matchesQuery(
  label: string,
  query: string,
  locale: string,
): boolean {
  const q = query.trim().toLocaleLowerCase(locale);
  return q === '' || label.toLocaleLowerCase(locale).includes(q);
}
