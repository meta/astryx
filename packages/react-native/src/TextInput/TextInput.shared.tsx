// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/TextInput/TextInput.shared.tsx
 * @input Every TextInput prop of both platform views (core + the touch-keyboard props, DECISIONS A2)
 * @output TextInputBody: the field (label block, control box with the RN TextInput, status) and the InputHandle. The
 *   visible placeholder is a library Text that follows the text size and wraps instead of being cut; while it shows it
 *   sets the box height and the input lies on its first line. Once there is a value only one line box remains, so a
 *   hidden placeholder never sizes the field (TextInput.styles.ts).
 * @position The one implementation behind TextInput.ios.tsx, TextInput.android.tsx and the shared-view TextInput.tsx;
 *   each exports it under its own prop type, so a platform prop type-checks only in its platform view.
 * Native presentation (library addition, platform/presentation): `presentation` `native` / `adaptive-native`, or the
 *   provider's `nativePresentation`, puts the OS text box (UITextField / Material TextInputLayout through the platform
 *   package) in the control box's place; Astryx keeps the label above and the description and status message below
 *   (always detached: the OS box has no status icon to carry a tooltip). Default where no host exists and in a group.
 *   Switching presentation while the field is focused ends focus (onBlur runs); the value carries over.
 * `type` is web's: `search` keeps the field's look and makes it a search field for the keyboard and screen readers (the
 *   Search key unless `enterKeyHint` says otherwise, the search role); `tel` and `url` bring up the phone pad and the URL
 *   keyboard. The search field with its magnifier, clear and Cancel is SearchInput.
 */
import React from 'react';
import {TextInput as RNTextInput, Text as RNText, View} from 'react-native';
import type {TextInputInstance} from 'react-native';
import type {InputHandle, RNBaseProps} from '../contract/base';
import {useFieldStyles} from '../Field/Field.styles';
import {InputClearButton} from '../Field/InputClearButton';
import {ControlBox} from '../Field/internal/ControlBox';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {useFormOptionality} from '../internal/formLayout';
import {FieldShell} from '../Field/internal/FieldShell';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {useStrings} from '../i18n/strings';
import {useInputGroup} from '../InputGroup/internal/context';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {useSlotSize} from '../internal/size';
import type {
  NativeKeyboardType,
  NativeTextInputHandle,
} from '../platform/presentation/controls';
import {
  useNativeControl,
  usePresentation,
} from '../platform/presentation/usePresentation';
import {useTokenReachWarnings} from '../platform/presentation/tokenReach';
import {textRamp} from '../theme/typography';
import {
  requestSoftKeyboard,
  useSettledAutoFocus,
} from '../internal/anchorSettle';
import {useAstryxContextValue} from '../theme/internal/state';
import {useAstryx} from '../theme/useAstryx';
import type {
  TextInputAndroidProps,
  TextInputCoreProps,
  TextInputIOSProps,
} from './TextInput.contract';
import {TEXT_INPUT_TYPES, useTextInputStyles} from './TextInput.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {carryInspect, withInspectRef} from '../platform/inspect/registry';
import {useInputHandle} from './internal/inputHandle';
import {nativeFieldColorScheme} from '../platform/hosts/appearance';

export type TextInputBodyProps = TextInputCoreProps &
  TextInputIOSProps &
  TextInputAndroidProps &
  RNBaseProps;

/** Focus, blur and isFocused (internal/inputHandle.ts); re-exported for the library's other text fields. */
export {useInputHandle};

/** The OS keyboard for the field: `inputMode` when given, else the type's (core's touch-keyboard rule). */
function nativeKeyboard(
  inputMode: TextInputBodyProps['inputMode'],
  type: NonNullable<TextInputBodyProps['type']>,
): NativeKeyboardType {
  switch (inputMode) {
    case 'email':
      return 'email';
    case 'numeric':
      return 'numeric';
    case 'decimal':
      return 'decimal';
    case 'tel':
      return 'phone';
    case 'url':
      return 'url';
    case 'search':
      return 'search';
    default:
      return type === 'email'
        ? 'email'
        : type === 'tel'
          ? 'phone'
          : type === 'url'
            ? 'url'
            : 'default';
  }
}

/**
 * The first-line box's content: one non-breaking space at the body style. Its explicit line height sets the box's height
 * whatever the glyph, and it never matches a search for the placeholder's words.
 */
const LINE_SIZER_TEXT = '\u00a0';

export const TextInputBody = React.forwardRef<InputHandle, TextInputBodyProps>(
  function TextInput(props, ref) {
    useInspectable('TextInput', props);
    const {
      type = 'text',
      label,
      value,
      onChange,
      size,
      isLabelHidden = false,
      description,
      isOptional = false,
      isRequired = false,
      onEnter,
      isDisabled = false,
      isReadOnly = false,
      disabledMessage,
      isLoading = false,
      placeholder,
      labelTooltip,
      startIcon,
      status,
      statusVariant = 'attached',
      hasClear = false,
      hasAutoFocus = false,
      enterKeyHint,
      inputMode,
      autoCapitalize,
      hasAutoCorrect,
      hasSpellCheck,
      onFocus,
      onBlur,
      presentation,
      id,
      isHidden,
    } = props;
    const s = useFieldStyles();
    const own = useTextInputStyles();
    const strings = useStrings();
    const group = useInputGroup();
    const form = useFormInteraction();
    useControlledWarning('TextInput', {
      value,
      onChange,
      valueName: 'value',
      onChangeName: 'onChange',
    });
    const resolvedSize = useSlotSize(size ?? group?.size, 'md');
    const inner = React.useRef<TextInputInstance>(null);
    const nativeHandle = React.useRef<NativeTextInputHandle>(null);
    useInputHandle(ref, inner, nativeHandle);
    // In a modal sheet still sliding in (Android), the keyboard is asked for again once the entrance ends (internal/anchorSettle).
    const autoFocus = useSettledAutoFocus(hasAutoFocus, () =>
      inner.current
        ? requestSoftKeyboard(inner.current)
        : nativeHandle.current?.focus(),
    );
    const a = useAstryx();
    const themeNative = useAstryxContextValue().inputs.theme.native;
    const themeTextField = themeNative?.textField;
    // An InputGroup owns its members' shell and border, which an OS text box cannot share.
    const resolvedPresentation = usePresentation(
      'TextInput',
      group === null ? presentation : 'default',
    );
    const Native = useNativeControl('TextInput');
    const isNative =
      resolvedPresentation === 'native' && Native !== null && group === null;
    // The theme reaches the system field through the accent, the status colours and (iOS, filled) the fill, element radius
    // and inset (the platform's token-reach map); an app override beyond those is said once in development.
    useTokenReachWarnings({
      control: 'NativeTextField',
      component: 'TextInput',
      isNative,
    });
    const [isFocused, setFocused] = React.useState(false);

    const disabled = isDisabled || group?.isDisabled === true;
    const editable = !disabled && !isReadOnly;
    const shownStatus = group ? group.status : status;
    const kind = TEXT_INPUT_TYPES[type];
    // FormLayout `defaultOptionality: 'required'` makes every field not marked optional required (core).
    const optionality = useFormOptionality(isRequired, isOptional);
    const a11y = fieldAccessibility(strings, {
      groupLabel: group?.label,
      label,
      isRequired: optionality.isRequired || group?.isRequired === true,
      status: shownStatus,
      description: group ? group.description : description,
      disabledMessage,
      isDisabled: disabled,
    });
    const named = useEditableTextName(a11y.accessibilityLabel, {
      hasVisibleLabel: group === null && !isLabelHidden,
    });

    // onFocus / onBlur (library additions) follow the field's own focus, however it came: a touch, a screen reader's
    // activation, a hardware keyboard, hasAutoFocus or the InputHandle.
    const onFocusChange = (next: boolean) => {
      setFocused(next);
      group?.setFocused(next);
      if (next) {
        onFocus?.();
      } else {
        onBlur?.();
      }
    };
    // A presentation switch (the provider's choice or `presentation`) replaces the control under a focused field, and the
    // control that leaves never reports its blur: focus stayed on with nothing holding it (the drawn box kept its focus
    // border, onBlur never ran). The switch ends focus, as a tap outside the field does; the value carries over as is.
    const presentedNatively = React.useRef(isNative);
    React.useEffect(
      () => {
        if (presentedNatively.current === isNative) {
          return;
        }
        presentedNatively.current = isNative;
        if (isFocused) {
          onFocusChange(false);
        }
        // Only the switch itself ends focus; focus changes arrive through the control's own events.
      }, // eslint-disable-next-line react-hooks/exhaustive-deps
      [isNative],
    );
    const onChangeText = (text: string) => {
      if (!editable) {
        return;
      }
      form.markInteracted();
      onChange?.(text);
    };
    const clear = () => {
      form.markInteracted();
      onChange?.('');
      inner.current?.focus();
    };

    // The drawn placeholder is never cut (no line limit, no ellipsis): while it shows it wraps and sets the box's height,
    // and the input lies on its FIRST line (an invisible one-line copy sizes that line box), so the caret starts where the
    // placeholder's text starts. Once there is a value the placeholder leaves the flow and only that line box remains: a
    // hidden placeholder never sizes the field, whatever width the row leaves it. The input keeps the same parent in both
    // states (a new parent would remount it and drop focus mid-typing).
    const hasPlaceholder = placeholder !== undefined && placeholder !== '';
    const showsPlaceholder = hasPlaceholder && (value ?? '') === '';
    const hidden = isHidden !== undefined ? {isHidden} : null;
    const control = baseTargetProps(
      carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
    );
    const keyboard = {
      // A search field asks for the Search key unless told otherwise (Chrome on Android does for `type="search"` alone).
      ...(enterKeyHint !== undefined
        ? {enterKeyHint}
        : type === 'search'
          ? {enterKeyHint: 'search' as const}
          : null),
      ...(inputMode !== undefined ? {inputMode} : null),
      // Core leaves capitalization and correction to the platform except for values that are not words.
      autoCapitalize: autoCapitalize ?? (kind.isWords ? 'sentences' : 'none'),
      autoCorrect: hasAutoCorrect ?? kind.isWords,
      ...(hasSpellCheck !== undefined ? {spellCheck: hasSpellCheck} : null),
    } as const;

    const input = (
      <RNTextInput
        {...control}
        ref={withInspectRef(control, inner)}
        accessible
        style={[
          s.input,
          hasPlaceholder && own.inputOverPlaceholder,
          disabled && s.inputDisabled,
          control.style,
        ]}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        {...(placeholder !== undefined ? {placeholder} : null)}
        placeholderTextColor={own.nativePlaceholder.color}
        keyboardType={kind.keyboardType}
        secureTextEntry={kind.secureTextEntry}
        {...keyboard}
        autoFocus={autoFocus}
        onSubmitEditing={() => onEnter?.()}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        accessibilityLabel={a11y.accessibilityLabel}
        {...(type === 'search' ? {accessibilityRole: 'search' as const} : null)}
        {...named.inputProps}
        {...(a11y.accessibilityHint !== undefined
          ? {accessibilityHint: a11y.accessibilityHint}
          : null)}
        accessibilityState={{disabled, busy: isLoading}}
      />
    );

    const box = (
      <ControlBox
        component="TextInput"
        size={resolvedSize}
        isGrouped={group !== null}
        isFocused={isFocused}
        isDisabled={disabled}
        isLoading={isLoading}
        status={shownStatus}
        statusVariant={group ? 'attached' : statusVariant}
        startIcon={startIcon}
        disabledMessage={disabledMessage}
        onBoxTap={() => inner.current?.focus()}
        end={
          hasClear && value !== '' && editable ? (
            <InputClearButton
              label={composeLabel(strings, [strings.clear, label])}
              onClick={clear}
            />
          ) : null
        }>
        <View style={own.slot}>
          {hasPlaceholder ? (
            <View style={own.lineBlock}>
              <View
                style={[
                  own.firstLine,
                  showsPlaceholder && own.firstLineOverPlaceholder,
                ]}>
                <View
                  style={own.placeholderLayer}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants">
                  <RNText
                    numberOfLines={1}
                    style={own.lineSizer}
                    {...textRamp('body')}>
                    {LINE_SIZER_TEXT}
                  </RNText>
                </View>
                {input}
              </View>
              {showsPlaceholder ? (
                <View
                  style={own.placeholderLayer}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants">
                  <RNText style={own.placeholderText} {...textRamp('body')}>
                    {placeholder}
                  </RNText>
                </View>
              ) : null}
            </View>
          ) : (
            input
          )}
          {named.element}
        </View>
      </ControlBox>
    );

    if (group) {
      return <View style={[own.grouped, control.style]}>{box}</View>;
    }
    if (isNative) {
      const statusTint =
        shownStatus === undefined
          ? undefined
          : s.statusIcon[shownStatus.type].color;
      // A theme that fills its field boxes fills the native field the same way (one field style per form): with the theme's
      // `neutral`, or with no colour at all when the theme asks for the system's own fill (iOS Default: `textFieldFill`).
      const filled =
        themeTextField === 'filled'
          ? {
              fieldStyle: 'filled' as const,
              ...(themeNative?.textFieldFill === 'system'
                ? null
                : {fill: a.tokens.color.neutral}),
              cornerRadius: a.tokens.radius.element,
              insetX: a.tokens.space.s2,
            }
          : null;
      return (
        <FieldShell
          label={label}
          isLabelHidden={isLabelHidden}
          isDisabled={disabled}
          isOptional={isOptional}
          isRequired={isRequired}
          labelTooltip={labelTooltip}
          description={description}
          exposure="control"
          status={status}
          statusVariant="detached"
          overlapSize={null}
          rootProps={baseTargetProps({...hidden})}>
          <Native
            value={value ?? ''}
            onChangeText={onChangeText}
            {...(placeholder !== undefined ? {placeholder} : null)}
            size={resolvedSize}
            secureTextEntry={kind.secureTextEntry}
            keyboardType={nativeKeyboard(inputMode, type)}
            textContentType={
              type === 'password'
                ? 'password'
                : type === 'email'
                  ? 'emailAddress'
                  : 'none'
            }
            {...(keyboard.enterKeyHint !== undefined
              ? {returnKey: keyboard.enterKeyHint}
              : null)}
            autoCapitalize={keyboard.autoCapitalize}
            autoCorrect={keyboard.autoCorrect}
            {...(hasSpellCheck !== undefined
              ? {spellCheck: hasSpellCheck}
              : null)}
            hasClear={hasClear}
            {...(startIcon !== undefined ? {startIcon} : null)}
            isLoading={isLoading}
            editable={editable}
            isDisabled={disabled}
            {...(shownStatus !== undefined ? {status: shownStatus.type} : null)}
            autoFocus={autoFocus}
            tint={a.tokens.color.accent}
            {...(statusTint !== undefined ? {statusTint} : null)}
            {...filled}
            colorScheme={nativeFieldColorScheme(a)}
            onFocus={() => onFocusChange(true)}
            onBlur={() => onFocusChange(false)}
            onSubmit={() => onEnter?.()}
            accessibilityLabel={a11y.accessibilityLabel}
            {...(a11y.accessibilityHint !== undefined
              ? {accessibilityHint: a11y.accessibilityHint}
              : null)}
            ref={nativeHandle}
            {...(control.testID !== undefined
              ? {testID: control.testID}
              : null)}
            {...(control.nativeID !== undefined
              ? {nativeID: control.nativeID}
              : null)}
            // The filled box takes the drawn box's height (the system field reports its own, a little shorter).
            style={[
              own.nativeBox,
              filled !== null && s.boxSize[resolvedSize],
              control.style,
            ]}
          />
        </FieldShell>
      );
    }
    return (
      <FieldShell
        label={label}
        isLabelHidden={isLabelHidden}
        isDisabled={disabled}
        isOptional={isOptional}
        isRequired={isRequired}
        labelTooltip={labelTooltip}
        description={description}
        exposure="control"
        {...named.shellProps}
        status={status}
        statusVariant={statusVariant}
        overlapSize={resolvedSize}
        rootProps={baseTargetProps({...hidden})}>
        {box}
      </FieldShell>
    );
  },
);
