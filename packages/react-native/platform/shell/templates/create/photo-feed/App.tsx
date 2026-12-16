// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {NavigationRoot} from '@astryxdesign/react-native/navigation';
import {PhotoFeedApp} from './src/showcase/apps/photo-feed';

// The Photo feed showcase from the doc app, with its own navigators, under the Astryx router's root. index.js puts the
// platform's app root around it.
export default function App(): React.JSX.Element {
  return (
    <NavigationRoot>
      <PhotoFeedApp />
    </NavigationRoot>
  );
}
