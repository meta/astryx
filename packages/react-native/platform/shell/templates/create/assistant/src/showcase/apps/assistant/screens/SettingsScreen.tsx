// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Settings: a form-sheet route (the navigation tier's `sheet` options: grabber, medium and large detents). Its rows
 * apply at once (R29: switches in rows, toggles take effect immediately), so the header has Done only, centred title,
 * and the sheet can be swiped down at any time (R16: nothing to lose). Rows: library Switches (suggestion chips on new
 * chats, streaming replies, haptics, saving history) in an inset group, a library RadioList for the reply style, and
 * "Delete all chats…" — a destructive choice after an intentional action, so an action sheet (library BottomSheet)
 * asks with the destructive action on top and Cancel at the bottom (R21), not an alert. A form sheet is its own native
 * view controller above the app's layer host, so it hosts its own layers.
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import {
  BottomSheet,
  Button,
  Heading,
  LayerProvider,
  RadioList,
  RadioListItem,
  Switch,
  Text,
  VStack,
} from '@astryxdesign/react-native';
import type {AssistantScreenProps} from '../nav';
import {useAssistant} from '../store';
import type {Settings} from '../store';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';

export function SettingsScreen({
  navigation,
}: AssistantScreenProps<'Settings'>): React.JSX.Element {
  const s = useAssistantStyles();
  const {state, actions} = useAssistant();
  const [isConfirming, setConfirming] = React.useState(false);
  const settings = state.settings;
  const set = (patch: Partial<Settings>) => actions.setSettings(patch);
  return (
    <LayerProvider>
      <View style={s.sheetFrame} testID="assistant-settings">
        <View style={s.sheetTop}>
          <View style={s.sheetSide} />
          <View style={s.sheetTitle}>
            <Heading level={1} type="display-3" justify="center" maxLines={1}>
              {STRINGS.settingsTitle}
            </Heading>
          </View>
          <View style={s.sheetSide}>
            {/* A library stack puts Done at the trailing edge: outside one, a content-width Button sits at the start. */}
            <VStack hAlign="end">
              <Button
                id="assistant-settings-done"
                label={STRINGS.done}
                variant="ghost"
                onClick={() => navigation.goBack()}
              />
            </VStack>
          </View>
        </View>
        <ScrollView
          nestedScrollEnabled
          contentContainerStyle={s.settingsContent}>
          <View style={s.group}>
            <View style={s.groupLabel}>
              <Text type="supporting" color="secondary" weight="semibold">
                {STRINGS.settingsGeneral}
              </Text>
            </View>
            <View style={s.groupCard}>
              <Switch
                id="assistant-setting-suggestions"
                label={STRINGS.settingSuggestions}
                value={settings.suggestions}
                onChange={value => set({suggestions: value})}
              />
              <Switch
                id="assistant-setting-streaming"
                label={STRINGS.settingStreaming}
                description={STRINGS.settingStreamingBody}
                value={settings.streaming}
                onChange={value => set({streaming: value})}
              />
              <Switch
                id="assistant-setting-haptics"
                label={STRINGS.settingHaptics}
                value={settings.haptics}
                onChange={value => set({haptics: value})}
              />
              <Switch
                id="assistant-setting-history"
                label={STRINGS.settingHistory}
                description={STRINGS.settingHistoryBody}
                value={settings.history}
                onChange={value => set({history: value})}
              />
            </View>
          </View>
          <View style={s.groupCard}>
            <RadioList
              id="assistant-setting-style"
              label={STRINGS.replyStyle}
              value={settings.style}
              onChange={value => set({style: value as Settings['style']})}>
              <RadioListItem value="concise" label={STRINGS.styleConcise} />
              <RadioListItem value="balanced" label={STRINGS.styleBalanced} />
              <RadioListItem value="detailed" label={STRINGS.styleDetailed} />
            </RadioList>
          </View>
          <View style={s.group}>
            <View style={s.groupLabel}>
              <Text type="supporting" color="secondary" weight="semibold">
                {STRINGS.dataSection}
              </Text>
            </View>
            <Button
              id="assistant-clear-history"
              label={STRINGS.clearHistory}
              variant="destructive"
              width="fill"
              isDisabled={state.conversations.length === 0}
              onClick={() => setConfirming(true)}
            />
          </View>
          <Text type="supporting" color="secondary">
            {STRINGS.about}
          </Text>
        </ScrollView>
        <BottomSheet
          id="assistant-clear-confirm"
          isOpen={isConfirming}
          onOpenChange={setConfirming}
          label={STRINGS.clearConfirmTitle}
          height="hug"
          hasCloseButton={false}>
          <View style={s.confirmBody}>
            <VStack gap={1}>
              <Text type="label" weight="semibold" justify="center">
                {STRINGS.clearConfirmTitle}
              </Text>
              <Text type="supporting" color="secondary" justify="center">
                {STRINGS.clearConfirmBody}
              </Text>
            </VStack>
            <Button
              id="assistant-clear-confirm-delete"
              label={STRINGS.clearConfirm}
              variant="destructive"
              width="fill"
              onClick={() => {
                actions.clearAll();
                setConfirming(false);
              }}
            />
            <Button
              id="assistant-clear-confirm-cancel"
              label={STRINGS.cancel}
              variant="secondary"
              width="fill"
              onClick={() => setConfirming(false)}
            />
          </View>
        </BottomSheet>
      </View>
    </LayerProvider>
  );
}
