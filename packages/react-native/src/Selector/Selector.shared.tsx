// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Selector/Selector.shared.tsx
 * @input Every Selector prop of both platform views (core + `menuStyle`, whose values differ per platform)
 * @output SelectorBody: the field (label block, control, status), the option panel and its presentation
 * @position The one implementation behind Selector.ios.tsx, Selector.android.tsx and the shared-view Selector.tsx;
 *   each exports it under its own prop type, so `menuStyle` type-checks only in a platform view and only with that
 *   platform's values (upstream additions). menuStyle → presentation (Selector/internal/picker): iOS `pullDown` and
 *   Android `dropdown` anchor the panel under the control, iOS `popUp` opens it over the control, Android `bottomSheet`
 *   uses B09's BottomSheet; omitted, the panel is core's anchored popover under the control.
 * System menu (src/platform/systemMenu.tsx; native-overlays research §3, rule R33): with a SystemMenuProvider host,
 *   an iOS `menuStyle` (`pullDown` or `popUp`) and a short plain list — at most SYSTEM_MENU_MAX_OPTIONS options, no
 *   search, no clear button, not loading — the control renders inside the host and the options open as the system
 *   UIMenu with the selected option checked; longer, searchable or clearable lists keep the drawn panel.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useInputGroupFocusReport} from '../InputGroup/internal/context';
import {composeLabel, useAccessibilityFocusReturn} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {usePanelAnnouncement} from './internal/announce';
import {useSelectorField} from './internal/field';
import {matchesQuery, OptionList, type PanelEntry} from './internal/OptionList';
import {usePicker, type PickerMode} from './internal/picker';
import {useHaptics} from '../platform/haptics';
import {SelectorControl} from './internal/SelectorControl';
import {describeOptions} from '../DropdownMenu/internal/describeMenu';
import {warnNativeFallback} from '../DropdownMenu/internal/presentation';
import {useSystemMenuBinding} from '../DropdownMenu/internal/systemMenuBinding';
import {useSystemMenuHost} from '../platform/systemMenu';
import {
  SELECTOR_CONTRACT,
  type SelectorAndroidProps,
  type SelectorCoreProps,
  type SelectorIOSProps,
} from './Selector.contract';
import {useSelectorStyles} from './Selector.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect} from '../platform/inspect/registry';

export type SelectorMenuStyle =
  | NonNullable<SelectorIOSProps['menuStyle']>
  | NonNullable<SelectorAndroidProps['menuStyle']>;
export type SelectorBodyProps = SelectorCoreProps &
  RNBaseProps & {menuStyle?: SelectorMenuStyle};

// Core's English defaults, read from the generated contract rather than restated.
const coreDefault = (name: keyof typeof SELECTOR_CONTRACT.core): string =>
  String(SELECTOR_CONTRACT.core[name]?.default ?? '');
const DEFAULT_PLACEHOLDER = coreDefault('placeholder');
const DEFAULT_SEARCH_PLACEHOLDER = coreDefault('searchPlaceholder');
const DEFAULT_EMPTY = coreDefault('emptyText');
const DEFAULT_EMPTY_SEARCH = coreDefault('emptySearchText');

/** The longest option list the system menu presents (native-overlays research §3: short lists are a menu, R33). */
export const SYSTEM_MENU_MAX_OPTIONS = 8;

const MODES: Readonly<Record<SelectorMenuStyle, PickerMode>> = {
  popUp: 'over',
  pullDown: 'below',
  dropdown: 'below',
  bottomSheet: 'sheet',
};

export function SelectorBody(props: SelectorBodyProps): React.JSX.Element {
  useInspectable('Selector', props);
  const {
    label,
    options,
    value,
    onChange,
    hasClear = false,
    hasSearch = false,
    searchPlaceholder = DEFAULT_SEARCH_PLACEHOLDER,
    emptyText = DEFAULT_EMPTY,
    emptySearchText = DEFAULT_EMPTY_SEARCH,
    placeholder = DEFAULT_PLACEHOLDER,
    size,
    variant = 'input',
    isDisabled = false,
    isReadOnly = false,
    disabledMessage,
    isLabelHidden = false,
    description,
    isOptional = false,
    isRequired = false,
    status,
    statusVariant,
    indicatorPosition = 'end',
    startIcon,
    isLoading = false,
    menuStyle,
    id,
    isHidden,
  } = props;
  useControlledWarning('Selector', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const styles = useSelectorStyles();
  const form = useFormInteraction();
  const haptics = useHaptics();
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

  const [isOpen, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const hasSystemMenu = useSystemMenuHost() !== null;
  const isShortPlainList =
    !hasSearch &&
    !hasClear &&
    !isLoading &&
    options.length > 0 &&
    options.length <= SYSTEM_MENU_MAX_OPTIONS;
  // An iOS menuStyle asks for the system menu; when it cannot be used, development builds say why.
  const asksSystemMenu = menuStyle === 'pullDown' || menuStyle === 'popUp';
  // Without a host (a simulation engine, a doc site without the platform package) the drawn panel is the only menu: no warning.
  const menuFallback =
    !asksSystemMenu || !hasSystemMenu
      ? undefined
      : hasSearch
        ? 'hasSearch needs the drawn list (a system menu has no search field)'
        : hasClear
          ? 'hasClear needs the drawn list (a system menu has no clear row)'
          : isLoading
            ? 'the options are loading'
            : options.length === 0
              ? 'there are no options'
              : options.length > SYSTEM_MENU_MAX_OPTIONS
                ? `${options.length} options are more than a system menu holds here (${SYSTEM_MENU_MAX_OPTIONS})`
                : undefined;
  React.useEffect(() => {
    if (__DEV__ && menuFallback !== undefined) {
      warnNativeFallback('Selector', 'native', {
        kind: 'drawn',
        reason: menuFallback,
      });
    }
  }, [menuFallback]);
  const described =
    hasSystemMenu && asksSystemMenu && isShortPlainList
      ? describeOptions(
          label,
          options.map(option => ({
            value: option.value,
            label: option.label ?? option.value,
            isDisabled: option.disabled === true,
          })),
          value,
          next => {
            form.markInteracted();
            if (next !== value) {
              onChange?.(next);
            }
          },
        )
      : null;
  const system = useSystemMenuBinding({
    described,
    trigger: 'tap',
    isDisabled: isBlocked || isHidden === true,
    wanted: isOpen,
    setOpen: next => (next ? setOpen(true) : setOpen(false)),
  });
  const open = isOpen && !isBlocked && isHidden !== true && !system.isSystem;
  useInputGroupFocusReport(field.group, open);
  const close = React.useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);
  const toggle = () => (isOpen ? close() : setOpen(true));
  const pick = (next: string) => {
    form.markInteracted();
    // A changed choice plays `select` (capabilities/hapticMap); re-picking the current option plays nothing.
    if (next !== value) {
      haptics.select();
      onChange?.(next);
    }
    close();
  };

  const selected = options.find(option => option.value === value);
  const entries: PanelEntry[] = options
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
  usePanelAnnouncement(strings, {
    isOpen: open,
    query,
    matchCount: entries.length,
    hasOptions: options.length > 0,
    emptyWords: emptyText,
    emptySearchWords: emptySearchText,
    isLoading,
  });

  const triggerRef = React.useRef<HostInstance>(null);
  const focusRef = React.useRef<HostInstance | null>(null);
  useAccessibilityFocusReturn(triggerRef, open);
  const mode = menuStyle !== undefined ? MODES[menuStyle] : 'below';
  const isSheet = mode === 'sheet';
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
        component="Selector"
        entries={entries}
        isSelected={candidate => candidate === value}
        onPick={pick}
        isMultiple={false}
        size={field.size}
        indicatorPosition={indicatorPosition}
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
          isLoading
            ? undefined
            : query.trim() !== '' && options.length > 0
              ? emptySearchText
              : emptyText
        }
        isLoading={isLoading}
        focusRef={focusRef}
        isSheet={isSheet}
        idPrefix={id}
      />
    ),
  });

  const hasValue = value !== undefined && value !== '';
  const clear =
    hasClear && hasValue && !isBlocked
      ? {
          label: composeLabel(strings, [strings.clear, label]),
          onClick: () => {
            form.markInteracted();
            // Core reports null; the portable callback takes a string, so a cleared selection reports ''.
            onChange?.('');
          },
        }
      : null;

  const hidden = isHidden !== undefined ? {isHidden} : null;
  return field.wrap(
    <View style={styles.anchor}>
      {system.wrap(
        <SelectorControl
          component="Selector"
          size={field.size}
          variant={variant}
          isGrouped={field.group !== null}
          isOpen={open || (system.isSystem && isOpen)}
          isDisabled={field.isDisabled}
          isReadOnly={isReadOnly}
          isLoading={isLoading}
          status={field.status}
          statusVariant={field.statusVariant}
          startIcon={startIcon}
          valueText={selected ? (selected.label ?? selected.value) : undefined}
          placeholder={placeholder}
          disabledMessage={disabledMessage}
          a11y={field.a11y}
          onToggle={toggle}
          clear={clear}
          anchorRef={picker.anchorRef}
          onAnchorLayout={picker.onAnchorLayout}
          onTouchStart={picker.markInside}
          triggerRef={triggerRef}
          baseProps={baseTargetProps(
            carryInspect(props, {
              ...(id !== undefined ? {id} : null),
              ...hidden,
            }),
          )}
        />,
        {testID: id !== undefined ? `${id}-system-menu` : undefined},
      )}
      {picker.element}
    </View>,
  );
}
