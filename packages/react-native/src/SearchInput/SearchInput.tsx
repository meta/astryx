// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchInput — the phone's search field: magnifier, the query, clear, a way out while editing, and an end slot.
 * @input label, value + onChange, placeholder, onEnter, onFocus, onBlur, onCancel, cancelLabel, hasCancel (default true),
 *   hasPersistentCancel (Cancel/Back stay shown while unfocused), endContent (shown while not editing: an Avatar),
 *   isDisabled, hasAutoFocus, presentation ("default" | "native"); id/isHidden on the control; ref → InputHandle
 * @output default (the Astryx search field): iOS (HIG › Search fields, UISearchBar's in-content form) a filled capsule with
 *   the magnifier, the query and a clear button; beside it `endContent`, which an animated Cancel (iOS 26+: the system's
 *   44 pt glass × circle; before, the word) replaces while the field is focused. Android (Material 3 search bar) a 56 dp
 *   filled capsule whose leading magnifier becomes a Back button while editing and whose end slot sits inside it, the
 *   clear button in its place while there is a query. The fill follows the surface under it (muted on the page; on a
 *   sheet, dialog or popover the translucent fill of iOS's tertiarySystemFill model). native: the system's own field —
 *   UISearchTextField on iOS, Material 3's filled search box on Android (the platform package's text field in its search
 *   style) — with Cancel beside it (iOS) or Back before it (Android) and `endContent` after it while not editing.
 * @position a sheet's pinned header (Maps), a screen's top content, a header's search slot
 * Keyboard and suggestions: the Search key, sentence capitalization, no autocorrection, no AutoFill (a search, not a
 *   credential or a contact detail).
 * Accessibility: the input is a search field named by `label` (iOS search trait; Android also labels it with a hidden Text);
 *   Cancel, Back and Clear are library buttons, named by `cancelLabel` (Cancel / Close) and "Clear <label>".
 * Composition: Cancel and Back clear the query (`onChange('')`), blur the field and call `onCancel`; the clear button only
 *   clears and keeps the field focused. Android hardware Back while editing: the first press hides the keyboard, the next
 *   does what the drawn Back does, the one after goes back (only while the enclosing screen is focused; never with
 *   `hasCancel` false). The drawn field is the one SearchField draws (src/SearchField/internal/SearchBox).
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {Button} from '../Button/Button';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {IconButton} from '../IconButton/IconButton';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {useBackHandler} from '../platform/backRegistry';
import {isIOSAtLeast} from '../platform/constants';
import {useInspectable} from '../platform/inspect/InspectProvider';
import type {TextInputInstance} from 'react-native';
import type {
  NativeTextInputHandle,
  NativeTextInputProps,
} from '../platform/presentation/controls';
import {
  useNativeControl,
  usePresentation,
} from '../platform/presentation/usePresentation';
import {useIsScreenFocused} from '../platform/screenFocus';
import {SearchBox} from '../SearchField/internal/SearchBox';
import {useInputHandle} from '../TextInput/internal/inputHandle';
import {useAstryx} from '../theme/useAstryx';
import type {SearchInputCoreProps} from './SearchInput.contract';
import {useSearchInputStyles} from './SearchInput.styles';
import {nativeFieldColorScheme} from '../platform/hosts/appearance';

export type SearchInputProps = SearchInputCoreProps & RNBaseProps;

/** The system search field with the way out and the end slot around it (`presentation` native). */
const NativeSearchInput = React.forwardRef<
  InputHandle,
  SearchInputProps & {Native: React.ComponentType<NativeTextInputProps>}
>(function NativeSearchInputBody(
  {
    Native,
    label,
    value,
    onChange,
    placeholder,
    onEnter,
    onFocus,
    onBlur,
    onCancel,
    cancelLabel,
    hasCancel = true,
    hasPersistentCancel = false,
    endContent,
    isDisabled = false,
    hasAutoFocus = false,
    ...base
  },
  ref,
) {
  const a = useAstryx();
  const s = useSearchInputStyles();
  const strings = useStrings();
  const IS_IOS = Platform.select({ios: true, default: false});
  const native = React.useRef<NativeTextInputHandle>(null);
  const none = React.useRef<TextInputInstance>(null);
  useInputHandle(ref, none, native);
  const [isEditing, setEditing] = React.useState(false);
  const showsCancel = hasCancel && (isEditing || hasPersistentCancel);
  const control = baseTargetProps(base);
  const cancel = () => {
    if (value !== '') {
      onChange?.('');
    }
    native.current?.blur();
    setEditing(false);
    onCancel?.();
  };
  const screenFocused = useIsScreenFocused();
  useBackHandler(
    () => {
      cancel();
      return true;
    },
    !IS_IOS && hasCancel && isEditing && screenFocused,
  );
  const idOf = (part: string) =>
    base.id !== undefined ? {id: `${base.id}-${part}`} : null;
  const glassClose = isIOSAtLeast(26);
  return (
    <View style={s.nativeRow}>
      {!IS_IOS && showsCancel ? (
        <IconButton
          label={cancelLabel ?? strings.cancel}
          icon="chevronLeft"
          variant="ghost"
          size="md"
          onClick={cancel}
          {...idOf('back')}
        />
      ) : null}
      <Native
        ref={native}
        fieldStyle="search"
        value={value}
        onChangeText={text => {
          if (!isDisabled) {
            onChange?.(text);
          }
        }}
        placeholder={placeholder ?? strings.search}
        size="md"
        secureTextEntry={false}
        keyboardType="default"
        textContentType="none"
        returnKey="search"
        autoCapitalize="sentences"
        autoCorrect={false}
        hasClear
        isLoading={false}
        editable={!isDisabled}
        isDisabled={isDisabled}
        autoFocus={hasAutoFocus}
        tint={a.tokens.color.accent}
        colorScheme={nativeFieldColorScheme(a)}
        onFocus={() => {
          setEditing(true);
          onFocus?.();
        }}
        onBlur={() => {
          setEditing(false);
          onBlur?.();
        }}
        onSubmit={() => onEnter?.()}
        accessibilityLabel={label}
        {...(control.testID !== undefined ? {testID: control.testID} : null)}
        {...(control.nativeID !== undefined
          ? {nativeID: control.nativeID}
          : null)}
        style={[s.nativeField, control.style]}
      />
      {!showsCancel && endContent !== undefined ? endContent : null}
      {IS_IOS && showsCancel ? (
        glassClose ? (
          <IconButton
            label={cancelLabel ?? strings.close}
            icon="close"
            variant="secondary"
            surface="glass"
            onClick={cancel}
            {...idOf('cancel')}
          />
        ) : (
          <Button
            label={cancelLabel ?? strings.cancel}
            variant="ghost"
            size="sm"
            onClick={cancel}
            {...idOf('cancel')}
          />
        )
      ) : null}
    </View>
  );
});

export const SearchInput = React.forwardRef<InputHandle, SearchInputProps>(
  function SearchInputBody(props, ref) {
    const {endContent, presentation = 'default', ...rest} = props;
    useInspectable('SearchInput', rest);
    // `native` asks for the platform's text field in its search style; without a host it falls back to the drawn field
    // with one development warning (the presentation seam's rule).
    const resolved = usePresentation('TextInput', presentation);
    const Native = useNativeControl('TextInput');
    const strings = useStrings();
    if (resolved === 'native' && Native !== null) {
      return <NativeSearchInput {...props} Native={Native} ref={ref} />;
    }
    return (
      <SearchBox
        {...rest}
        placeholder={rest.placeholder ?? strings.search}
        {...(endContent !== undefined ? {trailing: endContent} : null)}
        ref={ref}
      />
    );
  },
);
