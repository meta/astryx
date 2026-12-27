// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Typeahead/internal/engine.tsx
 * @input The search props BaseTypeahead and Typeahead share (search source, value + onChange, query rules, results
 *   rules, disabled states), the accessible name the owner composes, and how the owner draws the input
 * @output TypeaheadEngine: the RN TextInput (InputHandle-backed), debounced searching with `context.update` partial
 *   lists, bootstrap results on focus, the anchored results panel (selector family rows, group headings, spinner, empty
 *   words) and the match-count announcement
 * @position The one engine behind BaseTypeahead (a bare input) and Typeahead (the field: label, box, clear, status).
 *   Searching: below `minQueryLength` nothing runs and the panel is closed; otherwise `searchSource.search(query, {update})`
 *   runs after `debounceMs` (at once for 0); `update(items)` shows rows before the final list; a newer query discards an
 *   older answer. A pick reports the item and closes. The panel never takes focus (typing continues in the input); it
 *   closes on a pick, a touch outside under a LayerProvider, Android back or the VoiceOver escape gesture.
 */
import React from 'react';
import {TextInput as RNTextInput, View} from 'react-native';
import type {TextInputInstance, TextStyle} from 'react-native';
import {useStrings} from '../../i18n/strings';
import {
  useInputGroupFocusReport,
  type InputGroupValue,
} from '../../InputGroup/internal/context';
import {useFormInteraction} from '../../internal/interaction';
import {usePanelAnnouncement} from '../../Selector/internal/announce';
import {OptionList, type PanelEntry} from '../../Selector/internal/OptionList';
import {usePicker} from '../../Selector/internal/picker';
import type {SelectorSize} from '../../Selector/Selector.styles';
import {
  requestSoftKeyboard,
  useSettledAutoFocus,
} from '../../internal/anchorSettle';
import {
  isSearchPromise,
  type SearchableItem,
  type SearchResult,
  type SearchSource,
} from '../../internal/searchSource';
import type {TypeaheadValue} from './searchSource';

export interface EngineProps {
  readonly component: string;
  readonly searchSource: SearchSource;
  readonly value: TypeaheadValue;
  readonly onChange: (item: TypeaheadValue) => void;
  readonly placeholder?: string | undefined;
  readonly hasEntriesOnFocus: boolean;
  readonly maxMenuItems: number;
  readonly menuWidth?: number | undefined;
  readonly minQueryLength: number;
  readonly emptySearchText: string;
  readonly isDisabled: boolean;
  /** Keeps the input focusable and announced disabled while blocking entry and picks (core isFocusableDisabled). */
  readonly isFocusableDisabled: boolean;
  readonly hasAutoFocus: boolean;
  readonly debounceMs: number;
  readonly size: SelectorSize;
  readonly onChangeQuery?: ((query: string) => void) | undefined;
  readonly onOpenChange?: ((isOpen: boolean) => void) | undefined;
  /** The panel's name (the field label). */
  readonly label: string;
  /** Typeahead: the input shows the selected item's label until the user edits it (editing clears the selection). */
  readonly showsValueLabel: boolean;
  readonly inputRef: React.RefObject<TextInputInstance | null>;
  /** testID/nativeID/isHidden styles, the accessible name and hint, aria-labelledby: spread on the RN TextInput. */
  readonly inputProps: React.ComponentProps<typeof RNTextInput>;
  readonly inputStyle: ReadonlyArray<TextStyle | false | null | undefined>;
  readonly placeholderColor: TextStyle['color'];
  readonly idPrefix?: string | undefined;
  /** The InputGroup the field sits in (Typeahead): the input's focus is reported to it, so the group draws the ring. */
  readonly group?: InputGroupValue | null | undefined;
  /** Draws the input inside the owner's chrome (Typeahead's control box); BaseTypeahead draws it bare. */
  readonly renderControl: (
    input: React.ReactElement,
    state: EngineState,
  ) => React.ReactNode;
}

export interface EngineState {
  readonly isFocused: boolean;
  readonly isOpen: boolean;
  readonly isPending: boolean;
  /** The words in the input. */
  readonly text: string;
  /** Clears the selection and the query and keeps focus in the input. */
  clear(): void;
}

interface Menu {
  readonly items: ReadonlyArray<SearchableItem>;
  readonly isPending: boolean;
  readonly query: string;
}

export function TypeaheadEngine(props: EngineProps): React.JSX.Element {
  const {
    component,
    searchSource,
    value,
    onChange,
    placeholder,
    hasEntriesOnFocus,
    maxMenuItems,
    menuWidth,
    minQueryLength,
    emptySearchText,
    isDisabled,
    isFocusableDisabled,
    hasAutoFocus,
    debounceMs,
    size,
    onChangeQuery,
    onOpenChange,
    label,
    showsValueLabel,
    inputRef,
    inputProps,
    inputStyle,
    placeholderColor,
    idPrefix,
    group: inputGroup,
    renderControl,
  } = props;
  const strings = useStrings();
  const form = useFormInteraction();
  const isBlocked = isDisabled || isFocusableDisabled;
  const [text, setText] = React.useState('');
  const [isDirty, setDirty] = React.useState(false);
  const [isFocused, setFocused] = React.useState(false);
  useInputGroupFocusReport(inputGroup ?? null, isFocused);
  const [menu, setMenu] = React.useState<Menu | null>(null);
  const run = React.useRef(0);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const source = React.useRef(searchSource);
  source.current = searchSource;

  // A new selection from the owner shows its label again (Typeahead).
  const valueId = value?.id;
  React.useEffect(() => {
    if (valueId !== undefined) {
      setDirty(false);
      setText('');
    }
  }, [valueId]);

  const stop = () => {
    run.current += 1;
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = null;
  };
  React.useEffect(() => () => stop(), []);

  const deliver = (ticket: number, query: string, result: SearchResult) => {
    const show = (items: ReadonlyArray<SearchableItem>, isPending: boolean) => {
      if (run.current === ticket) {
        setMenu({items, isPending, query});
      }
    };
    if (isSearchPromise(result)) {
      result.then(
        items => show(items, false),
        () => show([], false),
      );
    } else {
      show(result, false);
    }
  };
  const search = (query: string) => {
    stop();
    if (query.trim().length < minQueryLength) {
      setMenu(null);
      return;
    }
    const ticket = run.current;
    const start = () => {
      setMenu(current => ({
        items: current?.query === query ? current.items : [],
        isPending: true,
        query,
      }));
      const result = source.current.search(query, {
        update: items => {
          if (run.current === ticket) {
            setMenu({items, isPending: true, query});
          }
        },
      });
      deliver(ticket, query, result);
    };
    if (debounceMs <= 0) {
      start();
    } else {
      timer.current = setTimeout(start, debounceMs);
    }
  };
  const bootstrap = () => {
    const load = source.current.bootstrap;
    if (!load) {
      return;
    }
    stop();
    const ticket = run.current;
    setMenu({items: [], isPending: true, query: ''});
    deliver(ticket, '', load.call(source.current));
  };

  const isOpen = menu !== null && isFocused && !isBlocked;
  const wasOpen = React.useRef(false);
  const openCallback = React.useRef(onOpenChange);
  openCallback.current = onOpenChange;
  React.useEffect(() => {
    if (wasOpen.current !== isOpen) {
      wasOpen.current = isOpen;
      openCallback.current?.(isOpen);
    }
  }, [isOpen]);

  const close = React.useCallback(() => {
    run.current += 1;
    setMenu(null);
  }, []);
  const pick = (item: SearchableItem) => {
    if (isBlocked) {
      return;
    }
    form.markInteracted();
    stop();
    setMenu(null);
    setDirty(false);
    setText('');
    onChange(item);
  };
  const onChangeText = (next: string) => {
    if (isBlocked) {
      return;
    }
    setDirty(true);
    setText(next);
    onChangeQuery?.(next);
    form.markInteracted();
    if (showsValueLabel && value !== null) {
      onChange(null);
    }
    search(next);
  };
  const clear = () => {
    stop();
    setMenu(null);
    setDirty(false);
    setText('');
    onChangeQuery?.('');
    form.markInteracted();
    if (value !== null) {
      onChange(null);
    }
    inputRef.current?.focus();
  };
  const onFocus = () => {
    setFocused(true);
    if (
      !isBlocked &&
      hasEntriesOnFocus &&
      text.trim() === '' &&
      (value === null || !showsValueLabel)
    ) {
      bootstrap();
    }
  };

  const shownText =
    showsValueLabel && value !== null && !isDirty ? value.label : text;
  const items = (menu?.items ?? []).slice(0, Math.max(0, maxMenuItems));
  const entries: PanelEntry[] = [];
  let group: string | undefined;
  for (const item of items) {
    const next = item.auxiliaryData?.group;
    if (next !== undefined && next !== group) {
      entries.push({kind: 'heading', key: next, label: next});
    }
    group = next;
    entries.push({
      kind: 'option',
      value: item.id,
      label: item.label,
      isDisabled: false,
      description: item.auxiliaryData?.description,
    });
  }
  const isPending = menu?.isPending === true;
  usePanelAnnouncement(strings, {
    isOpen: menu !== null && isOpen && menu.query !== '',
    query: menu?.query ?? '',
    matchCount: items.length,
    hasOptions: true,
    emptySearchWords: emptySearchText,
    isLoading: isPending,
  });

  const picker = usePicker({
    isOpen,
    mode: 'below',
    onClose: close,
    label,
    role: 'list',
    width: menuWidth,
    passesTrigger: true,
    testID: idPrefix !== undefined ? `${idPrefix}-panel` : undefined,
    content: (
      <OptionList
        component={component}
        entries={entries}
        isSelected={id => value?.id === id}
        onPick={id => {
          const item = items.find(candidate => candidate.id === id);
          if (item) {
            pick(item);
          }
        }}
        isMultiple={false}
        size={size}
        indicatorPosition="end"
        emptyWords={
          menu !== null && menu.query !== '' ? emptySearchText : undefined
        }
        isLoading={isPending && items.length === 0}
        idPrefix={idPrefix}
      />
    ),
  });

  // In a modal sheet still sliding in (Android), the keyboard is asked for again once the entrance ends (internal/anchorSettle).
  const autoFocus = useSettledAutoFocus(hasAutoFocus, () =>
    requestSoftKeyboard(inputRef.current),
  );
  const input = (
    <RNTextInput
      ref={inputRef}
      {...inputProps}
      style={[...inputStyle, inputProps.style]}
      value={shownText}
      onChangeText={onChangeText}
      editable={!isBlocked}
      {...(placeholder !== undefined ? {placeholder} : null)}
      placeholderTextColor={placeholderColor}
      autoFocus={autoFocus}
      autoCorrect={false}
      onFocus={onFocus}
      onBlur={() => setFocused(false)}
      onTouchStart={picker.markInside}
      accessibilityState={{
        disabled: isBlocked,
        expanded: isOpen,
        busy: isPending,
      }}
    />
  );
  return (
    <View
      ref={picker.anchorRef}
      onLayout={picker.onAnchorLayout}
      onTouchStart={picker.markInside}
      collapsable={false}>
      {renderControl(input, {
        isFocused,
        isOpen,
        isPending,
        text: shownText,
        clear,
      })}
      {picker.element}
    </View>
  );
}
