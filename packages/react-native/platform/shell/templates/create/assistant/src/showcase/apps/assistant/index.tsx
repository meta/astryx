// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import type {AssistantParams} from './nav';
import {ChatScreen} from './screens/ChatScreen';
import {SettingsScreen} from './screens/SettingsScreen';
import {VoiceScreen} from './screens/VoiceScreen';
import {AssistantProvider} from './store';
import {STRINGS} from './strings';
import {
  inlineTitleOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';

const Stack = createStack<AssistantParams>();

export function AssistantApp(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <AssistantProvider>
      <Stack.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
        <Stack.Screen
          name="Chat"
          component={ChatScreen}
          options={inlineTitleOptions(STRINGS.chatTitle)}
        />
        <Stack.Screen
          name="Voice"
          component={VoiceScreen}
          options={{presentation: 'fullScreenModal', headerShown: false}}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={nav.sheet}
        />
      </Stack.Navigator>
    </AssistantProvider>
  );
}
