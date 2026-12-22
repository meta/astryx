// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/MultiSelector/internal/ListPreview.tsx
 * @input MultiSelector's name, options, value and onChange, its list props (select all, search, create, words, size,
 *   indicator edge) and an optional typed query
 * @output MultiSelectorListPreview: the open list (the real option rows: Create and select-all rows, search row,
 *   checkbox rows) in an in-flow popover box, live: rows toggle through the same value and onChange as the control
 * @position The doc-site drawing of an open MultiSelector list under its live control, so the select-all, search and
 *   Create rows show without a floating layer over the page. Not exported.
 */
import React from 'react';
import {formatMessage, useStrings} from '../../i18n/strings';
import {
  OptionPanelPreview,
  type Loose,
} from '../../Selector/internal/ListPreview';
import {OptionRow} from '../../Selector/internal/OptionList';
import {
  MULTI_SELECTOR_CONTRACT,
  type MultiSelectorCoreProps,
} from '../MultiSelector.contract';

const coreDefault = (name: keyof typeof MULTI_SELECTOR_CONTRACT.core): string =>
  String(MULTI_SELECTOR_CONTRACT.core[name]?.default ?? '');

export type MultiSelectorListPreviewProps = Pick<
  MultiSelectorCoreProps,
  'label' | 'options' | 'value' | 'onChange'
> &
  Loose<
    Pick<
      MultiSelectorCoreProps,
      | 'hasSelectAll'
      | 'selectAllLabel'
      | 'hasSearch'
      | 'searchPlaceholder'
      | 'hasCreate'
      | 'emptyText'
      | 'emptySearchText'
      | 'size'
      | 'indicatorPosition'
    >
  > & {
    /** Text already typed in the search row. */
    readonly query?: string | undefined;
  };

export function MultiSelectorListPreview({
  label,
  options,
  value,
  onChange,
  hasSelectAll = false,
  selectAllLabel = coreDefault('selectAllLabel'),
  hasSearch = false,
  searchPlaceholder = coreDefault('searchPlaceholder'),
  hasCreate = false,
  emptyText = coreDefault('emptyText'),
  emptySearchText = coreDefault('emptySearchText'),
  size = 'md',
  indicatorPosition = 'start',
  query,
}: MultiSelectorListPreviewProps): React.JSX.Element {
  const strings = useStrings();
  const chosen = new Set(value);
  const enabled = options
    .filter(option => option.disabled !== true)
    .map(option => option.value);
  const chosenEnabled = enabled.filter(candidate =>
    chosen.has(candidate),
  ).length;
  const allChosen = enabled.length > 0 && chosenEnabled === enabled.length;
  const offersCreate = (typed: string) =>
    hasCreate &&
    hasSearch &&
    typed !== '' &&
    !options.some(
      option =>
        (option.label ?? option.value).toLocaleLowerCase(strings.locale) ===
        typed.toLocaleLowerCase(strings.locale),
    );
  const leading = (current: string) => {
    const typed = current.trim();
    return (
      <>
        {offersCreate(typed) ? (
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
            size={size}
            indicatorPosition={indicatorPosition}
            onPick={() =>
              onChange([...value, typed], {type: 'create', query: typed})
            }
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
            size={size}
            indicatorPosition={indicatorPosition}
            onPick={() =>
              onChange(
                allChosen
                  ? value.filter(item => !enabled.includes(item))
                  : [
                      ...value,
                      ...enabled.filter(candidate => !chosen.has(candidate)),
                    ],
                undefined,
              )
            }
          />
        ) : null}
      </>
    );
  };
  return (
    <OptionPanelPreview
      component="MultiSelector"
      label={label}
      options={options}
      isSelected={candidate => chosen.has(candidate)}
      onPick={candidate =>
        onChange(
          chosen.has(candidate)
            ? value.filter(item => item !== candidate)
            : [...value, candidate],
          undefined,
        )
      }
      isMultiple
      size={size}
      indicatorPosition={indicatorPosition}
      searchPlaceholder={hasSearch ? searchPlaceholder : undefined}
      query={query}
      emptyText={emptyText}
      emptySearchText={emptySearchText}
      leading={leading}
      hidesEmpty={current => offersCreate(current.trim())}
    />
  );
}
