// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageActions — the action row under an assistant reply: Copy, Good / Bad, Regenerate, Share, then the app's own.
 * @input label, copyText, onCopy, onRegenerate, onShare, feedback, onFeedbackChange, isDisabled, children; id/isHidden
 * @output core Toolbar (sm, gap 1, transparent): its name as a hidden element, then ghost sm IconButtons — each its
 *   own element named by its word — in the order Copy, Good, Bad, Regenerate, Share, children. A preset is drawn only
 *   when its input is given; Copy also only with a clipboard engine.
 * @position ChatMessageMetadata `footer` (or ChatMessage `metadata`) of an assistant message, usually the last one
 * RN/system control: none (no system message-actions row); the library Toolbar and IconButtons, so every press goes
 *   through the press controller.
 * Accessibility: a toolbar group named by `label` (core Toolbar's pattern: a hidden leading name; the buttons stay
 *   separately focusable). Good and Bad are toggle buttons (IconButton `isPressed`: `thumbsUp`/`thumbsDown`, filled
 *   while pressed); Copy swaps to a check named "Copied" and announces it, as CodeBlock's copy does.
 * Haptics: Good/Bad play IconButton's `toggle` moment (a value change); Copy, Regenerate and Share play nothing.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {IconButton} from '../IconButton/IconButton';
import {useAnnounceOnChange} from '../internal/a11y';
import {useCopy} from '../platform/capabilities/useCopy';
import {Toolbar} from '../Toolbar/Toolbar';
import type {
  ChatMessageActionsCoreProps,
  ChatMessageFeedback,
} from './ChatMessageActions.contract';
import {CHAT_MESSAGE_ACTIONS_ROW} from './ChatMessageActions.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ChatMessageActionsProps = ChatMessageActionsCoreProps & RNBaseProps;

export function ChatMessageActions({
  label,
  copyText,
  onCopy,
  onRegenerate,
  onShare,
  feedback = null,
  onFeedbackChange,
  isDisabled = false,
  children,
  id,
  isHidden,
}: ChatMessageActionsProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('ChatMessageActions', inspectBase);
  const strings = useStrings();
  const copyAction = useCopy(
    onCopy !== undefined ? {onCopied: onCopy} : undefined,
  );
  useAnnounceOnChange(copyAction.isCopied ? strings.copied : undefined);
  const childID = (name: string) =>
    id !== undefined ? {id: `${id}-${name}`} : null;
  const rate =
    (value: Exclude<ChatMessageFeedback, null>) => (isPressed: boolean) =>
      onFeedbackChange?.(isPressed ? value : null);
  const buttons = (
    <>
      {copyText !== undefined && copyAction.isAvailable ? (
        <IconButton
          label={copyAction.isCopied ? strings.copied : strings.copy}
          icon={copyAction.isCopied ? 'check' : 'copy'}
          variant="ghost"
          size="sm"
          isDisabled={isDisabled}
          onClick={() => copyAction.copy(copyText)}
          {...childID('copy')}
        />
      ) : null}
      {onFeedbackChange !== undefined ? (
        <>
          <IconButton
            label={strings.goodResponse}
            icon="thumbsUp"
            pressedIcon="thumbsUpFill"
            variant="ghost"
            size="sm"
            isPressed={feedback === 'good'}
            onPressedChange={rate('good')}
            isDisabled={isDisabled}
            {...childID('good')}
          />
          <IconButton
            label={strings.badResponse}
            icon="thumbsDown"
            pressedIcon="thumbsDownFill"
            variant="ghost"
            size="sm"
            isPressed={feedback === 'bad'}
            onPressedChange={rate('bad')}
            isDisabled={isDisabled}
            {...childID('bad')}
          />
        </>
      ) : null}
      {onRegenerate !== undefined ? (
        <IconButton
          label={strings.regenerate}
          icon="repeat"
          variant="ghost"
          size="sm"
          isDisabled={isDisabled}
          onClick={onRegenerate}
          {...childID('regenerate')}
        />
      ) : null}
      {onShare !== undefined ? (
        <IconButton
          label={strings.share}
          icon="share"
          variant="ghost"
          size="sm"
          isDisabled={isDisabled}
          onClick={onShare}
          {...childID('share')}
        />
      ) : null}
      {children}
    </>
  );
  return (
    <Toolbar
      label={label ?? strings.messageActions}
      size={CHAT_MESSAGE_ACTIONS_ROW.size}
      gap={CHAT_MESSAGE_ACTIONS_ROW.gap}
      startContent={buttons}
      {...inspectBase}
    />
  );
}

ChatMessageActions.astryxPart = 'ChatMessageActions';
