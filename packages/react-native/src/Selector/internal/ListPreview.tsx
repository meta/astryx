// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Selector/internal/ListPreview.tsx
 * @input A selector's name, options and value (Selector's props: search, words, size, indicator edge), an optional typed
 *   query, and for the pop-up look `isOver`
 * @output OptionPanelPreview: the open option panel (the real OptionList rows, search row and empty words) in an in-flow
 *   popover box as wide as its column, live: rows pick and the search row filters. SelectorListPreview: Selector's panel.
 * @position The doc-site drawing of an open list under (or over) its live control, for the Selector and MultiSelector
 *   examples, so the list shows without a floating layer over the page. Not exported.
 */
import React from 'react';
import {PopoverPreview} from '../../Popover/internal/PopoverPreview';
import {useStrings} from '../../i18n/strings';
import {SELECTOR_CONTRACT, type SelectorCoreProps} from '../Selector.contract';
import type {SelectorSize} from '../Selector.styles';
import {matchesQuery, OptionList, type OptionEntry} from './OptionList';

interface PreviewOption {
  readonly value: string;
  readonly label?: string | undefined;
  readonly disabled?: boolean | undefined;
}

export interface OptionPanelPreviewProps {
  readonly component: 'Selector' | 'MultiSelector';
  readonly label: string;
  readonly options: ReadonlyArray<PreviewOption>;
  readonly isSelected: (value: string) => boolean;
  readonly onPick: (value: string) => void;
  readonly isMultiple: boolean;
  readonly size?: SelectorSize | undefined;
  readonly indicatorPosition: 'start' | 'end';
  /** The search row's placeholder; omitted, no search row. */
  readonly searchPlaceholder?: string | undefined;
  /** Text already typed in the search row. */
  readonly query?: string | undefined;
  readonly emptyText: string;
  readonly emptySearchText: string;
  /** Rows above the options (MultiSelector's Create and select-all rows), given the current query. */
  readonly leading?: (query: string) => React.ReactNode;
  /** Words shown in place of the empty words while a leading row offers a way on (MultiSelector's Create row). */
  readonly hidesEmpty?: (query: string) => boolean;
  readonly isOver?: boolean | undefined;
}

export function OptionPanelPreview(
  props: OptionPanelPreviewProps,
): React.JSX.Element {
  const {
    component,
    label,
    options,
    isSelected,
    onPick,
    isMultiple,
    size = 'md',
    indicatorPosition,
    searchPlaceholder,
    emptyText,
    emptySearchText,
    leading,
    hidesEmpty,
    isOver = false,
  } = props;
  const strings = useStrings();
  const [query, setQuery] = React.useState(props.query ?? '');
  const hasSearch = searchPlaceholder !== undefined;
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
  const searching = query.trim() !== '' && options.length > 0;
  return (
    <PopoverPreview label={label} padding={0} isFill isOver={isOver}>
      <OptionList
        component={component}
        entries={entries}
        isSelected={isSelected}
        onPick={onPick}
        isMultiple={isMultiple}
        size={size}
        indicatorPosition={indicatorPosition}
        leading={leading?.(query)}
        search={
          hasSearch
            ? {query, onQuery: setQuery, placeholder: searchPlaceholder}
            : null
        }
        emptyWords={
          hidesEmpty?.(query)
            ? undefined
            : searching
              ? emptySearchText
              : emptyText
        }
      />
    </PopoverPreview>
  );
}

const coreDefault = (name: keyof typeof SELECTOR_CONTRACT.core): string =>
  String(SELECTOR_CONTRACT.core[name]?.default ?? '');

/** The optional props also take `undefined`, so an example passes its own props straight through. */
export type Loose<T> = {[K in keyof T]?: T[K] | undefined};

export type SelectorListPreviewProps = Pick<
  SelectorCoreProps,
  'label' | 'options'
> &
  Loose<
    Pick<
      SelectorCoreProps,
      | 'value'
      | 'onChange'
      | 'hasSearch'
      | 'searchPlaceholder'
      | 'emptyText'
      | 'emptySearchText'
      | 'size'
      | 'indicatorPosition'
    >
  > & {
    /** Text already typed in the search row. */
    readonly query?: string | undefined;
    /** iOS menuStyle="popUp": the list is drawn over the control. */
    readonly isOver?: boolean | undefined;
  };

/** Selector's open list, picking through the same value and onChange as the control above it. */
export function SelectorListPreview({
  label,
  options,
  value,
  onChange,
  hasSearch = false,
  searchPlaceholder = coreDefault('searchPlaceholder'),
  emptyText = coreDefault('emptyText'),
  emptySearchText = coreDefault('emptySearchText'),
  size,
  indicatorPosition = 'end',
  query,
  isOver,
}: SelectorListPreviewProps): React.JSX.Element {
  return (
    <OptionPanelPreview
      component="Selector"
      label={label}
      options={options}
      isSelected={candidate => candidate === value}
      onPick={candidate => onChange?.(candidate)}
      isMultiple={false}
      size={size}
      indicatorPosition={indicatorPosition}
      searchPlaceholder={hasSearch ? searchPlaceholder : undefined}
      query={query}
      emptyText={emptyText}
      emptySearchText={emptySearchText}
      isOver={isOver}
    />
  );
}
