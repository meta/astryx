// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The chat's composer: the library ChatComposer (its input grows to its row limit; Return sends) with
 * - the attachment "+" in its footer: the library MoreMenu with the `plus` icon (a native pull-down UIMenu on iOS
 *   through the system menu host, the drawn menu elsewhere): Photo library, Take photo (dimmed: no camera in this demo,
 *   R23 regular menus dim what cannot run) and Choose file. Each adds the next deterministic attachment;
 * - the mode picker beside it: a library DropdownMenu with a radio group (Quick / Think longer), also a native menu on
 *   iOS; a change plays the `select` haptic (R37: a value change);
 * - its drawer (ChatComposerDrawer): the "Editing your message" line with Cancel during edit-and-resend, picked photos
 *   (library PlaceholderArt with a remove IconButton) and files (library input Chips, removable);
 * - the send slot: while a reply is being written, the library ChatSendButton's stop square ("Stop generating"); with
 *   something to send, its send arrow; otherwise Voice mode (an IconButton that opens the voice screen). The library
 *   ChatDictationButton sits beside it, shown disabled: React Native has no speech runtime here;
 * - at accessibility text sizes, the empty field's prompt drawn as words that wrap and grow the field
 *   (WrappingPromptInput), never cut to its first word.
 */
import React from 'react';
import {View} from 'react-native';
import {
  ChatComposer,
  ChatComposerDrawer,
  ChatComposerInput,
  ChatDictationButton,
  ChatSendButton,
  Token,
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  IconButton,
  MoreMenu,
  Text,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {MODES, modeById} from '../data';
import type {Attachment, ModeId} from '../data';
import {STRINGS} from '../strings';
import {useStackAtLargeText} from '@astryxdesign/react-native';
import {useAssistantStyles} from '../styles';

export interface ComposerProps {
  readonly value: string;
  onChange(value: string): void;
  onSend(): void;
  onStop(): void;
  readonly isStreaming: boolean;
  readonly attachments: readonly Attachment[];
  onAttach(kind: 'photo' | 'file'): void;
  onRemoveAttachment(id: string): void;
  readonly isEditing: boolean;
  onCancelEdit(): void;
  onVoice(): void;
  readonly mode: ModeId;
  onMode(mode: ModeId): void;
}

/**
 * Whether the empty field draws its prompt as wrapping words (pure; exported for tests): at accessibility text sizes
 * (stacked) with no draft. The library field is one row tall while empty, so a prompt wider than the field wrapped
 * onto a hidden second line ("Ask" alone at AX5); drawn as words it wraps between words and the field grows with it.
 */
export function isPromptDrawn(isStacked: boolean, value: string): boolean {
  return isStacked && value === '';
}

/**
 * The composer's field at accessibility text sizes: the library ChatComposerInput (its draft, Return and focus are the
 * composer's), with its prompt drawn as words under it while empty. The words take the field's insets and set its
 * height; the field lies over their first line, so the caret sits where the first word starts, and a tap on a lower
 * line reaches the composer body, which focuses the field. Screen readers hear the prompt in the field's name.
 */
function WrappingPromptInput({
  value,
}: {
  readonly value: string;
}): React.JSX.Element {
  const s = useAssistantStyles();
  const isDrawn = isPromptDrawn(true, value);
  return (
    <View style={s.composerInput} testID="assistant-composer-input">
      <View style={isDrawn ? s.composerInputOverPrompt : s.composerInputInFlow}>
        <ChatComposerInput
          placeholder={isDrawn ? '' : STRINGS.composerPlaceholder}
          label={STRINGS.composerFieldLabel}
        />
      </View>
      {isDrawn ? (
        <View
          style={s.composerPrompt}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="assistant-composer-prompt">
          <Text color="secondary">{STRINGS.composerPlaceholder}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  attachments,
  onAttach,
  onRemoveAttachment,
  isEditing,
  onCancelEdit,
  onVoice,
  mode,
  onMode,
}: ComposerProps): React.JSX.Element {
  const s = useAssistantStyles();
  const hasContent = value.trim() !== '' || attachments.length > 0;
  const hasDrawer = isEditing || attachments.length > 0;
  let photo = 0;
  const drawer = hasDrawer ? (
    <ChatComposerDrawer label={STRINGS.attachmentsLabel}>
      {isEditing ? (
        <View style={s.editBanner} testID="assistant-editing">
          <View style={s.editWords}>
            <Text type="supporting" color="secondary">
              {STRINGS.editing}
            </Text>
          </View>
          <IconButton
            id="assistant-cancel-edit"
            icon="close"
            label={STRINGS.cancelEdit}
            variant="ghost"
            size="sm"
            onClick={onCancelEdit}
          />
        </View>
      ) : null}
      {attachments.length > 0 ? (
        <View style={s.drawerRow} testID="assistant-drawer-attachments">
          {attachments.map(item => {
            if (item.kind === 'file') {
              return (
                <Token
                  key={item.id}
                  id={`assistant-attachment-${item.id}`}
                  variant="input"
                  label={item.name}
                  size="sm"
                  onRemove={() => onRemoveAttachment(item.id)}
                />
              );
            }
            photo += 1;
            const name = formatMessage(STRINGS.photoAttachment, {
              index: String(photo),
            });
            return (
              <View key={item.id} style={s.drawerThumbFrame}>
                <View style={s.drawerThumb}>
                  <PlaceholderArt seed={item.seed} ratio={1} alt={name} />
                </View>
                <View style={s.drawerRemove}>
                  <IconButton
                    id={`assistant-attachment-${item.id}-remove`}
                    icon="close"
                    label={formatMessage(STRINGS.removeAttachment, {name})}
                    size="sm"
                    variant="secondary"
                    onClick={() => onRemoveAttachment(item.id)}
                  />
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </ChatComposerDrawer>
  ) : undefined;

  // The mode picker sits beside Attach; at the accessibility text sizes it takes the composer's header row instead, a
  // full-width line above the field (AX5: in the footer it ran under the mic, then truncated to "Qu…").
  const isStacked = useStackAtLargeText();
  const modePicker = (
    <DropdownMenu
      id="assistant-mode"
      items={[]}
      button={{label: modeById(mode).name, variant: 'ghost', size: 'sm'}}
      placement="above">
      <DropdownMenuRadioGroup
        label={STRINGS.mode}
        value={mode}
        onChange={next => onMode(next as ModeId)}>
        {MODES.map(item => (
          <DropdownMenuRadioItem
            key={item.id}
            value={item.id}
            label={item.name}
            description={item.description}
          />
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
  const footer = (
    <View style={s.footer} testID="assistant-composer-footer">
      <MoreMenu
        id="assistant-attach"
        icon="plus"
        label={STRINGS.attach}
        variant="secondary"
        size="sm"
        placement="above"
        isDisabled={isStreaming}
        items={[
          {
            label: STRINGS.attachPhoto,
            icon: 'photo',
            onClick: () => onAttach('photo'),
            id: 'assistant-attach-photo',
          },
          {
            label: STRINGS.attachCamera,
            icon: 'camera',
            isDisabled: true,
            id: 'assistant-attach-camera',
          },
          {
            label: STRINGS.attachFile,
            icon: 'upload',
            onClick: () => onAttach('file'),
            id: 'assistant-attach-file',
          },
        ]}
      />
      {isStacked ? null : modePicker}
    </View>
  );

  const sendButton = isStreaming ? (
    <ChatSendButton id="assistant-stop" size="sm" isStopShown onStop={onStop} />
  ) : hasContent ? (
    <ChatSendButton
      id="assistant-send"
      size="sm"
      onSend={onSend}
      isDisabled={false}
    />
  ) : (
    <IconButton
      id="assistant-voice"
      icon="speakerWave"
      label={STRINGS.voiceMode}
      variant="primary"
      size="sm"
      onClick={onVoice}
    />
  );

  return (
    <ChatComposer
      id="assistant-composer"
      value={value}
      onChange={onChange}
      onSubmit={onSend}
      onStop={onStop}
      isStopShown={isStreaming}
      placeholder={STRINGS.composerPlaceholder}
      density="compact"
      drawer={drawer}
      footerActions={footer}
      {...(isStacked
        ? {
            headerActions: modePicker,
            input: <WrappingPromptInput value={value} />,
          }
        : null)}
      sendActions={
        <ChatDictationButton
          id="assistant-dictation"
          size="sm"
          isHiddenWhenUnsupported={false}
        />
      }
      sendButton={<View style={s.sendSlot}>{sendButton}</View>}
    />
  );
}
