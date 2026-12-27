// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tokenizer — a field that builds a set of items from a searchable source, each shown as a removable token (core Tokenizer).
 * @input label, searchSource, value (items) + onChange(items, change), placeholder, maxEntries, hasClear, size,
 *   startIcon, endContent, hasCreate, hasEntriesOnFocus, minQueryLength, debounceMs, maxMenuItems, menuWidth,
 *   emptySearchText, onChangeQuery, hasAutoFocus, tokenOverflowBehavior, presentation, description,
 *   isLabelHidden, labelTooltip, isOptional/isRequired, isDisabled + disabledMessage, status, statusVariant; id/isHidden
 *   on the text field (the trigger in the sheet presentation)
 * @output popover presentation: the label block; the control box with B08 Tokens (each with its remove button) flowing
 *   before an RN TextInput; the suggestion menu (floating in a LayerProvider, in place without
 *   one). Sheet presentation (as core's TokenizerBottomSheet): the field box with a trigger and a
 *   BottomSheet. `adaptive` (core's default) picks the sheet on a compact touch screen (useSearchPresentation)
 * @position adding people, tags or filters from a data source
 * RN/system control: RN `TextInput` for the query (no system token field is exposed to React Native); B08 Token
 *   for each selection; B06 Item rows in the menu.
 * Accessibility: the text field is the input element, named label + required + error, hinted by description, other
 *   status and the disabled reason; tokens are their own elements before it; additions and removals are announced.
 * Composition: B07 FieldShell + ControlBox (border, focus, status, start icon, end slot) + InputClearButton; B08 Token;
 *   internal/useTokenizerSearch (debounce, update, stale answers) and internal/TokenizerMenu.
 */
import React from 'react';
import {Text as RNText, TextInput as RNTextInput, View} from 'react-native';
import type {
  HostInstance,
  LayoutChangeEvent,
  TextInputInstance,
  TextInputKeyPressEvent,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useFieldStyles} from '../Field/Field.styles';
import {InputClearButton} from '../Field/InputClearButton';
import {ControlBox} from '../Field/internal/ControlBox';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {FieldShell} from '../Field/internal/FieldShell';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormOptionality} from '../internal/formLayout';
import {useFormInteraction} from '../internal/interaction';
import {textRamp} from '../theme/typography';
import {Token} from '../Token/Token';
import {
  TOKENIZER_CONTRACT,
  type TokenizerChange,
  type TokenizerCoreProps,
  type TokenizerItem,
} from './Tokenizer.contract';
import {useTokenizerStyles} from './Tokenizer.styles';
import {TokenizerMenu, type MenuContent} from './internal/TokenizerMenu';
import {visibleTokenCount} from './internal/overflow';
import {useTokenizerSearch} from './internal/useTokenizerSearch';
import {TokenizerSheet} from './internal/TokenizerSheet';
import {useSearchPresentation} from '../internal/searchSheet';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {
  carryInspect,
  inspectProps,
  withInspectRef,
} from '../platform/inspect/registry';

export type TokenizerProps = TokenizerCoreProps & RNBaseProps;

// The doc's defaults, read from the generated contract rather than restated.
const DEFAULT_EMPTY = String(
  TOKENIZER_CONTRACT.core.emptySearchText?.default ?? '',
);
const DEFAULT_MAX_ITEMS = Number(
  TOKENIZER_CONTRACT.core.maxMenuItems?.default ?? 10,
);
const DEFAULT_MIN_QUERY = Number(
  TOKENIZER_CONTRACT.core.minQueryLength?.default ?? 1,
);
const DEFAULT_DEBOUNCE = Number(
  TOKENIZER_CONTRACT.core.debounceMs?.default ?? 0,
);

export function Tokenizer(props: TokenizerProps): React.JSX.Element {
  useInspectable('Tokenizer', props);
  // Core's default, 'adaptive': the sheet on a compact touch window; a mouse or trackpad pointer, or a wide window, keeps
  // the popover.
  const presentation = props.presentation ?? 'adaptive';
  useControlledWarning('Tokenizer', {
    value: props.value,
    onChange: props.onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const [isSheetOpen, setSheetOpen] = React.useState(false);
  const {kind, pointerProps} = useSearchPresentation(presentation, isSheetOpen);
  if (kind === 'sheet') {
    return (
      <TokenizerSheet
        props={inspectProps(props)}
        defaults={{
          emptySearchText: DEFAULT_EMPTY,
          maxMenuItems: DEFAULT_MAX_ITEMS,
          minQueryLength: DEFAULT_MIN_QUERY,
          debounceMs: DEFAULT_DEBOUNCE,
        }}
        isOpen={isSheetOpen}
        onOpenChange={setSheetOpen}
        pointerProps={pointerProps}
      />
    );
  }
  return (
    <View {...pointerProps}>
      <TokenizerPopover {...inspectProps(props)} />
    </View>
  );
}

/** The popover presentation: the inline field and its anchored suggestion menu. */
function TokenizerPopover(props: TokenizerProps): React.JSX.Element {
  const {
    label,
    searchSource,
    value,
    onChange,
    placeholder,
    maxEntries,
    hasClear = false,
    isDisabled = false,
    disabledMessage,
    status,
    statusVariant = 'attached',
    isLabelHidden = false,
    description,
    isRequired = false,
    isOptional = false,
    labelTooltip,
    hasEntriesOnFocus = false,
    maxMenuItems = DEFAULT_MAX_ITEMS,
    menuWidth,
    minQueryLength = DEFAULT_MIN_QUERY,
    emptySearchText,
    hasAutoFocus = false,
    size = 'md',
    debounceMs = DEFAULT_DEBOUNCE,
    hasCreate = false,
    onChangeQuery,
    startIcon,
    endContent,
    tokenOverflowBehavior = 'none',
    id,
    isHidden,
  } = props;
  const s = useTokenizerStyles();
  const field = useFieldStyles();
  const strings = useStrings();
  const form = useFormInteraction();
  const input = React.useRef<TextInputInstance>(null);
  const boxRef = React.useRef<HostInstance>(null);
  const [query, setQuery] = React.useState('');
  const [isFocused, setFocused] = React.useState(false);
  const [isMenuWanted, setMenuWanted] = React.useState(false);
  const [message, setMessage] = React.useState<string | undefined>(undefined);

  const isFull = maxEntries !== undefined && value.length >= maxEntries;
  const isActive = isFocused && !isDisabled && !isFull;
  const search = useTokenizerSearch({
    source: searchSource,
    query,
    isActive,
    debounceMs,
    minQueryLength,
    hasEntriesOnFocus,
  });

  const selected = React.useMemo(
    () => new Set(value.map(item => item.id)),
    [value],
  );
  const rows = React.useMemo(
    () =>
      (search.rows ?? [])
        .filter(row => !selected.has(row.id))
        .slice(0, Math.max(0, maxMenuItems)),
    [search.rows, selected, maxMenuItems],
  );
  const trimmed = query.trim();
  const lowered = trimmed.toLowerCase();
  const offersCreate =
    hasCreate &&
    trimmed !== '' &&
    !rows.some(row => row.label.toLowerCase() === lowered) &&
    !value.some(item => item.label.toLowerCase() === lowered);
  const queried = query.length >= minQueryLength && query.length > 0;
  // emptySearchText: null/undefined fall through to the default; '' renders nothing (core).
  const emptyWords = emptySearchText ?? DEFAULT_EMPTY;
  const showsEmpty =
    queried && search.isFinal && rows.length === 0 && !offersCreate;
  const isOpen =
    isActive &&
    isMenuWanted &&
    (rows.length > 0 || offersCreate || (showsEmpty && emptyWords !== ''));
  useAnnounceOnChange(
    isOpen && showsEmpty && emptyWords !== '' ? emptyWords : undefined,
  );
  useAnnounceOnChange(message);

  const commit = React.useCallback(
    (
      items: ReadonlyArray<TokenizerItem>,
      change: TokenizerChange,
      words?: string,
    ) => {
      form.markInteracted();
      onChange(items, change);
      setMessage(
        words ??
          formatMessage(
            change.type === 'remove'
              ? strings.tokenRemoved
              : strings.tokenAdded,
            {label: change.item.label},
          ),
      );
    },
    [form, onChange, strings.tokenAdded, strings.tokenRemoved],
  );
  const changeQuery = React.useCallback(
    (next: string) => {
      setQuery(next);
      setMenuWanted(true);
      onChangeQuery?.(next);
    },
    [onChangeQuery],
  );
  const add = React.useCallback(
    (item: TokenizerItem, type: 'add' | 'create') => {
      if (isDisabled || isFull) {
        return;
      }
      commit([...value, item], {type, item});
      changeQuery('');
      setMenuWanted(false);
      input.current?.focus();
    },
    [commit, changeQuery, isDisabled, isFull, value],
  );
  const remove = (item: TokenizerItem) => {
    if (isDisabled) {
      return;
    }
    commit(
      value.filter(entry => entry.id !== item.id),
      {type: 'remove', item},
    );
  };
  const clearAll = () => {
    const last = value[value.length - 1];
    if (isDisabled || last === undefined) {
      return;
    }
    // As in core, a Clear all is announced as one message ("All items removed"), not as the last token's removal.
    commit([], {type: 'remove', item: last}, strings.allItemsRemoved);
    changeQuery('');
    input.current?.focus();
  };
  const onKeyPress = (event: TextInputKeyPressEvent) => {
    // Backspace on an empty input removes the last token (core).
    const last = value[value.length - 1];
    if (
      event.nativeEvent.key === 'Backspace' &&
      query === '' &&
      last !== undefined
    ) {
      remove(last);
    }
  };

  const content = React.useMemo<MenuContent>(
    () => ({
      rows,
      createLabel: offersCreate
        ? formatMessage(strings.createValue, {value: trimmed})
        : undefined,
      emptyText: showsEmpty ? emptyWords : undefined,
      density: size === 'sm' ? 'compact' : 'balanced',
      rowFrame: size === 'md' ? s.menuRowMd : null,
      onPick: item => add(item, 'add'),
      onCreate: () => add({id: trimmed, label: trimmed}, 'create'),
      testID: id !== undefined ? `${id}-menu` : undefined,
    }),
    [
      rows,
      offersCreate,
      trimmed,
      showsEmpty,
      emptyWords,
      size,
      add,
      id,
      strings.createValue,
      s.menuRowMd,
    ],
  );

  // tokenOverflowBehavior: while the field is not focused, the tokens keep one line and the rest are counted (+N).
  const isCollapsible =
    tokenOverflowBehavior !== 'none' && !isFocused && value.length > 0;
  const [rowWidth, setRowWidth] = React.useState(0);
  const [tokenWidths, setTokenWidths] = React.useState<
    Readonly<Record<string, number>>
  >({});
  const [moreWidth, setMoreWidth] = React.useState(0);
  const measured = (key: string) => (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setTokenWidths(current =>
      current[key] === width ? current : {...current, [key]: width},
    );
  };
  const gap = typeof s.flow.gap === 'number' ? s.flow.gap : 0;
  const fits = isCollapsible
    ? visibleTokenCount(
        value.map(item => tokenWidths[item.id]),
        rowWidth,
        gap,
        moreWidth,
      )
    : null;
  const visible = fits ?? value.length;
  const hiddenCount = value.length - visible;

  const optionality = useFormOptionality(isRequired, isOptional);
  const a11y = fieldAccessibility(strings, {
    label,
    isRequired: optionality.isRequired,
    status,
    description,
    disabledMessage,
    isDisabled,
  });
  const named = useEditableTextName(a11y.accessibilityLabel, {
    hasVisibleLabel: !isLabelHidden,
  });
  const control = baseTargetProps(
    carryInspect(props, {
      ...(id !== undefined ? {id} : null),
      ...(isHidden !== undefined ? {isHidden} : null),
    }),
  );
  const end = (
    <>
      {endContent}
      {hasClear && value.length > 0 && !isDisabled ? (
        <InputClearButton label={strings.clearAll} onClick={clearAll} />
      ) : null}
    </>
  );

  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      labelTooltip={labelTooltip}
      description={description}
      exposure="control"
      {...named.shellProps}
      status={status}
      statusVariant={statusVariant}
      overlapSize={size}
      rootProps={baseTargetProps({
        ...(isHidden !== undefined ? {isHidden} : null),
      })}>
      <View
        ref={boxRef}
        collapsable={false}
        {...(id !== undefined ? {testID: `${id}-box`} : null)}>
        <ControlBox
          component="Tokenizer"
          size={size}
          isGrouped={false}
          isFocused={isFocused}
          isDisabled={isDisabled}
          isLoading={false}
          status={status}
          statusVariant={statusVariant}
          startIcon={startIcon}
          disabledMessage={disabledMessage}
          onBoxTap={() => input.current?.focus()}
          end={end}>
          <View
            style={[s.flow, isCollapsible && s.collapsed]}
            onLayout={(event: LayoutChangeEvent) => {
              const width = event.nativeEvent.layout.width;
              setRowWidth(current => (current === width ? current : width));
            }}>
            {value.map((item, index) => (
              <View
                key={item.id}
                style={[s.tokenCell, index >= visible && s.hiddenToken]}
                onLayout={measured(item.id)}>
                <Token
                  label={item.label}
                  size={size}
                  isDisabled={isDisabled}
                  {...(isDisabled ? null : {onRemove: () => remove(item)})}
                />
              </View>
            ))}
            {hiddenCount > 0 ? (
              <RNText
                style={s.more}
                onLayout={(event: LayoutChangeEvent) => {
                  const width = event.nativeEvent.layout.width;
                  setMoreWidth(current =>
                    current === width ? current : width,
                  );
                }}
                {...textRamp('supporting')}>
                {formatMessage(strings.moreCount, {
                  count: formatNumber(strings, hiddenCount),
                })}
              </RNText>
            ) : null}
            <RNTextInput
              {...control}
              ref={withInspectRef(control, input)}
              accessible
              style={[
                field.input,
                s.input,
                isCollapsible && s.inputCollapsed,
                isFull && s.inputFull,
                isDisabled && field.inputDisabled,
                control.style,
              ]}
              value={query}
              onChangeText={next => {
                if (!isDisabled && !isFull) {
                  changeQuery(next);
                }
              }}
              onKeyPress={onKeyPress}
              editable={!isDisabled && !isFull}
              {...(placeholder !== undefined && value.length === 0
                ? {placeholder}
                : null)}
              placeholderTextColor={field.placeholder.color}
              autoFocus={hasAutoFocus}
              autoCorrect={false}
              onSubmitEditing={() => {
                const first = rows[0];
                if (first) {
                  add(first, 'add');
                } else if (offersCreate) {
                  add({id: trimmed, label: trimmed}, 'create');
                }
              }}
              submitBehavior="submit"
              onFocus={() => {
                setFocused(true);
                setMenuWanted(true);
              }}
              onBlur={() => {
                setFocused(false);
                setMenuWanted(false);
              }}
              accessibilityLabel={a11y.accessibilityLabel}
              {...named.inputProps}
              {...(a11y.accessibilityHint !== undefined
                ? {accessibilityHint: a11y.accessibilityHint}
                : null)}
              accessibilityState={{disabled: isDisabled, expanded: isOpen}}
            />
            {named.element}
          </View>
        </ControlBox>
      </View>
      <TokenizerMenu
        isOpen={isOpen}
        anchorRef={boxRef}
        menuWidth={menuWidth}
        content={content}
      />
    </FieldShell>
  );
}
