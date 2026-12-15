// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import type {ChatParams} from './nav';
import {ConversationsScreen} from './screens/ConversationsScreen';
import {DetailsScreen} from './screens/DetailsScreen';
import {NewMessageScreen} from './screens/NewMessageScreen';
import {ThreadScreen} from './screens/ThreadScreen';
import {ChatProvider, ChatScope, useChat} from './store';
import {STRINGS} from './strings';
import {
  inlineTitleOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';

const Stack = createStack<ChatParams>();

/** The compose sheet takes the large detent only (HIG: a compose sheet is full height). */
const COMPOSE_DETENTS = [1];

export function ChatApp(): React.JSX.Element {
  return (
    <ChatProvider>
      <ChatStack />
    </ChatProvider>
  );
}

function ChatStack(): React.JSX.Element {
  const nav = useNavigationOptions();
  // Every screen gets the session again: the compose sheet (a modal route) may render in the drawn sheet's host,
  // outside ChatProvider's subtree.
  const chat = useChat();
  const screenLayout = React.useCallback(
    ({children}: {children: React.ReactElement}) => (
      <ChatScope value={chat}>{children}</ChatScope>
    ),
    [chat],
  );
  return (
    <Stack.Navigator
      render={APP_CHROME_RENDER}
      screenOptions={nav.stack}
      screenLayout={screenLayout}>
      <Stack.Screen
        name="Conversations"
        component={ConversationsScreen}
        options={{title: STRINGS.title}}
      />
      <Stack.Screen
        name="Thread"
        component={ThreadScreen}
        options={{
          ...inlineTitleOptions(''),
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      <Stack.Screen
        name="Details"
        component={DetailsScreen}
        options={inlineTitleOptions('')}
      />
      <Stack.Screen
        name="NewMessage"
        component={NewMessageScreen}
        options={nav.sheet.with({sheetAllowedDetents: COMPOSE_DETENTS})}
      />
    </Stack.Navigator>
  );
}
