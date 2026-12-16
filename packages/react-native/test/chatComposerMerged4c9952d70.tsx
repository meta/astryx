// Copyright (c) Meta Platforms, Inc. and affiliates.

// TEST FIXTURE (not shipped, not exported): ChatComposer exactly as merged in main 4c9952d70, the release that drew the
// Messages capsule with `layout="capsule"` (removed before any rc in favour of the ChatComposerCapsule part). Only the
// import paths and the component's name differ. ChatComposerCapsule.test.tsx renders both and requires identical host
// trees, so the composed part draws exactly what the layout prop drew.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Pressable} from '../src/platform/Pressable';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {InputHandle, RNBaseProps} from '../src/contract/base';
import {FieldStatus} from '../src/FieldStatus/FieldStatus';
import {
  FieldStatusAnnouncerContext,
  statusPriority,
} from '../src/FieldStatus/internal/announce';
import {
  InputGroupContext,
  type InputGroupValue,
} from '../src/InputGroup/internal/context';
import {useAnnounceOnChange, useTargetAudit} from '../src/internal/a11y';
import {baseTargetProps} from '../src/internal/base';
import {useControlledWarning} from '../src/internal/controlled';
import {SlotSizeContext} from '../src/internal/size';
import {useHitSlop} from '../src/platform/hitTarget';
import type {ChatComposerCoreProps} from '../src/Chat/ChatComposer.contract';
import {
  CHAT_COMPOSER_ACTION_SLOT,
  CHAT_COMPOSER_CAPSULE_SEND_SIZE,
  useChatComposerStyles,
} from '../src/Chat/ChatComposer.styles';
import {ChatComposerInput} from '../src/Chat/ChatComposerInput';
import {CHAT_COMPOSER_INPUT_CONTRACT} from '../src/Chat/ChatComposerInput.contract';
import {ChatSendButton} from '../src/Chat/ChatSendButton';
import {
  ChatComposerContext,
  isRenderable,
  type ChatComposerContextValue,
  type ChatComposerInputControl,
} from '../src/Chat/internal/context';
import {useInspectable} from '../src/platform/inspect/InspectProvider';
import {withInspectRef} from '../src/platform/inspect/registry';

export type MergedChatComposerProps = ChatComposerCoreProps &
  RNBaseProps & {
    layout?: 'stacked' | 'capsule';
    /**
     * Focus, blur and isFocused on the composer's input (the default ChatComposerInput, or a custom input registered on
     * inputControlRef): `ref.current?.focus()` raises the keyboard from code. Library addition (core's ref is the body
     * element); the InputHandle of the library's fields (DECISIONS A6).
     */
    ref?: React.Ref<InputHandle>;
  };

const GROUP_LABEL = String(
  CHAT_COMPOSER_INPUT_CONTRACT.core.label?.default ?? '',
);

export function MergedChatComposer({
  onSubmit,
  onStop,
  isStopShown = false,
  value,
  onChange,
  placeholder,
  isDisabled = false,
  density = 'balanced',
  elevation = 'low',
  drawer,
  headerActions,
  headerContext,
  input,
  footerActions,
  sendActions,
  sendButton,
  status,
  statusPosition = 'bottom',
  layout = 'stacked',
  leadingAccessory,
  ref,
  ...base
}: MergedChatComposerProps): React.JSX.Element {
  useInspectable('ChatComposer', base);
  const s = useChatComposerStyles();
  useControlledWarning('ChatComposer', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const [ownValue, setOwnValue] = React.useState('');
  const draft = value ?? ownValue;
  const canSend = !isDisabled && !isStopShown && draft.trim() !== '';
  const inputControlRef = React.useRef<ChatComposerInputControl | null>(null);
  React.useImperativeHandle(
    ref,
    (): InputHandle => ({
      focus: () => inputControlRef.current?.focus(),
      blur: () => inputControlRef.current?.blur?.(),
      isFocused: () => inputControlRef.current?.isFocused?.() ?? false,
    }),
    [],
  );
  const [isFocused, setFocused] = React.useState(false);

  const change = React.useCallback(
    (next: string) => {
      if (value === undefined) {
        setOwnValue(next);
      }
      onChange?.(next);
    },
    [value, onChange],
  );
  const submit = React.useCallback(() => {
    if (!canSend) {
      return;
    }
    onSubmit(draft);
    if (value === undefined) {
      setOwnValue('');
    }
  }, [canSend, onSubmit, draft, value]);

  const context = React.useMemo<ChatComposerContextValue>(
    () => ({
      value: draft,
      onChange: change,
      onSubmit: submit,
      onStop,
      canSend,
      isDisabled,
      isStopShown,
      placeholder,
      density,
      inputControlRef,
    }),
    [
      draft,
      change,
      submit,
      onStop,
      canSend,
      isDisabled,
      isStopShown,
      placeholder,
      density,
    ],
  );
  const group = React.useMemo<InputGroupValue>(
    () => ({
      label: GROUP_LABEL,
      size: density === 'compact' ? 'sm' : 'md',
      isDisabled,
      isRequired: false,
      setFocused,
    }),
    [density, isDisabled],
  );

  const message =
    status?.message !== undefined && status.message !== ''
      ? status.message
      : undefined;
  useAnnounceOnChange(message, {
    priority: statusPriority(status?.type ?? 'warning'),
  });
  const statusView =
    status !== undefined && message !== undefined ? (
      <FieldStatusAnnouncerContext.Provider value={true}>
        <FieldStatus type={status.type} message={message} variant="detached" />
      </FieldStatusAnnouncerContext.Provider>
    ) : null;

  const bodyRef = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(bodyRef);
  useTargetAudit(bodyRef, {component: 'ChatComposer', part: 'body', hitSlop});
  const hasHeader = isRenderable(headerActions) || isRenderable(headerContext);
  const baseProps = baseTargetProps(base);
  // isHidden also removes the status beside the body (the body carries id/testID).
  const rootProps = baseTargetProps(
    base.isHidden !== undefined ? {isHidden: base.isHidden} : {},
  );
  const isCapsule = layout === 'capsule';
  const flat = elevation === 'none';
  const metrics = (flat ? s.capsuleFlat : s.capsule)[density];
  // The capsule's one-row height (the leading slot's height): taller than that once laid out, the body is expanded.
  const rowHeight = Number(
    StyleSheet.flatten(s.capsule[density].leading)?.height ?? 0,
  );
  const [bodyHeight, setBodyHeight] = React.useState(0);
  const onBodyLayout = React.useCallback((event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    setBodyHeight(current => (current === height ? current : height));
  }, []);
  const isExpanded = isCapsule && bodyHeight > rowHeight + 0.5;
  const sendControl = isRenderable(sendButton) ? (
    sendButton
  ) : (
    <ChatSendButton
      size={
        isCapsule
          ? CHAT_COMPOSER_CAPSULE_SEND_SIZE
          : density === 'compact'
            ? 'sm'
            : 'md'
      }
    />
  );
  const elevationStyle = flat
    ? [
        s.flat,
        isCapsule ? null : s.flatPad[density],
        isFocused && s.flatFocused,
      ]
    : isFocused
      ? s.med
      : s.low;
  const headerRow = hasHeader ? (
    <SlotSizeContext.Provider value={CHAT_COMPOSER_ACTION_SLOT}>
      <View style={s.row}>
        <View style={s.start}>{headerActions}</View>
        {isRenderable(headerContext) ? (
          <View style={s.context}>{headerContext}</View>
        ) : null}
      </View>
    </SlotSizeContext.Provider>
  ) : null;
  const inputElement = isRenderable(input) ? input : <ChatComposerInput />;

  const body = isCapsule ? (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, bodyRef)}
      accessible={false}
      focusable={false}
      hitSlop={hitSlop}
      onPress={() => inputControlRef.current?.focus()}
      onLayout={onBodyLayout}
      style={[
        s.capsuleBody,
        isExpanded ? metrics.expanded : s.capsuleOneRow,
        elevationStyle,
        isDisabled && s.disabled,
        baseProps.style,
      ]}>
      {isRenderable(drawer) || hasHeader ? (
        <View style={s.capsuleTop}>
          {isRenderable(drawer) ? (
            <View style={s.innerRadius[density]}>{drawer}</View>
          ) : null}
          {headerRow}
        </View>
      ) : null}
      <SlotSizeContext.Provider value={CHAT_COMPOSER_ACTION_SLOT}>
        <View style={[s.capsuleRow, metrics.row]}>
          {isRenderable(footerActions) ? (
            <View style={[s.capsuleSlot, metrics.slot]}>{footerActions}</View>
          ) : null}
          <View style={s.capsuleInput}>{inputElement}</View>
          <View style={[s.capsuleSlot, metrics.slot]}>
            {sendActions}
            {sendControl}
          </View>
        </View>
      </SlotSizeContext.Provider>
    </Pressable>
  ) : (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, bodyRef)}
      accessible={false}
      focusable={false}
      hitSlop={hitSlop}
      onPress={() => inputControlRef.current?.focus()}
      style={[
        s.body,
        s.pad[density],
        elevationStyle,
        isDisabled && s.disabled,
        baseProps.style,
      ]}>
      {isRenderable(drawer) ? (
        <View style={s.innerRadius[density]}>{drawer}</View>
      ) : null}
      {headerRow}
      <View style={s.input}>{inputElement}</View>
      <SlotSizeContext.Provider value={CHAT_COMPOSER_ACTION_SLOT}>
        <View style={s.row}>
          <View style={s.start}>{footerActions}</View>
          <View style={s.actions}>
            {sendActions}
            {sendControl}
          </View>
        </View>
      </SlotSizeContext.Provider>
    </Pressable>
  );

  return (
    <View {...rootProps} style={[s.root, rootProps.style]}>
      {statusPosition === 'top' ? statusView : null}
      <ChatComposerContext.Provider value={context}>
        <InputGroupContext.Provider value={group}>
          {isRenderable(leadingAccessory) ? (
            <View style={s.capsuleFrame}>
              <View
                style={
                  isCapsule
                    ? [s.capsuleLeading, metrics.leading]
                    : s.stackedLeading[density]
                }>
                {leadingAccessory}
              </View>
              {isCapsule ? body : <View style={s.stackedBody}>{body}</View>}
            </View>
          ) : (
            body
          )}
        </InputGroupContext.Provider>
      </ChatComposerContext.Provider>
      {statusPosition === 'bottom' ? statusView : null}
    </View>
  );
}
