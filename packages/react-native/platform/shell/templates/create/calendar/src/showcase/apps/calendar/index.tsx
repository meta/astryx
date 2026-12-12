// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {useAstryx} from '@astryxdesign/react-native';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {INLINE_ROOT_HEADER, PUSHED_HEADER} from '../../headers';
import type {CalendarRootParams} from './routes';
import {CalendarScreen} from './screens/CalendarScreen';
import {EditEventSheet} from './screens/EditEventSheet';
import {EventScreen} from './screens/EventScreen';
import {CalendarStoreProvider} from './store';
import type {CalendarState} from './store';
import {STRINGS} from './strings';
import {
  sheetOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';

const Root = createStack<CalendarRootParams>();

function CalendarRoot(): React.JSX.Element {
  const a = useAstryx();
  const nav = useNavigationOptions();
  return (
    <Root.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Root.Screen
        name="Home"
        component={CalendarScreen}
        options={{...INLINE_ROOT_HEADER, title: STRINGS.calendar}}
      />
      <Root.Screen
        name="Event"
        component={EventScreen}
        options={{...PUSHED_HEADER, title: STRINGS.event}}
      />
      <Root.Screen
        name="Edit"
        component={EditEventSheet}
        options={sheetOptions(a, {sheetAllowedDetents: [1]})}
      />
    </Root.Navigator>
  );
}

export function CalendarApp({
  initialState,
}: {
  initialState?: CalendarState;
}): React.JSX.Element {
  return (
    <CalendarStoreProvider {...(initialState ? {initialState} : null)}>
      <CalendarRoot />
    </CalendarStoreProvider>
  );
}
