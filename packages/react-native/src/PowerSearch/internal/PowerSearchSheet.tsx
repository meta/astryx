// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/PowerSearch/internal/PowerSearchSheet.tsx
 * @input PowerSearch's resolved props (config, filters + onChange, label, placeholder, hasClear, isReadOnly, disabled,
 *   status, size, maxTokenLength, maxSearchResults, the raw save label, start icon, end content, result count) and the
 *   pointer handlers of useSearchPresentation
 * @output The sheet presentation (core `presentation="bottom-sheet"`, and the default `adaptive` on a compact touch
 *   screen), following core's PowerSearchBottomSheet: the whole field is one trigger showing display-only
 *   filter tokens; a tap opens one tall BottomSheet whose steps are Filters (rows "{field} {operator} **value**" with a
 *   trailing remove, Add filter at the top, Clear all pinned below, one centred Add filter when empty), Add filter (the
 *   fields under "General", a "Search filters" field from eight fields) and the value step (an Operator radio group when
 *   the field has several, then the value as choice rows or a text field, each in a muted section when there are two).
 * @position Drawn by PowerSearch. The flow edits a draft (as core): Done replays the recorded edits onto the field's
 *   latest filters, one onChange per edit; a dismissal with a changed draft asks before discarding. Clear all asks first
 *   and keeps read-only filters. Kept HIG divergences: the steps are pages pushed inside one sheet with Back
 *   (R15: one sheet at a time) instead of core's stacked sheets, so a dismissal of a later step steps back as core's
 *   reveals the sheet beneath; Cancel/Back and Done/Apply sit in the top toolbar (R18), so Clear all is the footer's only
 *   action and the value step has no footer; confirmations are action sheets read from their title (R21, R45).
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {HostInstance, PointerEvent, TextInputInstance} from 'react-native';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {Button} from '../../Button/Button';
import {EmptyState} from '../../EmptyState/EmptyState';
import {ControlBox} from '../../Field/internal/ControlBox';
import {formatMessage} from '../../i18n/strings';
import {Heading} from '../../Heading/Heading';
import {Icon} from '../../Icon/Icon';
import {IconButton} from '../../IconButton/IconButton';
import type {IconName} from '../../icons/registry';
import {
  composeLabel,
  noteActivation,
  setAccessibilityFocus,
  useAnnounceOnChange,
  useTargetAudit,
} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {useContainerInset} from '../../internal/containerInset';
import {List} from '../../List/List';
import {ListItem} from '../../List/ListItem';
import {spaceValue} from '../../Stack/Stack.styles';
import {useFormInteraction} from '../../internal/interaction';
import {
  FocusTarget,
  SheetChoiceRow,
  SheetConfirmation,
  SheetSearchField,
  SheetToolbar,
  useBlurOnListDrag,
  useStepFocus,
} from '../../internal/searchSheet';
import {useSearchSheetStyles} from '../../internal/searchSheet.styles';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useHitSlop} from '../../platform/hitTarget';
import {Pressable} from '../../platform/Pressable';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {useSelectorField} from '../../Selector/internal/field';
import {matchesQuery} from '../../Selector/internal/OptionList';
import {TextInput} from '../../TextInput/TextInput';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import type {
  PowerSearchConfig,
  PowerSearchField,
  PowerSearchFilter,
} from '../PowerSearch.contract';
import {usePowerSearchStyles} from '../PowerSearch.styles';
import {PowerSearchToken} from '../PowerSearchToken';
import {PowerSearchSizeContext} from './context';
import {
  defaultOperator,
  findField,
  findOperator,
  nearestEditableIndex,
  valueWords,
} from './filters';
import {applyEdits, sameFilters, type DraftEdit} from './draft';
import {carryInspect, withInspectRef} from '../../platform/inspect/registry';
import {screenReaderElementProps} from '../../internal/screenReaderElement';

const NOOP = () => undefined;
/** A private-use code point the row formats `labelValue` with, then splits on (core): never part of a label or value. */
const ROW_VALUE_SLOT = '\uE000';
/** As in core, the field list gets its "Search filters" field once the field count reaches eight. */
const FIELD_SEARCH_THRESHOLD = 8;

export interface PowerSearchSheetProps {
  readonly config: PowerSearchConfig;
  readonly filters: ReadonlyArray<PowerSearchFilter>;
  readonly onChange: (
    filters: PowerSearchFilter[],
    changeType: 'add' | 'edit' | 'remove',
    index: number,
  ) => void;
  readonly label: string;
  readonly isLabelHidden: boolean;
  readonly placeholder: string;
  readonly hasClear: boolean;
  readonly isReadOnly: boolean;
  readonly isDisabled: boolean;
  readonly disabledMessage?: string | undefined;
  readonly status?:
    {type: 'error' | 'warning' | 'success'; message?: string} | undefined;
  readonly statusVariant: 'attached' | 'detached' | 'tooltip';
  readonly maxTokenLength: number;
  readonly maxSearchResults: number;
  /** The caller's popoverSaveButtonLabel, unset when not passed (core: then Add filter while creating, Apply while editing). */
  readonly saveLabel?: string | undefined;
  readonly size?: 'sm' | 'md' | 'lg' | undefined;
  readonly startIcon?: IconName | undefined;
  readonly endContent?: React.ReactNode;
  readonly resultCount?: string | undefined;
  readonly id?: string | undefined;
  readonly isHidden?: boolean | undefined;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly pointerProps: {
    onPointerEnter: (event: PointerEvent) => void;
    onPointerMove: (event: PointerEvent) => void;
  };
}

type Page = 'filters' | 'add' | 'value';
interface Staged {
  readonly mode: 'add' | 'edit';
  /** The draft index being edited (edit mode). */
  readonly index: number;
  readonly field: string;
  readonly operator: string;
  readonly value: string;
}

export function PowerSearchSheet(
  props: PowerSearchSheetProps,
): React.JSX.Element {
  const {
    config,
    filters,
    onChange,
    label,
    isLabelHidden,
    placeholder,
    hasClear,
    isReadOnly,
    disabledMessage,
    status,
    statusVariant,
    maxTokenLength,
    maxSearchResults,
    saveLabel,
    size,
    startIcon,
    endContent,
    resultCount,
    id,
    isHidden,
    isOpen,
    onOpenChange,
    pointerProps,
  } = props;
  const styles = usePowerSearchStyles();
  const sheet = useSearchSheetStyles();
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
    isDisabled: props.isDisabled,
    disabledMessage,
    isHidden,
  });
  const {strings} = field;
  const isInteractive = !field.isDisabled && !isReadOnly;
  const childID = (part: string) =>
    id !== undefined ? `${id}-${part}` : undefined;

  // ---- the draft, its edit log and the page stack (reset in the render that opens the sheet) ----
  const [draft, setDraft] =
    React.useState<ReadonlyArray<PowerSearchFilter>>(filters);
  const [atOpen, setAtOpen] =
    React.useState<ReadonlyArray<PowerSearchFilter>>(filters);
  const [edits, setEdits] = React.useState<ReadonlyArray<DraftEdit>>([]);
  const [pages, setPages] = React.useState<ReadonlyArray<Page>>(['filters']);
  const [staged, setStaged] = React.useState<Staged | null>(null);
  const [fieldQuery, setFieldQuery] = React.useState('');
  const [confirmation, setConfirmation] = React.useState<
    'discard' | 'clear' | null
  >(null);
  const [message, setMessage] = React.useState<string | undefined>(undefined);
  const [wasOpen, setWasOpen] = React.useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setDraft(filters);
      setAtOpen(filters);
      setEdits([]);
      // As in core, a field with a filter, or a read-only one, opens on Filters; an empty interactive field opens
      // straight on Add filter.
      setPages(filters.length > 0 || !isInteractive ? ['filters'] : ['add']);
      setStaged(null);
      setFieldQuery('');
      setConfirmation(null);
      setMessage(undefined);
    }
  }
  const page = pages[pages.length - 1] ?? 'filters';
  const isDirectEntry = pages[0] === 'add';
  const isDirty = !sameFilters(atOpen, draft);

  const addFilterRef = React.useRef<HostInstance>(null);
  const clearAllRef = React.useRef<HostInstance>(null);
  const fieldSearchRef = React.useRef<TextInputInstance>(null);
  const valueInputRef = React.useRef<TextInputInstance>(null);
  /** Each editable row's own button and its trailing remove action, by draft index (focus targets). */
  const rowRefs = React.useRef(new Map<number, HostInstance>());
  const removeRefs = React.useRef(new Map<number, HostInstance>());
  const pendingFocus = React.useRef<
    (() => HostInstance | null | undefined) | null
  >(null);
  React.useEffect(() => {
    const target = pendingFocus.current;
    if (!target) {
      return;
    }
    pendingFocus.current = null;
    setAccessibilityFocus(target());
  });

  const close = React.useCallback(() => {
    setConfirmation(null);
    onOpenChange(false);
  }, [onOpenChange]);
  const requestCancel = () => (isDirty ? setConfirmation('discard') : close());
  /** Done: replay the draft's edits onto the field's latest filters, one onChange per edit, as core does. */
  const done = () => {
    if (isDirty && isInteractive) {
      form.markInteracted();
      applyEdits(filters, edits).forEach(call =>
        onChange(call.filters, call.changeType, call.index),
      );
    }
    close();
  };
  const back = () => {
    // Back from an edit returns focus to the row it came from (core); a pushed step's title takes it otherwise.
    if (page === 'value' && staged?.mode === 'edit' && pages.length === 2) {
      const at = staged.index;
      pendingFocus.current = () =>
        rowRefs.current.get(at) ?? addFilterRef.current;
    }
    setPages(current => (current.length > 1 ? current.slice(0, -1) : current));
  };
  // Back, Android back, the VoiceOver escape and a swipe attempt: a later step steps back (core: a dismissal reveals the
  // step beneath); the first step closes, asking first on a changed draft.
  const onDismiss = () => (pages.length > 1 ? back() : requestCancel());
  React.useEffect(() => {
    if (field.isDisabled && isOpen) {
      close();
    }
  }, [field.isDisabled, isOpen, close]);

  const record = (
    next: ReadonlyArray<PowerSearchFilter>,
    edit: DraftEdit,
    words: string | undefined,
  ) => {
    setDraft(next);
    setEdits(current => [...current, edit]);
    setMessage(words);
  };
  // The visible row reads the same message, split around the value so the value can be bold in the locale's order.
  const rowDisplay = (lead: string, value: string): RowWords => {
    if (value === '') {
      return {before: lead, value: '', after: ''};
    }
    const [before = '', after = ''] = formatMessage(strings.labelValue, {
      label: lead,
      value: ROW_VALUE_SLOT,
    }).split(ROW_VALUE_SLOT);
    return {before, value, after};
  };
  const rowWords = (filter: PowerSearchFilter) => {
    const filterField = findField(config, filter.field);
    const operator = filterField
      ? findOperator(filterField, filter.operator)
      : undefined;
    const lead = formatMessage(strings.fieldOperator, {
      field: filterField?.label ?? filter.field,
      operator: operator?.label ?? filter.operator,
    });
    return {lead, value: valueWords(operator, filter.value)};
  };
  // One reorderable message for the row's words, its name and its removal words (core `labelValue`).
  const spokenRow = (filter: PowerSearchFilter) => {
    const words = rowWords(filter);
    return words.value !== ''
      ? formatMessage(strings.labelValue, {
          label: words.lead,
          value: words.value,
        })
      : words.lead;
  };
  const remove = (index: number) => {
    const removed = draft[index];
    if (!removed || !isInteractive || removed.isReadOnly === true) {
      return;
    }
    const next = draft.filter((_, at) => at !== index);
    record(
      next,
      {type: 'remove', filter: removed},
      formatMessage(strings.tokenRemoved, {label: spokenRow(removed)}),
    );
    // As in core, focus moves to the nearest remaining editable row's remove action, else Add filter.
    pendingFocus.current = () => {
      const nearest = nearestEditableIndex(next, index);
      return nearest !== undefined
        ? (removeRefs.current.get(nearest) ?? addFilterRef.current)
        : addFilterRef.current;
    };
  };
  const confirmClear = () => {
    const kept = draft.filter(filter => filter.isReadOnly === true);
    const firstRemoved = draft.findIndex(filter => filter.isReadOnly !== true);
    if (firstRemoved >= 0) {
      record(
        kept,
        {
          type: 'clear',
          removed: draft.filter(filter => filter.isReadOnly !== true),
        },
        kept.length > 0
          ? strings.editableFiltersRemoved
          : strings.allFiltersRemoved,
      );
    }
    setConfirmation(null);
    pendingFocus.current = () => addFilterRef.current;
  };

  // ---- Add filter → value step ----
  const openFieldList = () => {
    setFieldQuery('');
    setPages(current => [...current, 'add']);
  };
  const startAdd = (chosen: PowerSearchField) => {
    const operator = defaultOperator(chosen);
    setStaged({
      mode: 'add',
      index: draft.length,
      field: chosen.key,
      operator: operator?.key ?? '',
      value: '',
    });
    setPages(current => [...current, 'value']);
  };
  const startEdit = (index: number) => {
    const filter = draft[index];
    if (!filter || !isInteractive || filter.isReadOnly === true) {
      return;
    }
    setStaged({
      mode: 'edit',
      index,
      field: filter.field,
      operator: filter.operator,
      value: filter.value.value,
    });
    setPages(current => [...current, 'value']);
  };
  const stagedField = staged ? findField(config, staged.field) : undefined;
  const stagedOperator =
    stagedField && staged
      ? (findOperator(stagedField, staged.operator) ??
        defaultOperator(stagedField))
      : undefined;
  const stagedType = stagedOperator?.value.type ?? 'string';
  const chooseOperator = (key: string) => {
    if (!staged || !stagedField) {
      return;
    }
    const next = findOperator(stagedField, key);
    // As in core, a staged value survives an operator change only when the new operator reads the same value type.
    setStaged({
      ...staged,
      operator: key,
      value: next && next.value.type !== stagedType ? '' : staged.value,
    });
  };
  const isComplete =
    staged !== null &&
    stagedOperator !== undefined &&
    staged.value.trim() !== '';
  const confirm = () => {
    if (!staged || !stagedOperator || !isComplete) {
      return;
    }
    const filter: PowerSearchFilter = {
      field: staged.field,
      operator: stagedOperator.key,
      value: {type: stagedType, value: staged.value},
    };
    // A value-step commit announces nothing (core): focus moves to Add filter or the row, which says where the person is.
    if (staged.mode === 'add') {
      record([...draft, filter], {type: 'add', filter}, undefined);
      // A creation closes Add filter and the value step together and shows Filters, focus on Add filter, as in core.
      setPages(['filters']);
      pendingFocus.current = () => addFilterRef.current;
    } else {
      const from = draft[staged.index];
      if (from) {
        record(
          draft.map((current, index) =>
            index === staged.index ? filter : current,
          ),
          {type: 'edit', from, to: filter},
          undefined,
        );
      }
      setPages(['filters']);
      const at = staged.index;
      pendingFocus.current = () =>
        rowRefs.current.get(at) ?? addFilterRef.current;
    }
    setStaged(null);
  };

  // ---- Add filter page: the fields, searchable from eight ----
  const typed = fieldQuery.trim();
  const hasFieldSearch = config.fields.length >= FIELD_SEARCH_THRESHOLD;
  const fields = config.fields
    .filter(candidate => matchesQuery(candidate.label, typed, strings.locale))
    .slice(
      0,
      typed === '' ? config.fields.length : Math.max(0, maxSearchResults),
    );
  useAnnounceOnChange(isOpen ? message : undefined);
  // The caller's result count follows the applied filters, which change on Done; its change is said as the popover says it.
  useAnnounceOnChange(resultCount);
  const titleRef = React.useRef<HostInstance>(null);
  useStepFocus(
    titleRef,
    `${pages.join('/')}:${staged?.field ?? ''}`,
    pages.length === 1,
  );
  const listDrag = useBlurOnListDrag(() => [
    fieldSearchRef.current,
    valueInputRef.current,
  ]);

  // ---- the trigger: the whole field, display-only tokens ----
  const triggerRef = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(triggerRef);
  useTargetAudit(triggerRef, {
    component: 'PowerSearch',
    part: 'trigger',
    ...(hitSlop ? {hitSlop} : null),
  });
  const open = () => {
    if (field.isDisabled) {
      return;
    }
    noteActivation(triggerRef.current);
    onOpenChange(true);
  };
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
        {...(id !== undefined ? {id: `${id}-token-${index}`} : null)}
      />
    );
  });
  const base = baseTargetProps(
    carryInspect(props, {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    }),
  );
  // As in core, the trigger's name is the field label followed by its visible text (the placeholder, or the tokens' words).
  const shown =
    filters.length > 0
      ? filters.map(filter =>
          composeLabel(strings, [
            rowWords(filter).lead,
            rowWords(filter).value,
          ]),
        )
      : [placeholder];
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
      {endContent}
    </>
  );

  // ---- the pages ----
  const editableInDraft = draft.some(filter => filter.isReadOnly !== true);
  const isClearShown = hasClear && isInteractive && editableInDraft;
  const confirmLabel =
    saveLabel ?? (staged?.mode === 'edit' ? strings.apply : strings.addFilter);
  const valueTitle = stagedField
    ? stagedField.operators.length > 1 || !stagedOperator?.label
      ? stagedField.label
      : formatMessage(strings.fieldOperator, {
          field: stagedField.label,
          operator: stagedOperator.label,
        })
    : '';

  let header: React.ReactNode;
  let body: React.ReactNode;
  let footer: React.ReactNode = null;
  if (page === 'filters') {
    header = (
      <>
        <SheetToolbar
          title={strings.filters}
          isTitleAccessible={false}
          leading={{
            kind: 'cancel',
            onPress: requestCancel,
            testID: childID('cancel'),
          }}
          // Core shows Done while there is a filter or a change to apply.
          trailing={
            draft.length > 0 || isDirty
              ? {label: strings.done, onPress: done, testID: childID('done')}
              : null
          }
          testID={childID('sheet')}
        />
        {isInteractive && draft.length > 0 ? (
          <View style={sheet.headerRow}>
            <FocusTarget nodeRef={addFilterRef}>
              <IconButton
                label={strings.addFilter}
                icon="plus"
                variant="secondary"
                size="md"
                onClick={openFieldList}
                {...(id !== undefined ? {id: `${id}-add-filter`} : null)}
              />
            </FocusTarget>
          </View>
        ) : null}
      </>
    );
    body =
      draft.length === 0 ? (
        <View style={sheet.emptyState}>
          <EmptyState
            icon="funnel"
            title={
              isDirty ? strings.noFiltersInDraft : strings.noFiltersApplied
            }
            description={strings.noFiltersDescription}
            headingLevel={4}
            {...(isInteractive
              ? {
                  actions: (
                    <FocusTarget nodeRef={addFilterRef}>
                      <Button
                        label={strings.addFilter}
                        icon="plus"
                        variant="primary"
                        size="lg"
                        onClick={openFieldList}
                        {...(id !== undefined
                          ? {id: `${id}-add-filter`}
                          : null)}
                      />
                    </FocusTarget>
                  ),
                }
              : null)}
          />
        </View>
      ) : (
        <FilterRows>
          {draft.map((filter, index) => {
            const words = rowWords(filter);
            const filterField = findField(config, filter.field);
            const isEditable = isInteractive && filter.isReadOnly !== true;
            return (
              <FilterRow
                key={`${filter.field}-${filter.operator}-${index}`}
                words={rowDisplay(words.lead, words.value)}
                spoken={spokenRow(filter)}
                {...(isEditable
                  ? {
                      onPress: () => startEdit(index),
                      onRemove: () => remove(index),
                    }
                  : null)}
                removeLabel={formatMessage(strings.removeFieldFilter, {
                  field: filterField?.label ?? filter.field,
                })}
                rowRef={node => {
                  if (node) {
                    rowRefs.current.set(index, node);
                  } else {
                    rowRefs.current.delete(index);
                  }
                }}
                removeRef={node => {
                  if (node) {
                    removeRefs.current.set(index, node);
                  } else {
                    removeRefs.current.delete(index);
                  }
                }}
                isFirst={index === 0}
                testID={childID(`row-${index}`)}
              />
            );
          })}
        </FilterRows>
      );
    footer = isClearShown ? (
      <View style={sheet.footerAction}>
        <FocusTarget nodeRef={clearAllRef}>
          <Button
            label={strings.clearAll}
            variant="secondary"
            size="lg"
            width="fill"
            onClick={() => setConfirmation('clear')}
            {...(id !== undefined ? {id: `${id}-clear-all`} : null)}
          />
        </FocusTarget>
      </View>
    ) : null;
  } else if (page === 'add') {
    header = (
      <>
        <SheetToolbar
          title={strings.addFilter}
          isTitleAccessible={!isDirectEntry}
          titleRef={titleRef}
          leading={
            isDirectEntry
              ? {
                  kind: 'cancel',
                  onPress: requestCancel,
                  testID: childID('cancel'),
                }
              : {kind: 'back', onPress: back, testID: childID('back')}
          }
          trailing={
            isDirectEntry
              ? {label: strings.done, onPress: done, testID: childID('done')}
              : null
          }
          testID={childID('step')}
        />
        {hasFieldSearch ? (
          <SheetSearchField
            label={strings.searchFilters}
            placeholder={strings.searchFiltersPlaceholder}
            query={fieldQuery}
            onQuery={setFieldQuery}
            inputRef={fieldSearchRef}
            testID={childID('field-search')}
          />
        ) : null}
      </>
    );
    body =
      typed !== '' && fields.length === 0 ? (
        <View style={sheet.emptyState}>
          <EmptyState
            icon="search"
            title={strings.noMatchingFilters}
            description={strings.tryDifferentSearch}
            isCompact
            headingLevel={4}
          />
        </View>
      ) : (
        // The portable config has no `group`, so every field is ungrouped: core lists them under "General".
        <List
          hasDividers
          density="spacious"
          edge="bleed"
          header={<Heading level={4}>{strings.ungroupedFields}</Heading>}>
          {fields.map(candidate => (
            <ListItem
              key={candidate.key}
              label={candidate.label}
              endContent={<FieldChevron />}
              onClick={() => startAdd(candidate)}
              {...(id !== undefined
                ? {id: `${id}-field-${candidate.key}`}
                : null)}
            />
          ))}
        </List>
      );
  } else {
    const operatorGroup =
      stagedField && stagedField.operators.length > 1 ? (
        // Core's operator RadioList hides its label: the group is named, and the rows say the field and operator.
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={strings.operator}>
          {stagedField.operators.map(candidate => (
            <SheetChoiceRow
              key={candidate.key}
              component="PowerSearch"
              role="radio"
              frame="choice"
              label={formatMessage(strings.fieldOperator, {
                field: stagedField.label,
                operator: candidate.label,
              })}
              isChecked={candidate.key === stagedOperator?.key}
              onClick={() => chooseOperator(candidate.key)}
              testID={childID(`operator-${candidate.key}`)}
            />
          ))}
        </View>
      ) : null;
    const valueEditor =
      stagedType === 'enum' ? (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={stagedField?.label ?? strings.value}>
          {(stagedOperator?.value.values ?? []).map(option => (
            <SheetChoiceRow
              key={option.value}
              component="PowerSearch"
              role="radio"
              frame="choice"
              label={option.label}
              isChecked={option.value === staged?.value}
              onClick={() =>
                staged ? setStaged({...staged, value: option.value}) : undefined
              }
              testID={childID(`value-${option.value}`)}
            />
          ))}
        </View>
      ) : (
        // Core: a hidden "Value" label, the "Enter value…" placeholder, and no Enter action (the toolbar commits).
        <TextInput
          label={strings.value}
          isLabelHidden
          placeholder={strings.enterValuePlaceholder}
          value={staged?.value ?? ''}
          onChange={next =>
            staged ? setStaged({...staged, value: next}) : undefined
          }
          {...(id !== undefined ? {id: `${id}-value`} : null)}
        />
      );
    header = (
      <SheetToolbar
        title={valueTitle}
        isTitleAccessible
        titleRef={titleRef}
        leading={{kind: 'back', onPress: back, testID: childID('back')}}
        trailing={{
          label: confirmLabel,
          onPress: confirm,
          isDisabled: !isComplete,
          testID: childID('confirm'),
        }}
        testID={childID('step')}
      />
    );
    body = operatorGroup ? (
      <View style={sheet.stepBody}>
        <View style={sheet.controlSection}>{operatorGroup}</View>
        <View style={sheet.controlSection}>{valueEditor}</View>
      </View>
    ) : (
      valueEditor
    );
  }

  return (
    <View {...pointerProps}>
      {field.wrap(
        <ControlBox
          component="PowerSearch"
          size={field.size}
          isGrouped={field.group !== null}
          isFocused={isOpen}
          isDisabled={field.isDisabled}
          isLoading={false}
          status={field.status}
          statusVariant={field.statusVariant}
          startIcon={startIcon}
          disabledMessage={disabledMessage}
          onBoxTap={open}
          end={end}>
          <Pressable
            {...base}
            ref={withInspectRef(base, triggerRef)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={composeLabel(strings, [
              field.a11y.accessibilityLabel,
              ...shown,
            ])}
            {...(field.a11y.accessibilityHint !== undefined
              ? {accessibilityHint: field.a11y.accessibilityHint}
              : null)}
            accessibilityState={{disabled: field.isDisabled, expanded: isOpen}}
            // A disabled trigger takes no touch, so the box's long press shows the disabled reason.
            disabled={field.isDisabled}
            hitSlop={hitSlop}
            onPress={open}
            // A long press is not a tap: it opens nothing on release (HIG; Pressable fires onPress after a hold otherwise).
            // a11y-alternative: not an affordance — the hold is swallowed; the tap (onPress) opens the sheet.
            onLongPress={NOOP}
            style={[styles.trigger, base.style]}>
            <PowerSearchSizeContext.Provider value={field.size}>
              {filters.length === 0 ? (
                <Text
                  style={[
                    styles.triggerPlaceholder,
                    field.isDisabled && styles.triggerPlaceholderDisabled,
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  {...textRamp('body')}>
                  {placeholder}
                </Text>
              ) : (
                <View
                  style={styles.triggerTokens}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants">
                  {tokens}
                </View>
              )}
            </PowerSearchSizeContext.Provider>
          </Pressable>
        </ControlBox>,
      )}
      <BottomSheet
        isOpen={isOpen && !field.isDisabled}
        onOpenChange={next => (next ? undefined : onDismiss())}
        // The sheet keeps its root page's name; a pushed step's title is its own heading (read once, where focus moves).
        label={isDirectEntry ? strings.addFilter : strings.filters}
        purpose={isDirty || pages.length > 1 ? 'form' : 'info'}
        onDismissAttempt={onDismiss}
        height="tall"
        header={header}
        footer={footer}
        {...(id !== undefined ? {id: `${id}-sheet`} : null)}>
        <View {...listDrag}>
          <PowerSearchSizeContext.Provider value={field.size}>
            {body}
          </PowerSearchSizeContext.Provider>
        </View>
        <SheetConfirmation
          isOpen={isOpen && confirmation === 'discard'}
          title={strings.discardChangesTitle}
          description={strings.unappliedFilterChanges}
          actionLabel={strings.discardChangesAction}
          cancelLabel={strings.keepEditingAction}
          onAction={close}
          onCancel={() => {
            setConfirmation(null);
            // Keep editing returns to the sheet's first control: Add filter, else the sheet, as in core.
            pendingFocus.current = () => addFilterRef.current;
          }}
          id={childID('discard')}
        />
        <SheetConfirmation
          isOpen={isOpen && confirmation === 'clear'}
          title={strings.clearAllFiltersTitle}
          description={strings.clearAllFiltersDescription}
          actionLabel={strings.clearFilters}
          cancelLabel={strings.keepFilters}
          onAction={confirmClear}
          onCancel={() => {
            setConfirmation(null);
            pendingFocus.current = () => clearAllRef.current;
          }}
          id={childID('clear')}
        />
      </BottomSheet>
    </View>
  );
}

interface RowWords {
  readonly before: string;
  readonly value: string;
  readonly after: string;
}

interface FilterRowProps {
  readonly words: RowWords;
  readonly spoken: string;
  /** Opens the value step; absent for a read-only filter, which is a plain row with no remove action. */
  readonly onPress?: () => void;
  readonly onRemove?: () => void;
  readonly removeLabel: string;
  /** The row's own button (focus after an edit or Back) and its remove action (focus after a removal). */
  readonly rowRef: (node: HostInstance | null) => void;
  readonly removeRef: (node: HostInstance | null) => void;
  /** The first row draws no divider above itself (core List `hasDividers`). */
  readonly isFirst: boolean;
  readonly testID?: string | undefined;
}

/** Core's Filters list (`List hasDividers density="spacious" edge="bleed"`): rows run to the sheet's edges. */
function FilterRows({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  const inset = useContainerInset();
  const bleed = inset === null ? 0 : spaceValue(a, inset);
  return (
    <BleedContext.Provider value={bleed}>
      <View style={{marginHorizontal: -bleed}}>{children}</View>
    </BleedContext.Provider>
  );
}
const BleedContext = React.createContext(0);

function FieldChevron(): React.JSX.Element {
  const sheet = useSearchSheetStyles();
  return (
    <SurroundingText color={sheet.rowChevron.color}>
      <SlotSizeContext.Provider value="sm">
        <Icon icon="chevronRight" />
      </SlotSizeContext.Provider>
    </SurroundingText>
  );
}

/** A Filters row, as core's: `labelValue`, "{field} {operator}" then the value in bold; a row button with a trailing remove action. */
function FilterRow({
  words: row,
  spoken,
  onPress,
  onRemove,
  removeLabel,
  rowRef,
  removeRef,
  isFirst,
  testID,
}: FilterRowProps): React.JSX.Element {
  const sheet = useSearchSheetStyles();
  const feedback = usePressFeedback(0);
  const bleed = React.useContext(BleedContext);
  const frame = [
    sheet.filterRow,
    {paddingHorizontal: bleed},
    !isFirst && sheet.filterRowDivided,
  ];
  const words = (
    <Text style={sheet.rowLabel} {...textRamp('body')}>
      {row.before}
      {row.value !== '' ? (
        <Text style={sheet.rowValue}>{row.value}</Text>
      ) : null}
      {row.after}
    </Text>
  );
  if (!onPress) {
    return (
      <View
        style={frame}
        {...screenReaderElementProps()}
        accessibilityLabel={spoken}
        {...(testID !== undefined ? {testID} : null)}>
        {words}
      </View>
    );
  }
  return (
    <View style={frame}>
      <Pressable
        ref={rowRef}
        accessible
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={onPress}
        android_ripple={feedback.androidRipple}
        style={sheet.filterRowButton}
        {...(testID !== undefined ? {testID} : null)}>
        {state => (
          <>
            {words}
            {feedback.overlay(state)}
          </>
        )}
      </Pressable>
      {onRemove ? (
        <FocusTarget nodeRef={removeRef}>
          <IconButton
            label={removeLabel}
            icon="close"
            variant="ghost"
            size="md"
            onClick={onRemove}
            {...(testID !== undefined ? {id: `${testID}-remove`} : null)}
          />
        </FocusTarget>
      ) : null}
    </View>
  );
}
