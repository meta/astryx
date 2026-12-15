// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {NavigationRoot} from '@astryxdesign/react-native/navigation';
import {TextFeedApp} from './src/showcase/apps/threads';

// The Text feed showcase from the doc app, with its own navigators, under the Astryx router's root. index.js puts the
// platform's app root around it.
export default function App(): React.JSX.Element {
  return (
    <NavigationRoot>
      <TextFeedApp />
    </NavigationRoot>
  );
}
