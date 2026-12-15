// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import {MapScreen} from './MapScreen';
import type {MapsStackParams} from './MapScreen';
import {PhotosScreen} from './PhotosScreen';
import {STRINGS} from './strings';
import {
  largeTitleOptions,
  useNavigationOptions,
  APP_CHROME_RENDER,
} from '../../../nav';

const Stack = createStack<MapsStackParams>();

export function MapsApp(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Stack.Navigator render={APP_CHROME_RENDER} screenOptions={nav.stack}>
      <Stack.Screen
        name="MapsMap"
        component={MapScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="MapsPhotos"
        component={PhotosScreen}
        options={largeTitleOptions(STRINGS.photosTitle)}
      />
    </Stack.Navigator>
  );
}
