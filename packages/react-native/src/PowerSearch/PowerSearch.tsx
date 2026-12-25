// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PowerSearch — a structured filter bar: each token is a field, operator and value (core PowerSearch).
 * @input config, filters + onChange (filters, changeType, index), label, isLabelHidden, placeholder, hasAutoFocus,
 *   hasClear, isReadOnly, isDisabled + disabledMessage, status + statusVariant, maxTokenLength, maxOperatorMenuItems,
 *   maxSearchResults, menuWidth, popoverSaveButtonLabel, timezoneID, size, tokenOverflowBehavior, presentation,
 *   startIcon, endContent, resultCount; id/isHidden on the query input
 * @output popover presentation: the field (label, B07 control box: start icon, one PowerSearchToken per filter, the
 *   query input, the result count, clear-all, end content; status); a panel anchored under it that lists matching
 *   fields, then the PowerSearchFilterEditor for the chosen field or pressed token. Sheet presentation
 *   (as core's PowerSearchBottomSheet): a trigger and one BottomSheet with Filters, Add filter and value
 *   steps. `adaptive` (core's default) picks the sheet on a compact touch screen (useSearchPresentation). Clear all removes the editable filters and keeps read-only ones (as core)
 * @position above tables and lists that combine several criteria
 * RN/system control: React Native `TextInput` for the query; no system filter bar exists. Tokens are B08 Token, the
 *   panel the selector family's rows in B04's layer or B09's BottomSheet, the editor B07 TextInput and option rows.
 * Accessibility: the query input is the field element (name = label, required/error words; hint = other status and the
 *   disabled reason); each token is one button named by its words with a remove button; field rows are buttons; the
 *   match count and the result count are announced when they change.
 * Composition: Field/internal ControlBox, Selector/internal (field shell, picker, OptionList), PowerSearch/internal.
 */
import React from 'react';
import {Text, TextInput as RNTextInput, View} from 'react-native';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import type {TextInputInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {ControlBox} from '../Field/internal/ControlBox';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {InputClearButton} from '../Field/InputClearButton';
import {useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useFormInteraction} from '../internal/interaction';
import {useSearchPresentation} from '../internal/searchSheet';
import {usePanelAnnouncement} from '../Selector/internal/announce';
import {useSelectorField} from '../Selector/internal/field';
import {
  matchesQuery,
  OptionList,
  type OptionEntry,
} from '../Selector/internal/OptionList';
import {usePicker} from '../Selector/internal/picker';
import {textRamp} from '../theme/typography';
import {
  EditorAutoFocusContext,
  PowerSearchSizeContext,
} from './internal/context';
import {PowerSearchSheet} from './internal/PowerSearchSheet';
import {draftFilter, findField, findOperator} from './internal/filters';
import {
  POWER_SEARCH_CONTRACT,
  type PowerSearchCoreProps,
  type PowerSearchFilter,
} from './PowerSearch.contract';
import {usePowerSearchStyles} from './PowerSearch.styles';
import {PowerSearchFilterEditor} from './PowerSearchFilterEditor';
import {PowerSearchToken} from './PowerSearchToken';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {
  carryInspect,
  inspectProps,
  inspectTag,
  withInspectRef,
} from '../platform/inspect/registry';

export type PowerSearchProps = PowerSearchCoreProps & RNBaseProps;

const core = POWER_SEARCH_CONTRACT.core;
const DEFAULT_LABEL = String(core.label?.default ?? '');
const DEFAULT_PLACEHOLDER = String(core.placeholder?.default ?? '');
const DEFAULT_SAVE = String(core.popoverSaveButtonLabel?.default ?? '');
const DEFAULT_MAX_TOKEN = Number(core.maxTokenLength?.default ?? 40);
const DEFAULT_MAX_RESULTS = Number(core.maxSearchResults?.default ?? 10);
const DEFAULT_MAX_OPERATOR_ITEMS = Number(
  core.maxOperatorMenuItems?.default ?? 10,
);
/** Core: browsing with an empty query shows up to 1,000 fields. */
const BROWSE_LIMIT = 1000;

type Panel =
  | {readonly kind: 'fields'}
  | {
      readonly kind: 'editor';
      readonly mode: 'add' | 'edit';
      readonly index: number;
      readonly filter: PowerSearchFilter;
    };

export function PowerSearch(props: PowerSearchProps): React.JSX.Element {
  useInspectable('PowerSearch', props);
  // Core's default, 'adaptive': the sheet on a compact touch window; a mouse or trackpad pointer, or a wide window, keeps
  // the popover.
  const presentation = props.presentation ?? 'adaptive';
  const [isSheetOpen, setSheetOpen] = React.useState(false);
  const {kind, pointerProps} = useSearchPresentation(presentation, isSheetOpen);
  if (kind === 'sheet') {
    return (
      <PowerSearchSheet
        {...inspectTag(props)}
        config={props.config}
        filters={props.filters}
        onChange={props.onChange}
        label={props.label ?? DEFAULT_LABEL}
        isLabelHidden={props.isLabelHidden ?? true}
        placeholder={props.placeholder ?? DEFAULT_PLACEHOLDER}
        hasClear={props.hasClear ?? true}
        isReadOnly={props.isReadOnly ?? false}
        isDisabled={props.isDisabled ?? false}
        disabledMessage={props.disabledMessage}
        status={props.status}
        statusVariant={props.statusVariant ?? 'attached'}
        maxTokenLength={props.maxTokenLength ?? DEFAULT_MAX_TOKEN}
        maxSearchResults={props.maxSearchResults ?? DEFAULT_MAX_RESULTS}
        saveLabel={props.popoverSaveButtonLabel}
        size={props.size}
        startIcon={props.startIcon}
        endContent={props.endContent}
        resultCount={props.resultCount}
        id={props.id}
        isHidden={props.isHidden}
        isOpen={isSheetOpen}
        onOpenChange={setSheetOpen}
        pointerProps={pointerProps}
      />
    );
  }
  return (
    <View {...pointerProps}>
      <PowerSearchPopover {...inspectProps(props)} />
    </View>
  );
}

/** The popover presentation: the tokenizer field, its anchored field list and the filter editor. */
function PowerSearchPopover({
  config,
  filters,
  onChange,
  label = DEFAULT_LABEL,
  isLabelHidden = true,
  placeholder = DEFAULT_PLACEHOLDER,
  hasAutoFocus = false,
  hasClear = true,
  isReadOnly = false,
  isDisabled = false,
  disabledMessage,
  status,
  statusVariant = 'attached',
  maxTokenLength = DEFAULT_MAX_TOKEN,
  maxOperatorMenuItems = DEFAULT_MAX_OPERATOR_ITEMS,
  maxSearchResults = DEFAULT_MAX_RESULTS,
  menuWidth,
  popoverSaveButtonLabel = DEFAULT_SAVE,
  timezoneID,
  size,
  tokenOverflowBehavior = 'none',
  startIcon,
  endContent,
  resultCount,
  id,
  isHidden,
  ...inspected
}: PowerSearchProps): React.JSX.Element {
  // Value typeaheads (string/entity suggestions) and date values are not offered (the portable value types are string
  // and enum), so the suggestion cap and the time zone have nothing to act on; listed in the examples' gaps.
  // eslint-disable-next-line no-void -- read on purpose: the props are accepted, and their omission is listed, not hidden
  void [maxOperatorMenuItems, timezoneID];
  const styles = usePowerSearchStyles();
  const form = useFormInteraction();
  const field = useSelectorField({
    label,
    isLabelHidden,
    isOptional: false,
    isRequired: false,
    status,
    statusVariant,
    variant: 'input',
    size,
    isDisabled,
    disabledMessage,
    isHidden,
  });
  const named = useEditableTextName(field.a11y.accessibilityLabel);
  const {strings} = field;
  const canEdit = !field.isDisabled && !isReadOnly;
  const inner = React.useRef<TextInputInstance>(null);
  const [query, setQuery] = React.useState('');
  const [isFocused, setFocused] = React.useState(false);
  const [panel, setPanel] = React.useState<Panel | null>(null);
  const open = panel !== null && canEdit && isHidden !== true;
  const close = React.useCallback(() => setPanel(null), []);

  const report = (
    next: ReadonlyArray<PowerSearchFilter>,
    changeType: 'add' | 'edit' | 'remove',
    index: number,
  ) => {
    form.markInteracted();
    onChange(next, changeType, index);
  };
  const save = (edited: PowerSearchFilter) => {
    if (panel?.kind !== 'editor') {
      return;
    }
    if (panel.mode === 'add') {
      report([...filters, edited], 'add', filters.length);
    } else {
      report(
        filters.map((current, index) =>
          index === panel.index ? edited : current,
        ),
        'edit',
        panel.index,
      );
    }
    setPanel(null);
    setQuery('');
  };
  const remove = (index: number) =>
    report(
      filters.filter((_, at) => at !== index),
      'remove',
      index,
    );
  // As in core, Clear all removes every editable filter, keeps the read-only ones, reports `remove` at the first
  // removed index and says which happened.
  const [clearMessage, setClearMessage] = React.useState<string | undefined>(
    undefined,
  );
  const hasEditable = filters.some(filter => filter.isReadOnly !== true);
  const clearAll = () => {
    const first = filters.findIndex(filter => filter.isReadOnly !== true);
    if (first < 0) {
      return;
    }
    const kept = filters.filter(filter => filter.isReadOnly === true);
    report(kept, 'remove', first);
    setClearMessage(
      kept.length > 0
        ? strings.editableFiltersRemoved
        : strings.allFiltersRemoved,
    );
  };
  useAnnounceOnChange(clearMessage);
  // Said once, then cleared, so the next Clear all is said again (useAnnounceOnChange skips a repeat of the same words).
  React.useEffect(() => {
    if (clearMessage !== undefined) {
      setClearMessage(undefined);
    }
  }, [clearMessage]);

  // Field suggestions: every field while browsing (empty query), the first maxSearchResults label matches otherwise.
  const typed = query.trim();
  const fields = config.fields
    .filter(candidate => matchesQuery(candidate.label, typed, strings.locale))
    .slice(0, typed === '' ? BROWSE_LIMIT : Math.max(0, maxSearchResults));
  const fieldEntries: OptionEntry[] = fields.map(candidate => ({
    kind: 'option',
    value: candidate.key,
    label: candidate.label,
    isDisabled: false,
  }));
  usePanelAnnouncement(strings, {
    isOpen: open && panel?.kind === 'fields',
    query,
    matchCount: fields.length,
    hasOptions: config.fields.length > 0,
  });
  useAnnounceOnChange(resultCount);

  const content =
    panel?.kind === 'editor' ? (
      // PowerSearch's own panel: the person chose a field, so an add-mode value field takes focus.
      <EditorAutoFocusContext.Provider value>
        <PowerSearchFilterEditor
          key={`${panel.mode}-${panel.index}-${panel.filter.field}`}
          config={config}
          filter={panel.filter}
          mode={panel.mode}
          onSave={save}
          onCancel={close}
          saveButtonLabel={popoverSaveButtonLabel}
          {...(id !== undefined ? {id: `${id}-editor`} : null)}
        />
      </EditorAutoFocusContext.Provider>
    ) : (
      <OptionList
        component="PowerSearch"
        entries={fieldEntries}
        isSelected={() => false}
        onPick={key => {
          const chosen = findField(config, key);
          if (chosen) {
            setPanel({
              kind: 'editor',
              mode: 'add',
              index: filters.length,
              filter: draftFilter(chosen),
            });
          }
        }}
        isMultiple={false}
        size={field.size}
        indicatorPosition="end"
        idPrefix={id !== undefined ? `${id}-field` : undefined}
      />
    );
  const picker = usePicker({
    isOpen: open,
    mode: 'below',
    onClose: close,
    label:
      panel?.kind === 'editor'
        ? (findField(config, panel.filter.field)?.label ?? label)
        : field.strings.fields,
    role: panel?.kind === 'editor' ? 'dialog' : 'list',
    width: panel?.kind === 'fields' ? menuWidth : undefined,
    testID: id !== undefined ? `${id}-panel` : undefined,
    content,
  });

  const tokens = filters.map((filter, index) => {
    const tokenField = findField(config, filter.field);
    const operator = tokenField
      ? findOperator(tokenField, filter.operator)
      : undefined;
    if (!tokenField || !operator) {
      return null;
    }
    return (
      <PowerSearchToken
        key={`${filter.field}-${index}`}
        config={config}
        filter={filter}
        field={tokenField}
        operator={operator}
        maxLength={maxTokenLength}
        isDisabled={field.isDisabled}
        {...(canEdit && filter.isReadOnly !== true
          ? {
              onClick: () =>
                setPanel({kind: 'editor', mode: 'edit', index, filter}),
              onRemove: () => remove(index),
            }
          : null)}
        {...(id !== undefined ? {id: `${id}-token-${index}`} : null)}
      />
    );
  });
  const inline = tokenOverflowBehavior !== 'none' && !isFocused;
  const base = baseTargetProps(
    carryInspect(inspected, {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    }),
  );
  const input = (
    <>
      <RNTextInput
        {...base}
        ref={withInspectRef(base, inner)}
        accessible
        {...field.a11y}
        {...named.inputProps}
        style={[styles.input, !canEdit && styles.inputDisabled, base.style]}
        value={query}
        onChangeText={next => {
          if (!canEdit) {
            return;
          }
          setQuery(next);
          setPanel({kind: 'fields'});
        }}
        editable={canEdit}
        placeholder={filters.length === 0 ? placeholder : undefined}
        placeholderTextColor={styles.placeholder.color}
        autoFocus={hasAutoFocus}
        autoCorrect={false}
        onFocus={() => {
          setFocused(true);
          if (canEdit && panel === null) {
            setPanel({kind: 'fields'});
          }
        }}
        onBlur={() => setFocused(false)}
        onTouchStart={picker.markInside}
        accessibilityState={{disabled: field.isDisabled, expanded: open}}
      />
      {named.element}
    </>
  );
  const end = (
    <>
      {resultCount !== undefined && resultCount !== '' ? (
        <Text
          style={styles.count}
          numberOfLines={1}
          {...textRamp('supporting')}>
          {resultCount}
        </Text>
      ) : null}
      {hasClear && canEdit && hasEditable ? (
        <InputClearButton label={strings.clearAll} onClick={clearAll} />
      ) : null}
      {endContent}
    </>
  );

  return field.wrap(
    <View
      ref={picker.anchorRef}
      onLayout={picker.onAnchorLayout}
      onTouchStart={picker.markInside}
      collapsable={false}>
      <ControlBox
        component="PowerSearch"
        size={field.size}
        isGrouped={field.group !== null}
        isFocused={isFocused || open}
        isDisabled={field.isDisabled}
        isLoading={false}
        status={field.status}
        statusVariant={field.statusVariant}
        startIcon={startIcon}
        disabledMessage={disabledMessage}
        onBoxTap={() => inner.current?.focus()}
        end={end}>
        <PowerSearchSizeContext.Provider value={field.size}>
          {inline ? (
            <OwnedScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tokens}
              contentContainerStyle={styles.inlineTokens}>
              {tokens}
              {input}
            </OwnedScrollView>
          ) : (
            <View style={[styles.tokens, styles.wrappedTokens]}>
              {tokens}
              {input}
            </View>
          )}
        </PowerSearchSizeContext.Provider>
      </ControlBox>
      {picker.element}
    </View>,
  );
}
