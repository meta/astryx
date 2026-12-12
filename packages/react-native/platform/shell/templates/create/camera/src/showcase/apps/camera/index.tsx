// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {AstryxProvider} from '@astryxdesign/react-native';
import {createStack} from '@astryxdesign/react-native/unstable/navigation';
import type {CameraRootParams} from './routes';
import {CameraScreen} from './screens/CameraScreen';
import {ReviewScreen} from './screens/ReviewScreen';
import {CameraStoreProvider} from './store';
import {STRINGS} from './strings';
import {CAMERA_ICON_MASKS} from './_standins/icons/icons';
import {useNavigationOptions, APP_CHROME_RENDER} from '../../../nav';

const Root = createStack<CameraRootParams>();

function CameraRoot(): React.JSX.Element {
  const nav = useNavigationOptions();
  return (
    <Root.Navigator
      render={APP_CHROME_RENDER}
      screenOptions={nav.stack.with({headerShown: false})}>
      <Root.Screen
        name="Camera"
        component={CameraScreen}
        options={{statusBarStyle: 'light'}}
      />
      <Root.Screen
        name="Review"
        component={ReviewScreen}
        options={{presentation: 'fullScreenModal', statusBarStyle: 'light'}}
      />
    </Root.Navigator>
  );
}

export function CameraApp(): React.JSX.Element {
  return (
    <AstryxProvider icons={CAMERA_ICON_MASKS}>
      <CameraStoreProvider>
        <CameraRoot />
      </CameraStoreProvider>
    </AstryxProvider>
  );
}
