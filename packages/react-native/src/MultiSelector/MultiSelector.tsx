// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MultiSelector — a dropdown with checkboxes for choosing several values (core MultiSelector).
 * @input label, options ({value, label?, disabled?}), value + onChange (value, change), placeholder, size, variant,
 *   triggerDisplay (count | labels | badges), maxBadges, hasSelectAll + selectAllLabel, hasSearch + searchPlaceholder,
 *   emptyText, emptySearchText, hasCreate, isDisabled + disabledMessage, isReadOnly, isLabelHidden, description,
 *   isOptional/isRequired, isLoading, status + statusVariant, indicatorPosition, presentation, startIcon, hasClear,
 *   isDefaultOpen, onOpenChange; id/isHidden on the trigger
 * @output label block, the painted control (start icon, count / labels / badges or placeholder, spinner, clear, status
 *   icon or chevron), the status; the panel (search row, create row, select-all row, checkbox rows, empty words) anchored
 *   under the control, or in a BottomSheet (`bottom-sheet`, or `adaptive` on a compact screen)
 * @position filters and forms with a finite set of choices
 * RN/system control: none fits — RN core has no multi-choice picker; the selector family's control and option panel
 *   (B07 field table, B06 Item rows + CheckboxIndicator) in B04's layer or B09's BottomSheet.
 * Accessibility: the trigger is one combobox element (field name; value = the selected words; expanded/disabled/busy);
 *   each row is one checkbox element with its checked state (select all: mixed when some are chosen); counts announced.
 * Composition: Selector/internal (field, SelectorControl, OptionList, picker, words).
 */
import React from 'react';
import {Text, View, useWindowDimensions} from 'react-native';
import type {HostInstance} from 'react-native';
import {Badge} from '../Badge/Badge';
import type {RNBaseProps} from '../contract/base';
import {formatCountMessage, formatMessage} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {useInputGroupFocusReport} from '../InputGroup/internal/context';
import {composeLabel, useAccessibilityFocusReturn} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {POPOVER_COMPACT} from '../Popover/Popover.styles';
import {usePanelAnnouncement} from '../Selector/internal/announce';
import {useSelectorField} from '../Selector/internal/field';
import {
  matchesQuery,
  OptionList,
  OptionRow,
  type OptionEntry,
} from '../Selector/internal/OptionList';
import {usePicker, type PickerMode} from '../Selector/internal/picker';
import {SelectorControl} from '../Selector/internal/SelectorControl';
import {textRamp} from '../theme/typography';
import {
  MULTI_SELECTOR_CONTRACT,
  type MultiSelectorCoreProps,
} from './MultiSelector.contract';
import {useMultiSelectorStyles} from './MultiSelector.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type MultiSelectorProps = MultiSelectorCoreProps & RNBaseProps;

const coreDefault = (name: keyof typeof MULTI_SELECTOR_CONTRACT.core): string =>
  String(MULTI_SELECTOR_CONTRACT.core[name]?.default ?? '');
const DEFAULT_PLACEHOLDER = coreDefault('placeholder');
const DEFAULT_SEARCH_PLACEHOLDER = coreDefault('searchPlaceholder');
const DEFAULT_SELECT_ALL = coreDefault('selectAllLabel');
const DEFAULT_EMPTY = coreDefault('emptyText');
const DEFAULT_EMPTY_SEARCH = coreDefault('emptySearchText');
const DEFAULT_MAX_BADGES = Number(
  MULTI_SELECTOR_CONTRACT.core.maxBadges?.default ?? 3,
);

export function MultiSelector({
  label,
  options,
  value,
  onChange,
  placeholder = DEFAULT_PLACEHOLDER,
  size,
  variant = 'input',
  triggerDisplay = 'count',
  maxBadges = DEFAULT_MAX_BADGES,
  hasSelectAll = false,
  selectAllLabel = DEFAULT_SELECT_ALL,
  hasSearch = false,
  searchPlaceholder = DEFAULT_SEARCH_PLACEHOLDER,
  emptyText = DEFAULT_EMPTY,
  emptySearchText = DEFAULT_EMPTY_SEARCH,
  hasCreate = false,
  isDisabled = false,
  isReadOnly = false,
  disabledMessage,
  isLabelHidden = false,
  description,
  isOptional = false,
  isRequired = false,
  isLoading = false,
  status,
  statusVariant,
  indicatorPosition = 'start',
  presentation = 'popover',
  startIcon,
  hasClear = false,
  isDefaultOpen = false,
  onOpenChange,
  id,
  isHidden,
}: MultiSelectorProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('MultiSelector', inspectBase, variant, size);
  useControlledWarning('MultiSelector', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const styles = useMultiSelectorStyles();
  const form = useFormInteraction();
  const window = useWindowDimensions();
  const field = useSelectorField({
    label,
    isLabelHidden,
    description,
    isOptional,
    isRequired,
    status,
    statusVariant,
    variant,
    size,
    isDisabled,
    disabledMessage,
    isHidden,
  });
  const {strings} = field;
  const isBlocked = field.isDisabled || isReadOnly;

  // Core warns in development when hasCreate is set without hasSearch, and offers nothing.
  const warned = React.useRef(false);
  if (__DEV__ && hasCreate && !hasSearch && !warned.current) {
    warned.current = true;
    console.warn(
      'MultiSelector: hasCreate needs hasSearch; no create row is offered.',
    );
  }

  const [isOpen, setOpen] = React.useState(isDefaultOpen);
  const [query, setQuery] = React.useState('');
  const open = isOpen && !isBlocked && isHidden !== true;
  useInputGroupFocusReport(field.group, open);
  const latest = React.useRef(onOpenChange);
  latest.current = onOpenChange;
  const openRef = React.useRef(isDefaultOpen);
  const setOpenState = React.useCallback((next: boolean) => {
    if (openRef.current === next) {
      return;
    }
    openRef.current = next;
    setOpen(next);
    if (!next) {
      setQuery('');
    }
    latest.current?.(next);
  }, []);
  const close = React.useCallback(() => setOpenState(false), [setOpenState]);

  const chosen = new Set(value);
  const labelOf = (candidate: string) =>
    options.find(option => option.value === candidate)?.label ?? candidate;
  const commit = (
    next: ReadonlyArray<string>,
    change?: {type: 'create'; query: string},
  ) => {
    form.markInteracted();
    onChange(next, change);
  };
  const toggle = (candidate: string) =>
    commit(
      chosen.has(candidate)
        ? value.filter(item => item !== candidate)
        : [...value, candidate],
    );

  const entries: OptionEntry[] = options
    .filter(
      option =>
        !hasSearch ||
        matchesQuery(option.label ?? option.value, query, strings.locale),
    )
    .map(option => ({
      kind: 'option',
      value: option.value,
      label: option.label ?? option.value,
      isDisabled: option.disabled === true,
    }));

  // Select all: the enabled options; disabled ones keep whatever state they have.
  const enabled = options
    .filter(option => option.disabled !== true)
    .map(option => option.value);
  const chosenEnabled = enabled.filter(candidate =>
    chosen.has(candidate),
  ).length;
  const allChosen = enabled.length > 0 && chosenEnabled === enabled.length;
  const selectAll = () =>
    commit(
      allChosen
        ? value.filter(item => !enabled.includes(item))
        : [...value, ...enabled.filter(candidate => !chosen.has(candidate))],
    );

  // Create: with search, a typed text that equals no option label (case-insensitive) is offered first.
  const typed = query.trim();
  const offersCreate =
    hasCreate &&
    hasSearch &&
    !isLoading &&
    typed !== '' &&
    !options.some(
      option =>
        (option.label ?? option.value).toLocaleLowerCase(strings.locale) ===
        typed.toLocaleLowerCase(strings.locale),
    );
  const create = () => {
    commit([...value, typed], {type: 'create', query: typed});
    setQuery('');
  };

  // With a Create row on offer the dead end is not announced as one (the row is the way on).
  usePanelAnnouncement(strings, {
    isOpen: open,
    query,
    matchCount: entries.length,
    hasOptions: options.length > 0,
    emptyWords: emptyText,
    emptySearchWords: offersCreate ? undefined : emptySearchText,
    isLoading,
  });

  const size_ = field.size;
  const leading = (
    <>
      {offersCreate ? (
        <OptionRow
          component="MultiSelector"
          entry={{
            kind: 'option',
            value: typed,
            label: formatMessage(strings.createQuery, {query: typed}),
            isDisabled: false,
          }}
          isSelected={false}
          isMultiple={false}
          size={size_}
          indicatorPosition={indicatorPosition}
          onPick={create}
          testID={id !== undefined ? `${id}-create` : undefined}
        />
      ) : null}
      {hasSelectAll && options.length > 0 && typed === '' ? (
        <OptionRow
          component="MultiSelector"
          entry={{
            kind: 'option',
            value: '',
            label: selectAllLabel,
            isDisabled: enabled.length === 0,
          }}
          isSelected={allChosen}
          isMixed={!allChosen && chosenEnabled > 0}
          isMultiple
          size={size_}
          indicatorPosition={indicatorPosition}
          onPick={selectAll}
          testID={id !== undefined ? `${id}-select-all` : undefined}
        />
      ) : null}
    </>
  );

  const compact =
    window.width < POPOVER_COMPACT.width ||
    window.height < POPOVER_COMPACT.height;
  const mode: PickerMode =
    presentation === 'bottom-sheet' || (presentation === 'adaptive' && compact)
      ? 'sheet'
      : 'below';
  const triggerRef = React.useRef<HostInstance>(null);
  const focusRef = React.useRef<HostInstance | null>(null);
  useAccessibilityFocusReturn(triggerRef, open);
  const picker = usePicker({
    isModal: true,
    isOpen: open,
    mode,
    onClose: close,
    label,
    role: 'list',
    focusTarget: () => focusRef.current,
    testID: id !== undefined ? `${id}-panel` : undefined,
    content: (
      <OptionList
        component="MultiSelector"
        entries={entries}
        isSelected={candidate => chosen.has(candidate)}
        onPick={toggle}
        isMultiple
        size={size_}
        indicatorPosition={indicatorPosition}
        leading={leading}
        search={
          hasSearch
            ? {
                query,
                onQuery: setQuery,
                placeholder: searchPlaceholder,
                testID: id !== undefined ? `${id}-search` : undefined,
              }
            : null
        }
        emptyWords={
          offersCreate
            ? undefined
            : typed !== '' && options.length > 0
              ? emptySearchText
              : emptyText
        }
        isLoading={isLoading}
        focusRef={focusRef}
        isSheet={mode === 'sheet'}
        idPrefix={id}
      />
    ),
  });

  // The trigger: core's three displays; the accessibility value is always the words.
  const labels = value.map(labelOf);
  const words =
    value.length === 0
      ? undefined
      : triggerDisplay === 'count'
        ? formatCountMessage(strings, strings.selectedCount, value.length)
        : composeLabel(strings, labels);
  let badges: React.ReactNode = null;
  if (triggerDisplay === 'badges' && value.length > 0) {
    const shown = labels.slice(0, Math.max(0, maxBadges));
    const rest = labels.length - shown.length;
    badges = (
      <>
        {shown.map((item, index) => (
          <Badge key={`${item}-${index}`} label={item} />
        ))}
        {rest > 0 ? (
          <Text
            style={styles.more}
            accessibilityLabel={formatCountMessage(
              strings,
              strings.moreCount,
              rest,
            )}
            {...textRamp('supporting')}>
            {`+${formatNumber(strings, rest)}`}
          </Text>
        ) : null}
      </>
    );
  }
  const clear =
    hasClear && value.length > 0 && !isBlocked
      ? {
          label: composeLabel(strings, [strings.clear, label]),
          onClick: () => commit([]),
        }
      : null;

  return field.wrap(
    <View style={styles.anchor}>
      <SelectorControl
        component="MultiSelector"
        size={size_}
        variant={variant}
        isGrouped={field.group !== null}
        isOpen={open}
        isDisabled={field.isDisabled}
        isReadOnly={isReadOnly}
        isLoading={isLoading}
        status={field.status}
        statusVariant={field.statusVariant}
        startIcon={startIcon}
        valueText={words}
        valueContent={badges}
        placeholder={placeholder}
        disabledMessage={disabledMessage}
        a11y={field.a11y}
        onToggle={() => setOpenState(!open)}
        clear={clear}
        anchorRef={picker.anchorRef}
        onAnchorLayout={picker.onAnchorLayout}
        onTouchStart={picker.markInside}
        triggerRef={triggerRef}
        baseProps={baseTargetProps(inspectBase)}
      />
      {picker.element}
    </View>,
  );
}
