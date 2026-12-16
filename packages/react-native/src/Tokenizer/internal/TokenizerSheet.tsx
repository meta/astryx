// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Tokenizer/internal/TokenizerSheet.tsx
 * @input Tokenizer's props (label, source, value + onChange, maxEntries, hasCreate, search timing, size, status, end
 *   content, …) and the pointer handlers of useSearchPresentation
 * @output The sheet presentation (core `presentation="bottom-sheet"`, and the default `adaptive` on a compact touch
 *   screen), following core main d34fe915 TokenizerBottomSheet: the field keeps the inline field's box and shows the
 *   selected tokens wrapping (display-only), with endContent at its end; a tap opens one tall BottomSheet: the bordered
 *   search field fixed above the list, the checkbox rows (stable order while open), a Create row with a trailing Add,
 *   named busy feedback, the compact no-results empty state, and a footer pinned in every state with a confirmed Clear
 *   all. The sheet edits a draft that Save commits.
 * @position Drawn by Tokenizer. Semantics are core's: onChange fires once, on Save, naming the last net edit
 *   (internal/sheetDraft); a clean dismissal closes; a swipe, scrim tap, Cancel, Android back or VoiceOver escape on a
 *   changed draft asks first (SheetConfirmation, through BottomSheet's form purpose and onDismissAttempt). Kept HIG
 *   divergences: Cancel and Save sit in the sheet's top toolbar (R18), so the footer holds Clear all alone; the sheet
 *   name is its toolbar title; the confirmations are action sheets whose reading order starts at the title (R21, R45).
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {HostInstance, PointerEvent, TextInputInstance} from 'react-native';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {Button} from '../../Button/Button';
import {EmptyState} from '../../EmptyState/EmptyState';
import {ControlBox} from '../../Field/internal/ControlBox';
import {fieldAccessibility} from '../../Field/internal/fieldA11y';
import {FieldShell} from '../../Field/internal/FieldShell';
import {
  formatCountMessage,
  formatMessage,
  useStrings,
} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {
  composeLabel,
  noteActivation,
  setAccessibilityFocus,
  useAnnounceOnChange,
  useBusyAnnouncement,
  useTargetAudit,
} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {useFormOptionality} from '../../internal/formLayout';
import {useFormInteraction} from '../../internal/interaction';
import {
  FocusTarget,
  SheetChoiceRow,
  SheetConfirmation,
  SheetSearchField,
  SheetToolbar,
  searchFieldLabel,
  useBlurOnListDrag,
} from '../../internal/searchSheet';
import {useSearchSheetStyles} from '../../internal/searchSheet.styles';
import {useHitSlop} from '../../platform/hitTarget';
import {Pressable} from '../../platform/Pressable';
import {usePanelAnnouncement} from '../../Selector/internal/announce';
import {Spinner} from '../../Spinner/Spinner';
import {textRamp} from '../../theme/typography';
import {Token} from '../../Token/Token';
import type {TokenizerCoreProps, TokenizerItem} from '../Tokenizer.contract';
import {useTokenizerStyles} from '../Tokenizer.styles';
import {
  hasSameSelection,
  nameSheetDraftChange,
  type SheetDraftChange,
} from './sheetDraft';
import {useTokenizerSearch} from './useTokenizerSearch';
import {carryInspect, withInspectRef} from '../../platform/inspect/registry';
import {activateTapProps} from '../../internal/accessibility/activateTap';

const NOOP = () => undefined;

/** The props core names as having no surface in the sheet presentation (core warns once in development). */
const INERT_IN_SHEET = [
  'hasClear',
  'hasEntriesOnFocus',
  'menuWidth',
  'tokenOverflowBehavior',
  'hasAutoFocus',
] as const;
const warned = new Set<string>();

export interface TokenizerSheetProps {
  readonly props: TokenizerCoreProps & {
    readonly id?: string | undefined;
    readonly isHidden?: boolean | undefined;
  };
  readonly defaults: {
    readonly emptySearchText: string;
    readonly maxMenuItems: number;
    readonly minQueryLength: number;
    readonly debounceMs: number;
  };
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly pointerProps: {
    onPointerEnter: (event: PointerEvent) => void;
    onPointerMove: (event: PointerEvent) => void;
  };
}

type Confirmation = 'discard' | 'clear' | null;

export function TokenizerSheet({
  props,
  defaults,
  isOpen,
  onOpenChange,
  pointerProps,
}: TokenizerSheetProps): React.JSX.Element {
  const {
    label,
    searchSource,
    value,
    onChange,
    placeholder,
    maxEntries,
    isDisabled = false,
    disabledMessage,
    status,
    statusVariant = 'attached',
    isLabelHidden = false,
    description,
    isRequired = false,
    isOptional = false,
    labelTooltip,
    size = 'md',
    hasCreate = false,
    onChangeQuery,
    startIcon,
    endContent,
    id,
    isHidden,
  } = props;
  const maxMenuItems = props.maxMenuItems ?? defaults.maxMenuItems;
  const minQueryLength = props.minQueryLength ?? defaults.minQueryLength;
  const debounceMs = props.debounceMs ?? defaults.debounceMs;
  const emptyWords = props.emptySearchText ?? defaults.emptySearchText;
  const s = useTokenizerStyles();
  const sheet = useSearchSheetStyles();
  const strings = useStrings();
  const form = useFormInteraction();
  const childID = (part: string) =>
    id !== undefined ? `${id}-${part}` : undefined;

  // Core warns once, in development, for the inline combobox's props that have no surface here.
  const inert = INERT_IN_SHEET.filter(name => {
    const given = props[name];
    return given !== undefined && given !== false && given !== 'none';
  });
  const inertKey = inert.join(',');
  React.useEffect(
    () => {
      if (inertKey === '' || !__DEV__ || warned.has(inertKey)) {
        return;
      }
      warned.add(inertKey);
      console.warn(
        `Tokenizer: \`${inert.join('`, `')}\` ${inert.length === 1 ? 'has' : 'have'} no surface in the bottom-sheet presentation and ${inert.length === 1 ? 'is' : 'are'} not rendered there. Pass \`presentation="popover"\` to keep the inline field on every device.`,
      );
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the joined names, as core
    [inertKey],
  );

  // ---- the draft one open sheet edits (reset in the render that opens it, so the first frame is already the new one) ----
  const [valueAtOpen, setValueAtOpen] =
    React.useState<ReadonlyArray<TokenizerItem>>(value);
  const [draft, setDraft] = React.useState<ReadonlyArray<TokenizerItem>>(value);
  const [last, setLast] = React.useState<SheetDraftChange | null>(null);
  const [query, setQuery] = React.useState('');
  const [confirmation, setConfirmation] = React.useState<Confirmation>(null);
  const [message, setMessage] = React.useState<string | undefined>(undefined);
  const [wasOpen, setWasOpen] = React.useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setValueAtOpen(value);
      setDraft(value);
      setLast(null);
      setConfirmation(null);
      setMessage(undefined);
    }
  }
  const isDirty = !hasSameSelection(valueAtOpen, draft);
  const isAtMax = maxEntries !== undefined && draft.length >= maxEntries;
  const isOverMax = maxEntries !== undefined && draft.length > maxEntries;

  const searchRef = React.useRef<TextInputInstance>(null);
  const clearAllRef = React.useRef<HostInstance>(null);
  const triggerRef = React.useRef<HostInstance>(null);

  /** A close the person makes clears the query, so the next open lists the bootstrap set, as in core. */
  const closeByPerson = React.useCallback(() => {
    setConfirmation(null);
    onOpenChange(false);
    if (query !== '') {
      setQuery('');
      onChangeQuery?.('');
    }
  }, [onOpenChange, onChangeQuery, query]);
  const requestDismiss = () =>
    isDirty ? setConfirmation('discard') : closeByPerson();
  const save = () => {
    if (isOverMax) {
      return;
    }
    const change = isDirty
      ? nameSheetDraftChange(valueAtOpen, draft, last)
      : null;
    if (change && !isDisabled) {
      form.markInteracted();
      onChange([...draft], change);
    }
    closeByPerson();
  };
  // A field that turns disabled with its sheet open closes it; nothing is committed and the query stays, as in core.
  React.useEffect(() => {
    if (isDisabled && isOpen) {
      setConfirmation(null);
      onOpenChange(false);
    }
  }, [isDisabled, isOpen, onOpenChange]);

  const changeQuery = (next: string) => {
    setQuery(next);
    onChangeQuery?.(next);
  };
  const edit = (
    next: ReadonlyArray<TokenizerItem>,
    change: SheetDraftChange,
    words: string,
  ) => {
    setDraft(next);
    setLast(change);
    setMessage(words);
  };
  const toggle = (item: TokenizerItem) => {
    const isSelected = draft.some(entry => entry.id === item.id);
    if (isSelected) {
      edit(
        draft.filter(entry => entry.id !== item.id),
        {item, type: 'remove'},
        formatMessage(strings.tokenRemoved, {label: item.label}),
      );
    } else if (!isAtMax) {
      edit(
        [...draft, item],
        {item, type: 'add'},
        formatMessage(strings.tokenAdded, {label: item.label}),
      );
    }
  };

  // ---- search: the bootstrap set on an empty query (whatever hasEntriesOnFocus says, as core's sheet), else matches ----
  const trimmed = query.trim();
  const isBelowMinQuery = trimmed !== '' && trimmed.length < minQueryLength;
  const search = useTokenizerSearch({
    source: searchSource,
    query,
    isActive: isOpen,
    debounceMs,
    minQueryLength,
    hasEntriesOnFocus: true,
    keepsPrevious: true,
  });
  // A query is answered when the hook holds this query's final rows; an empty query with no bootstrap answers nothing.
  const searches =
    trimmed === '' ? searchSource.bootstrap !== undefined : !isBelowMinQuery;
  const isPending =
    isOpen && searches && !(search.query === query && search.isFinal);
  // While the next answer is pending, the previous search's rows stay listed under the busy row (core).
  const results = React.useMemo(
    () =>
      (!isBelowMinQuery && (search.query === query || isPending)
        ? (search.rows ?? [])
        : []
      ).slice(0, Math.max(0, maxMenuItems)),
    [
      search.query,
      search.rows,
      query,
      isBelowMinQuery,
      isPending,
      maxMenuItems,
    ],
  );
  const lowered = trimmed.toLocaleLowerCase(strings.locale);
  const matches = (item: TokenizerItem) =>
    lowered === '' ||
    item.label.toLocaleLowerCase(strings.locale).includes(lowered);
  // Rows keep their place while the sheet is open: the items selected at open (in value order), then draft-selected
  // items the results do not carry, then the results, in core's order.
  const rows = React.useMemo<ReadonlyArray<TokenizerItem>>(
    () => {
      const leading = valueAtOpen.filter(matches);
      const leadingIDs = new Set(leading.map(item => item.id));
      const resultIDs = new Set(results.map(item => item.id));
      const carried = draft.filter(
        item =>
          !leadingIDs.has(item.id) && !resultIDs.has(item.id) && matches(item),
      );
      return [
        ...leading,
        ...carried,
        ...results.filter(item => !leadingIDs.has(item.id)),
      ];
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- `matches` stands for lowered and the locale
    [valueAtOpen, draft, results, lowered, strings.locale],
  );
  const offersCreate =
    hasCreate &&
    trimmed !== '' &&
    !isAtMax &&
    !isPending &&
    !draft.some(
      item =>
        item.id === trimmed ||
        item.label.toLocaleLowerCase(strings.locale) === lowered,
    ) &&
    !results.some(
      item => item.label.toLocaleLowerCase(strings.locale) === lowered,
    );
  const isSettledEmpty =
    !isPending &&
    !isBelowMinQuery &&
    trimmed !== '' &&
    rows.length === 0 &&
    !offersCreate;
  // Each search's outcome is said once: the count, or the empty state's title and description (core reads both). A
  // confirmation opening and closing over the sheet changes neither, so it says nothing again.
  usePanelAnnouncement(strings, {
    isOpen,
    query: !isPending && !isBelowMinQuery ? query : '',
    matchCount: rows.length + (offersCreate ? 1 : 0),
    hasOptions: true,
    emptySearchWords:
      emptyWords !== ''
        ? composeLabel(strings, [emptyWords, strings.tryDifferentSearch])
        : '',
  });
  // The busy row is not a live region; each busy start is announced once, a frame later (core).
  useBusyAnnouncement(isOpen && isPending, strings.searchLoading);
  useAnnounceOnChange(isOpen ? message : undefined);
  const create = () => {
    const item = {id: trimmed, label: trimmed};
    edit(
      [...draft, item],
      {item, type: 'create'},
      formatMessage(strings.tokenAdded, {label: trimmed}),
    );
    changeQuery('');
    // The row this control sat on is gone with the query; the search field is where the next value starts, as in core.
    searchRef.current?.focus();
  };
  const listDrag = useBlurOnListDrag(() => [searchRef.current]);

  // ---- Clear all: confirmed, then focus stays on Clear all (now unavailable) and the clear is announced, as in core ----
  const closeClear = (confirmed: boolean) => {
    if (confirmed) {
      const lastItem = draft[draft.length - 1];
      if (lastItem !== undefined) {
        setDraft([]);
        setLast({item: lastItem, type: 'remove'});
      }
      setMessage(strings.allItemsRemoved);
    }
    setConfirmation(null);
    setAccessibilityFocus(clearAllRef.current);
  };

  // ---- the field: the inline field's box with the trigger, the display-only tokens, and endContent at its end ----
  const hitSlop = useHitSlop(triggerRef);
  useTargetAudit(triggerRef, {
    component: 'Tokenizer',
    part: 'trigger',
    ...(hitSlop ? {hitSlop} : null),
  });
  const optionality = useFormOptionality(isRequired, isOptional);
  const a11y = fieldAccessibility(strings, {
    label,
    isRequired: optionality.isRequired,
    status,
    description,
    disabledMessage,
    isDisabled,
  });
  // Core describes the trigger with the selected count and the token labels. Here they are the trigger's value, read
  // right after its name (in the hint, after a pause, the field read as just its name: QA-11); the hint keeps the
  // field's description, status and disabled reason.
  const tokenWords =
    value.length > 0
      ? [
          formatMessage(strings.selectedCount, {
            count: formatNumber(strings, value.length),
          }),
          ...value.map(item => item.label),
        ]
      : [];
  const hint = a11y.accessibilityHint ?? '';
  const open = () => {
    if (isDisabled) {
      return;
    }
    noteActivation(triggerRef.current);
    onOpenChange(true);
  };
  const base = baseTargetProps(
    carryInspect(props, {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    }),
  );

  const header = (
    <>
      <SheetToolbar
        title={label}
        isTitleAccessible={false}
        leading={{
          kind: 'cancel',
          onPress: requestDismiss,
          testID: childID('cancel'),
        }}
        trailing={{
          label: strings.save,
          onPress: save,
          isDisabled: isOverMax,
          // Over the limit Save waits and says why (core's tooltip; on touch the words are its hint, R9).
          ...(isOverMax && maxEntries !== undefined
            ? {
                tooltip: formatCountMessage(
                  strings,
                  strings.selectionLimit,
                  maxEntries,
                  strings.selectionLimitOne,
                  {count: formatNumber(strings, maxEntries)},
                ),
              }
            : null),
          testID: childID('save'),
        }}
        testID={childID('sheet')}
      />
      <SheetSearchField
        label={searchFieldLabel(strings, label)}
        placeholder={strings.searchPlaceholder}
        query={query}
        onQuery={changeQuery}
        inputRef={searchRef}
        testID={childID('search')}
      />
    </>
  );
  const footer = (
    <View style={sheet.footerAction}>
      <FocusTarget nodeRef={clearAllRef}>
        <Button
          label={strings.clearAll}
          variant="secondary"
          size="lg"
          width="fill"
          isDisabled={draft.length === 0}
          // The reason the action waits (core's tooltip) is its accessibility hint on touch (R9).
          {...(draft.length === 0 ? {tooltip: strings.nothingSelected} : null)}
          onClick={() => setConfirmation('clear')}
          {...(id !== undefined ? {id: `${id}-clear-all`} : null)}
        />
      </FocusTarget>
    </View>
  );

  return (
    <View {...pointerProps}>
      <FieldShell
        label={label}
        isLabelHidden={isLabelHidden}
        isDisabled={isDisabled}
        isOptional={isOptional}
        isRequired={isRequired}
        labelTooltip={labelTooltip}
        description={description}
        exposure="control"
        status={status}
        statusVariant={statusVariant}
        overlapSize={size}
        rootProps={baseTargetProps({
          ...(isHidden !== undefined ? {isHidden} : null),
        })}>
        <ControlBox
          component="Tokenizer"
          size={size}
          isGrouped={false}
          isFocused={isOpen}
          isDisabled={isDisabled}
          isLoading={false}
          status={status}
          statusVariant={statusVariant}
          startIcon={startIcon}
          disabledMessage={disabledMessage}
          onBoxTap={open}
          end={endContent}>
          <Pressable
            {...base}
            ref={withInspectRef(base, triggerRef)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={a11y.accessibilityLabel}
            {...(tokenWords.length > 0
              ? {accessibilityValue: {text: composeLabel(strings, tokenWords)}}
              : null)}
            {...(hint !== '' ? {accessibilityHint: hint} : null)}
            accessibilityState={{disabled: isDisabled, expanded: isOpen}}
            // A disabled trigger takes no touch, so the box's long press shows the disabled reason.
            disabled={isDisabled}
            hitSlop={hitSlop}
            onPress={open}
            // A long press is not a tap: it opens nothing on release (HIG; Pressable fires onPress after a hold otherwise).
            onLongPress={NOOP}
            style={[s.trigger, base.style]}>
            <View
              style={s.flow}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants">
              {value.length === 0 && placeholder !== undefined ? (
                <Text
                  style={[s.placeholder, isDisabled && s.placeholderDisabled]}
                  numberOfLines={1}
                  {...textRamp('body')}>
                  {placeholder}
                </Text>
              ) : null}
              {value.map(item => (
                <View key={item.id} style={s.tokenCell}>
                  <Token
                    label={item.label}
                    size={size}
                    isDisabled={isDisabled}
                  />
                </View>
              ))}
            </View>
          </Pressable>
        </ControlBox>
      </FieldShell>
      <BottomSheet
        isOpen={isOpen && !isDisabled}
        onOpenChange={next => (next ? undefined : requestDismiss())}
        label={label}
        purpose={isDirty ? 'form' : 'info'}
        onDismissAttempt={() => setConfirmation('discard')}
        height="tall"
        header={header}
        footer={footer}
        {...(id !== undefined ? {id: `${id}-sheet`} : null)}>
        <View
          {...listDrag}
          accessibilityState={{busy: isPending}}
          {...(id !== undefined ? {testID: `${id}-list`} : null)}>
          {offersCreate ? (
            <View style={sheet.createRow}>
              <Text style={sheet.rowLabel} {...textRamp('body')}>
                {formatMessage(strings.createValue, {value: trimmed})}
              </Text>
              <AddButton
                label={strings.add}
                spokenLabel={formatMessage(strings.addValue, {value: trimmed})}
                onClick={create}
                id={childID('create')}
              />
            </View>
          ) : null}
          {isPending ? (
            <View style={sheet.pending}>
              {/* Named, with no visible caption (core: an unlabelled ring with an accessible name). */}
              <Spinner size="md" />
            </View>
          ) : null}
          {isSettledEmpty ? (
            emptyWords !== '' ? (
              <View style={sheet.emptyState}>
                <EmptyState
                  icon="search"
                  title={emptyWords}
                  description={strings.tryDifferentSearch}
                  isCompact
                  headingLevel={4}
                />
              </View>
            ) : null
          ) : (
            <View style={sheet.rows}>
              {rows.map(item => {
                const isSelected = draft.some(entry => entry.id === item.id);
                return (
                  <SheetChoiceRow
                    key={item.id}
                    component="Tokenizer"
                    role="checkbox"
                    label={item.label}
                    isChecked={isSelected}
                    isDisabled={!isSelected && isAtMax}
                    onClick={() => toggle(item)}
                    testID={childID(`option-${item.id}`)}
                  />
                );
              })}
            </View>
          )}
        </View>
        <SheetConfirmation
          isOpen={isOpen && confirmation === 'discard'}
          title={strings.discardChangesTitle}
          description={formatMessage(strings.unsavedChangesTo, {label})}
          actionLabel={strings.discardChangesAction}
          cancelLabel={strings.keepEditingAction}
          onAction={closeByPerson}
          onCancel={() => {
            setConfirmation(null);
            // Keep editing resumes where the sheet's reading order starts: the search field, as in core.
            setAccessibilityFocus(
              searchRef.current as unknown as HostInstance | null,
            );
          }}
          id={childID('discard')}
        />
        <SheetConfirmation
          isOpen={isOpen && confirmation === 'clear'}
          title={strings.clearAllItemsTitle}
          description={formatMessage(strings.clearAllItemsDescription, {label})}
          actionLabel={strings.clearSelection}
          cancelLabel={strings.cancel}
          onAction={() => closeClear(true)}
          onCancel={() => closeClear(false)}
          id={childID('clear')}
        />
      </BottomSheet>
    </View>
  );
}

/** The create row's trailing Add: the visible word, spoken as 'Add {value}' (core `@astryx.tokenizer.addValue`). */
function AddButton({
  label,
  spokenLabel,
  onClick,
  id,
}: {
  label: string;
  spokenLabel: string;
  onClick: () => void;
  id?: string | undefined;
}): React.JSX.Element {
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={spokenLabel}
      accessibilityActions={[{name: 'activate'}]}
      onAccessibilityAction={onClick}
      {...activateTapProps(onClick)}>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden>
        <Button
          label={label}
          variant="secondary"
          size="lg"
          onClick={onClick}
          {...(id !== undefined ? {id} : null)}
        />
      </View>
    </View>
  );
}
